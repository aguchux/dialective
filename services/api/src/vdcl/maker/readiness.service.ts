import { Injectable } from '@nestjs/common';
import { KycStatus, SubmissionStatus, VdclVersionStatus } from '@dialectiva/db';
import { PrismaService } from '../../prisma/prisma.service';
import { VdclCompilationService } from '../compilation/vdcl-compilation.service';
import {
  DOMAIN_ELIGIBILITY_SELECT,
  ELIGIBILITY_SELECT,
  classify,
  domainCandidate,
  wordCandidate,
} from '../compilation/eligibility';
import { kindKey } from '../../voice-stream/stream-record-kind.util';

/** Versions that are on their way to ACTIVE; only one can exist at a time. */
const IN_FLIGHT_STATUSES: VdclVersionStatus[] = [
  VdclVersionStatus.DRAFT,
  VdclVersionStatus.PENDING_COMPILATION,
  VdclVersionStatus.PENDING_REVIEW,
  VdclVersionStatus.PENDING_COUNTERSIGNATURE,
];

/**
 * How far the contributor's ACTIVE licence reaches.
 *
 * A signed manifest is frozen, so every eligible recording made after it is
 * outside the licence until a new version is signed. The app uses this to
 * keep asking for an update while `uncoveredCount` is above zero.
 */
export interface LicenceCoverage {
  activeVersion: {
    versionId: string;
    version: number;
    countersignedAt: Date | null;
    recordingCount: number;
  } | null;
  inFlightVersion: { versionId: string; version: number; status: VdclVersionStatus } | null;
  /** Eligible recordings (words and conversations) outside the ACTIVE manifest. */
  uncoveredCount: number;
}

/**
 * A readiness requirement the contributor has not met.
 *
 * Each carries what is wrong AND what to do about it. The plan is explicit
 * that an unmet requirement shows a checklist rather than letting someone
 * into an incomplete signing flow -- and a checklist that says "not ready"
 * without saying why is the same dead end with extra steps.
 */
export interface ReadinessBlocker {
  requirement: string;
  detail: string;
  /** Can the contributor fix this themselves, or does it need Dialect Library? */
  actionable: boolean;
}

export interface ReadinessResult {
  ready: boolean;
  blockers: ReadinessBlocker[];
  /** What a licence would cover today. */
  inventory: {
    eligibleCount: number;
    excludedCount: number;
    exclusionsByReason: Record<string, number>;
    totalDurationMs: string;
    transcriptCount: number;
    meanCompositeScore: number | null;
  } | null;
  /** Every dialect the contributor has eligible recordings in. */
  dialectTags: string[];
  existingAgreement: {
    id: string;
    licenceKey: string;
    withdrawnAt: Date | null;
    activeVersionId: string | null;
  } | null;
  coverage: LicenceCoverage;
}

/** Below this, a licence is not worth the legal weight of signing one. */
const MIN_ELIGIBLE_RECORDINGS = 1;

/**
 * Stage 1 of the VDCL Maker: can this contributor sign at all?
 *
 * Every check here is a precondition for a document that will be legally
 * binding. The posture is that a contributor should never reach a signature
 * screen they are not entitled to complete -- discovering at the final step
 * that your KYC lapsed is a worse experience than being told up front, and
 * a half-finished signing flow leaves rows behind that mean nothing.
 *
 * KYC is checked live against User.kycStatus rather than trusted from a
 * previous version: identity can lapse, and a licence signed on stale
 * evidence is exactly the thing the DLKYC reference exists to prevent.
 */
@Injectable()
export class VdclReadinessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compilation: VdclCompilationService,
  ) {}

  async check(contributorId: string): Promise<ReadinessResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: contributorId },
      select: {
        id: true,
        emailVerified: true,
        status: true,
        kycStatus: true,
        countryId: true,
        dialect: { select: { tag: true } },
      },
    });

    const blockers: ReadinessBlocker[] = [];
    if (!user) {
      return {
        ready: false,
        blockers: [
          {
            requirement: 'Contributor account',
            detail: 'This account could not be found.',
            actionable: false,
          },
        ],
        inventory: null,
        dialectTags: [],
        existingAgreement: null,
        coverage: { activeVersion: null, inFlightVersion: null, uncoveredCount: 0 },
      };
    }

    if (!user.emailVerified) {
      blockers.push({
        requirement: 'Verified account',
        detail: 'Verify your email address before signing a licence.',
        actionable: true,
      });
    }

    if (user.status !== 'ACTIVE') {
      blockers.push({
        requirement: 'Account in good standing',
        detail: `This account is ${user.status}. Contact support before signing a licence.`,
        actionable: false,
      });
    }

    // A VDCL is a legal instrument naming a real person. Signing it against
    // an unverified identity would leave Dialect Library unable to say who
    // granted the rights it is licensing onward.
    if (user.kycStatus !== KycStatus.APPROVED) {
      blockers.push({
        requirement: 'Identity verification (DLKYC)',
        detail:
          user.kycStatus === KycStatus.NOT_STARTED
            ? 'Complete identity verification before signing a licence.'
            : `Identity verification is ${user.kycStatus.toLowerCase().replace(/_/g, ' ')}. It must be approved before signing.`,
        actionable:
          user.kycStatus !== KycStatus.IN_REVIEW && user.kycStatus !== KycStatus.IN_PROGRESS,
      });
    }

    // No "set your profile dialect" blocker any more. A licence covers
    // every dialect the contributor has recorded in, so what matters is
    // whether they have eligible recordings at all -- not whether one
    // particular profile field is filled in. Requiring it would have
    // blocked a contributor whose recordings span dialects on the basis of
    // a field that can only name one of them.
    const existingAgreement = await this.prisma.vdclAgreement.findUnique({
      where: { contributorId },
      select: {
        id: true,
        licenceKey: true,
        withdrawnAt: true,
        activeVersionId: true,
      },
    });

    if (existingAgreement?.withdrawnAt) {
      // Withdrawal is the contributor's own decision and it is not undone
      // by starting a new draft. Reinstating is a support conversation, so
      // it is not presented as something to click through here.
      blockers.push({
        requirement: 'No withdrawn licence',
        detail:
          'You withdrew your licence. Contact support if you want to license your recordings again.',
        actionable: false,
      });
    }

    const inventory = await this.compilation.previewInventory({ contributorId });

    if (inventory.eligibleCount < MIN_ELIGIBLE_RECORDINGS) {
      blockers.push({
        requirement: 'Eligible recordings',
        detail:
          inventory.excludedCount > 0
            ? 'None of your recordings are eligible yet. See the breakdown below for why.'
            : 'You have no completed recordings yet.',
        actionable: true,
      });
    }

    return {
      ready: blockers.length === 0,
      blockers,
      inventory,
      dialectTags: inventory.dialectTags,
      existingAgreement,
      coverage: await this.coverage(contributorId, existingAgreement),
    };
  }

  /**
   * Counts eligible recordings outside the ACTIVE manifest, by (kind, id) --
   * the two record tables have independent id spaces. Without an active
   * version every eligible recording is uncovered.
   */
  async coverage(
    contributorId: string,
    agreement: { id: string; withdrawnAt: Date | null; activeVersionId: string | null } | null,
  ): Promise<LicenceCoverage> {
    const [active, inFlight] = agreement
      ? await Promise.all([
          agreement.activeVersionId
            ? this.prisma.vdclVersion.findFirst({
                where: { id: agreement.activeVersionId, status: VdclVersionStatus.ACTIVE },
                select: {
                  id: true,
                  version: true,
                  countersignedAt: true,
                  manifest: { select: { id: true, recordingCount: true } },
                },
              })
            : null,
          this.prisma.vdclVersion.findFirst({
            where: { agreementId: agreement.id, status: { in: IN_FLIGHT_STATUSES } },
            orderBy: { version: 'desc' },
            select: { id: true, version: true, status: true },
          }),
        ])
      : [null, null];

    const covered = active?.manifest
      ? await this.prisma.vdclManifestItem.findMany({
          where: { manifestId: active.manifest.id },
          select: { recordKind: true, recordingId: true },
        })
      : [];
    const coveredKeys = new Set(covered.map((row) => kindKey(row.recordKind, row.recordingId)));

    const where = { userId: contributorId, status: { not: SubmissionStatus.PENDING } };
    const [words, conversations] = await Promise.all([
      this.prisma.wordRecording.findMany({ where, select: ELIGIBILITY_SELECT }),
      this.prisma.domainConversationRecording.findMany({
        where,
        select: DOMAIN_ELIGIBILITY_SELECT,
      }),
    ]);

    let uncoveredCount = 0;
    for (const candidate of [...words.map(wordCandidate), ...conversations.map(domainCandidate)]) {
      if (coveredKeys.has(kindKey(candidate.recordKind, candidate.id))) continue;
      if (classify(candidate, { contributorId }).eligible) uncoveredCount += 1;
    }

    return {
      activeVersion: active
        ? {
            versionId: active.id,
            version: active.version,
            countersignedAt: active.countersignedAt,
            recordingCount: active.manifest?.recordingCount ?? 0,
          }
        : null,
      inFlightVersion: inFlight
        ? { versionId: inFlight.id, version: inFlight.version, status: inFlight.status }
        : null,
      // A withdrawn licence cannot be updated from the app, so nothing is
      // "waiting" on the contributor there.
      uncoveredCount: agreement?.withdrawnAt ? 0 : uncoveredCount,
    };
  }
}
