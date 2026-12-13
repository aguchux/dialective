import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KycRecheckRunTrigger, KycStatus, LedgerEntryType, Prisma } from '@dialectiva/db';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformSettingsService } from '../settings/platform-settings.service';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../sms/sms.service';
import { DiditDecision, DiditService } from './didit.service';
import { SelfHostedKycService } from './self-hosted-kyc.service';
import { recheckEligibility } from './kyc-recheck-policy';
import {
  decryptKycField,
  encryptKycField,
  fingerprintKycDocument,
  maskDocumentNumber,
} from '../common/kyc-crypto.util';

const NON_TERMINAL_STATUSES: KycStatus[] = [
  KycStatus.NOT_STARTED,
  KycStatus.IN_PROGRESS,
  KycStatus.IN_REVIEW,
];

const TERMINAL_STATUSES: KycStatus[] = [
  KycStatus.APPROVED,
  KycStatus.DECLINED,
  KycStatus.ABANDONED,
  KycStatus.EXPIRED,
];

/** Maps Didit's own status vocabulary onto our KycStatus enum -- see didit.service.ts's DiditDecision.status, which passes the raw string through unmodified from their webhook/decision payload. */
const DIDIT_STATUS_MAP: Record<string, KycStatus> = {
  'Not Started': KycStatus.NOT_STARTED,
  'In Progress': KycStatus.IN_PROGRESS,
  'In Review': KycStatus.IN_REVIEW,
  Approved: KycStatus.APPROVED,
  Declined: KycStatus.DECLINED,
  Abandoned: KycStatus.ABANDONED,
  Expired: KycStatus.EXPIRED,
  'Kyc Expired': KycStatus.EXPIRED,
  Resubmitted: KycStatus.IN_PROGRESS,
  'Awaiting User': KycStatus.IN_PROGRESS,
};

@Injectable()
export class KycService {
  private readonly logger = new Logger(KycService.name);
  private recheckRunning = false;
  private recheckCursor: string | undefined;

  @Cron('0 */5 * * * *')
  async recheckScheduled(): Promise<void> {
    if (this.recheckRunning) return;
    this.recheckRunning = true;
    try {
      const result = await this.recheckAndRecord('SCHEDULED', this.recheckCursor);
      this.recheckCursor = result.nextCursor ?? undefined;
      if (result.scanned) this.logger.log(`DLKYC recheck: ${JSON.stringify(result)}`);
    } catch (error) {
      this.logger.error(`DLKYC recheck failed: ${String(error)}`);
    } finally {
      this.recheckRunning = false;
    }
  }

  /**
   * Wraps recheckSelfHosted(preview=false, ...) with a persisted
   * KycRecheckRun row, so an admin can see whether the scheduled sweep is
   * actually running (and what it found) without tailing pod logs -- see
   * KycRecheckRun's schema doc comment. Shared by both the cron
   * (recheckScheduled) and the admin-triggered manual run (recheckRun
   * below); preview calls never go through here (see recheckSelfHosted's
   * own doc comment for why preview stays unwritten).
   */
  private async recheckAndRecord(trigger: KycRecheckRunTrigger, after?: string) {
    const startedAt = new Date();
    try {
      const result = await this.recheckSelfHosted(false, after);
      await this.prisma.kycRecheckRun.create({
        data: {
          trigger,
          startedAt,
          finishedAt: new Date(),
          enabled: result.enabled,
          scanned: result.scanned,
          eligible: result.eligible,
          approved: result.approved,
          skipped: result.skipped,
          errors: result.errors,
          nextCursor: result.nextCursor,
        },
      });
      return result;
    } catch (error) {
      await this.prisma.kycRecheckRun
        .create({
          data: {
            trigger,
            startedAt,
            finishedAt: new Date(),
            enabled: false,
            errorMessage: String(error),
          },
        })
        .catch((persistError) => {
          // A history-write failure must never mask the original error, or
          // silently swallow it either -- log both and still rethrow below.
          this.logger.error(`DLKYC recheck run-history write failed: ${String(persistError)}`);
        });
      throw error;
    }
  }

  /**
   * Pure scan-and-maybe-approve logic, called both directly by the
   * preview endpoint (read-only, no KycRecheckRun row written -- preview
   * is meant to be cheaply repeatable from the admin UI without spamming
   * run history) and indirectly via recheckAndRecord (preview=false,
   * which DOES persist a KycRecheckRun row) from both the cron and the
   * manual "run" endpoint.
   */
  async recheckSelfHosted(preview = true, after?: string) {
    const enabled = await this.settings.isSelfHostedKycAutoApproveEnabled();
    const thresholds = await this.settings.getSelfHostedKycThresholds();
    const result = {
      enabled,
      scanned: 0,
      eligible: 0,
      approved: 0,
      skipped: 0,
      errors: 0,
      nextCursor: null as string | null,
      thresholds,
    };
    if (!enabled) return result;
    const rows = await this.prisma.kycVerification.findMany({
      where: {
        provider: 'self',
        status: KycStatus.IN_REVIEW,
        ...(after ? { id: { gt: after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: 100,
    });
    result.scanned = rows.length;
    result.nextCursor = rows.length === 100 ? rows[rows.length - 1].id : null;
    for (const row of rows) {
      try {
        if (!row.decisionEncryptedJson) {
          result.skipped++;
          continue;
        }
        const raw = JSON.parse(
          decryptKycField(
            row.decisionEncryptedJson as unknown as Parameters<typeof decryptKycField>[0],
          ),
        );
        if (
          recheckEligibility(
            row.faceMatchScore?.toNumber() ?? null,
            row.livenessScore?.toNumber() ?? null,
            raw,
            thresholds,
          )
        ) {
          result.skipped++;
          continue;
        }
        const approved = await this.prisma.$transaction(
          async (tx) => {
            // Serializable transactions prevent cancellation, a newer attempt or a
            // second API replica from racing the decision and account update.
            const latest = await tx.kycVerification.findFirst({
              where: { userId: row.userId },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            });
            if (!latest || latest.id !== row.id || latest.status !== KycStatus.IN_REVIEW)
              return false;
            if (
              JSON.stringify(latest.decisionEncryptedJson) !==
              JSON.stringify(row.decisionEncryptedJson)
            )
              return false;
            const user = await tx.user.findUnique({ where: { id: row.userId } });
            if (!user || user.kycStatus !== KycStatus.IN_REVIEW) return false;
            if (preview) return true;
            const now = new Date();
            const claimed = await tx.kycVerification.updateMany({
              where: { id: row.id, status: KycStatus.IN_REVIEW },
              data: {
                status: KycStatus.APPROVED,
                declineReason: null,
                decisionEncryptedJson: encryptKycField(
                  JSON.stringify({
                    ...raw,
                    band: 'APPROVE',
                    approvalSource: 'threshold-recheck',
                    approvedAt: now.toISOString(),
                    thresholds,
                  }),
                ) as unknown as Prisma.InputJsonValue,
              },
            });
            if (!claimed.count) return false;
            await tx.user.update({
              where: { id: row.userId },
              data: { kycStatus: KycStatus.APPROVED, kycVerifiedAt: now },
            });
            return true;
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        if (approved) {
          result.eligible++;
          if (!preview) result.approved++;
        } else result.skipped++;
      } catch (error) {
        result.errors++;
        this.logger.warn(`DLKYC recheck deferred verification=${row.id}: ${String(error)}`);
      }
    }
    return result;
  }

  /** Manual trigger -- same recheckAndRecord path as the cron, so a manually-forced run shows up in the same history list. */
  async recheckRun() {
    return this.recheckAndRecord('MANUAL');
  }

  /** Most-recent-first history of every persisted recheck run (scheduled or manual) -- lets an admin confirm the cron is actually firing every 5 minutes without tailing logs. */
  async listRecheckRuns(limit = 20) {
    return this.prisma.kycRecheckRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly didit: DiditService,
    private readonly selfHosted: SelfHostedKycService,
    private readonly settings: PlatformSettingsService,
    private readonly mail: MailService,
    @Optional() private readonly sms?: SmsService,
  ) {}

  /**
   * Best-effort decline/revoke notification -- mirrors the pattern in
   * WordsService.checkAuditHoldThreshold: a failed email/SMS send must never
   * unwind the decision that was already applied, so both are fire-and-forget
   * with their own try/catch + logger call.
   */
  private async notifyKycDeclined(userId: string, reason: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        phoneNumber: true,
        phoneVerifiedAt: true,
        smsNotificationsEnabled: true,
      },
    });
    if (!user) return;

    try {
      await this.mail.sendKycDeclinedEmail({ trainerEmail: user.email, reason });
    } catch (err) {
      this.logger.error(
        `Failed to send KYC decline email for user=${userId}: ${(err as Error).message}`,
      );
    }

    if (this.sms && user.phoneNumber && user.phoneVerifiedAt && user.smsNotificationsEnabled) {
      try {
        await this.sms.sendTransactional(
          user.phoneNumber,
          `Dialect Library: your identity verification was declined. Reason: ${reason}. Please review and resubmit from your dashboard.`,
        );
      } catch (err) {
        this.logger.error(
          `Failed to send KYC decline SMS for user=${userId}: ${(err as Error).message}`,
        );
      }
    }
  }

  async getActiveProvider(): Promise<'didit' | 'self'> {
    return this.settings.getActiveKycProvider();
  }

  /**
   * Abandons any KycVerification (and its User.kycStatus) that has sat in a
   * non-terminal status for longer than the admin-configured timeout,
   * gated behind kycAutoCancelStaleEnabled -- off by default so no existing
   * in-flight verification is affected until an admin opts in. Marking as
   * ABANDONED (not deleting) frees the trainer to start a fresh session via
   * createVerificationSession, since that method only blocks on
   * kycStatus===APPROVED.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async autoCancelStaleVerifications(): Promise<void> {
    const { enabled, minutes } = await this.settings.getKycAutoCancelStaleSettings();
    if (!enabled) return;

    const staleBefore = new Date(Date.now() - minutes * 60 * 1000);
    const stale = await this.prisma.kycVerification.findMany({
      where: {
        status: { in: NON_TERMINAL_STATUSES },
        createdAt: { lt: staleBefore },
        NOT: { provider: 'self', status: KycStatus.IN_REVIEW },
      },
      select: { id: true, userId: true },
    });
    if (stale.length === 0) return;

    for (const verification of stale) {
      const cancelled = await this.prisma.kycVerification.updateMany({
        where: {
          id: verification.id,
          status: { in: NON_TERMINAL_STATUSES },
          NOT: { provider: 'self', status: KycStatus.IN_REVIEW },
        },
        data: {
          status: KycStatus.ABANDONED,
          declineReason: `Auto-cancelled after ${minutes} minutes without completion.`,
        },
      });
      if (!cancelled.count) continue;
      // Only reflect ABANDONED onto User.kycStatus if this user has no
      // OTHER active (non-stale) attempt still in flight -- a user can have
      // more than one KycVerification row (each createVerificationSession
      // call inserts a new one), and a fresher retry shouldn't be clobbered
      // by an older attempt's timeout.
      const stillActive = await this.prisma.kycVerification.findFirst({
        where: {
          userId: verification.userId,
          status: { in: NON_TERMINAL_STATUSES },
          createdAt: { gte: staleBefore },
        },
        select: { id: true },
      });
      if (!stillActive) {
        await this.prisma.user.updateMany({
          where: { id: verification.userId, kycStatus: { in: NON_TERMINAL_STATUSES } },
          data: { kycStatus: KycStatus.ABANDONED },
        });
      }
    }
    this.logger.log(`Auto-cancelled ${stale.length} stale Didit verification(s)`);
  }

  /**
   * `options.provider` pins the provider for this session instead of the
   * admin's active one -- the mobile app passes 'self' because it only
   * offers DLKYC. SelfHostedKycService.createSession still refuses when
   * DLKYC is disabled.
   */
  async createVerificationSession(
    userId: string,
    callbackUrl: string,
    options: { provider?: 'didit' | 'self' } = {},
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { kycStatus: true },
    });
    if (user.kycStatus === KycStatus.APPROVED) {
      throw new BadRequestException('You are already verified');
    }

    const provider = options.provider ?? (await this.getActiveProvider());
    if (provider === 'self') {
      const { sessionId, kycAppUrl } = await this.selfHosted.createSession(userId, callbackUrl);
      await this.prisma.user.update({
        where: { id: userId },
        data: { kycStatus: KycStatus.IN_PROGRESS },
      });
      // SelfHostedKycService.createSession already inserted the
      // KycVerification row (it needs the row's id before the handoff token
      // can be signed) -- unlike the Didit branch below, no upsert needed
      // here since providerSessionId is a freshly generated uuid, never a
      // replay of an existing session.
      return { sessionId, url: kycAppUrl, provider: 'self' as const };
    }

    const session = await this.didit.createSession(userId, callbackUrl);
    // Didit can hand back an already-known session_id for the same
    // vendor_data (e.g. the user re-opens the verification dialog while
    // their prior session is still active, or retries right after cancelling
    // -- Didit may still be holding that session open on its side even
    // though we just marked our row ABANDONED) -- upsert instead of create
    // so that replay doesn't 500 on the providerSessionId unique constraint.
    // The update branch must reset status back to IN_PROGRESS (and clear any
    // prior decline reason) rather than no-op, otherwise a cancel-then-retry
    // that lands on the same Didit session id would leave this row stuck
    // ABANDONED while User.kycStatus below is set back to IN_PROGRESS --
    // the two fall out of sync and cancelMyVerification can no longer find
    // an "active" row to cancel on a subsequent stuck attempt.
    await this.prisma.kycVerification.upsert({
      where: { providerSessionId: session.sessionId },
      create: {
        userId,
        providerSessionId: session.sessionId,
        status: KycStatus.IN_PROGRESS,
      },
      update: {
        status: KycStatus.IN_PROGRESS,
        declineReason: null,
      },
    });
    await this.prisma.user.update({
      where: { id: userId },
      data: { kycStatus: KycStatus.IN_PROGRESS },
    });
    return { ...session, provider: 'didit' as const };
  }

  /**
   * Lets a trainer escape a DIDIT verification stuck in IN_PROGRESS/IN_REVIEW
   * (Didit never resolved it, and the admin-gated auto-cancel cron above is
   * off by default / has a long timeout) without waiting on an admin.
   * Abandons the user's current non-terminal attempt so createVerificationSession
   * (which only blocks on kycStatus===APPROVED) is immediately unblocked.
   */
  async cancelMyVerification(userId: string) {
    const verification = await this.prisma.kycVerification.findFirst({
      where: { userId, status: { in: NON_TERMINAL_STATUSES } },
      orderBy: { createdAt: 'desc' },
    });
    if (!verification) {
      // Defensive fallback: User.kycStatus (the denormalized read-cache the
      // dashboard actually renders from) can end up non-terminal with no
      // matching KycVerification row in that state -- e.g. a prior retry
      // landed on a Didit session_id that got upserted without resetting
      // status. Reset the User row directly so the trainer is never stuck
      // with no way out even if the two fell out of sync.
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { kycStatus: true },
      });
      if (user && NON_TERMINAL_STATUSES.includes(user.kycStatus)) {
        await this.prisma.user.update({
          where: { id: userId },
          data: { kycStatus: KycStatus.ABANDONED },
        });
        return { cancelled: true };
      }
      throw new NotFoundException('No active verification to cancel');
    }
    await this.abandon(verification.id, userId, 'Cancelled by user to retry verification.');
    return { cancelled: true };
  }

  /**
   * DLKYC (self-hosted) has no external reviewer -- unlike Didit, where the
   * admin queue is oversight-only because Didit's own reviewers make the
   * approve/decline call, a self-hosted IN_REVIEW row has no other path to
   * a terminal decision. Restricted to provider="self" rows: a Didit row
   * always resolves via its webhook or the existing refresh/cancel actions,
   * never via a manual override here. Reuses applyDecision so
   * User.kycStatus/kycVerifiedAt/the duplicate-identity-fingerprint check
   * all apply identically to a manual admin decision.
   */
  async adminApproveSelfHosted(id: string) {
    const verification = await this.getReviewableSelfHostedVerification(id);
    await this.applyDecision(verification.id, verification.userId, KycStatus.APPROVED, {
      status: 'Approved',
      idVerifications: [],
      faceMatchScore: verification.faceMatchScore?.toNumber() ?? null,
      faceMatchStatus: null,
      livenessScore: verification.livenessScore?.toNumber() ?? null,
      livenessStatus: null,
      declineReason: null,
      raw: { provider: 'self', adminOverride: 'approve' },
    });
    // Self-guards on the peer-review count: if reviewers did the work the
    // fee is theirs and this is a no-op. Only an admin deciding without
    // any peer review gives the member their money back.
    await this.refundReviewFeeIfUnreviewed(verification.id);
    return this.prisma.kycVerification.findUniqueOrThrow({ where: { id } });
  }

  async adminDeclineSelfHosted(id: string, reason: string) {
    const verification = await this.getReviewableSelfHostedVerification(id);
    await this.applyDecision(verification.id, verification.userId, KycStatus.DECLINED, {
      status: 'Declined',
      idVerifications: [],
      faceMatchScore: verification.faceMatchScore?.toNumber() ?? null,
      faceMatchStatus: null,
      livenessScore: verification.livenessScore?.toNumber() ?? null,
      livenessStatus: null,
      declineReason: reason,
      raw: { provider: 'self', adminOverride: 'decline', reason },
    });
    await this.refundReviewFeeIfUnreviewed(verification.id);
    await this.notifyKycDeclined(verification.userId, reason);
    return this.prisma.kycVerification.findUniqueOrThrow({ where: { id } });
  }

  /**
   * Reverses a previously-APPROVED verification (either provider) back to
   * DECLINED -- e.g. fraud or a duplicate identity discovered after the
   * fact. Unlike adminApproveSelfHosted/adminDeclineSelfHosted, this is not
   * restricted to provider="self": a Didit-approved user can turn out to be
   * fraudulent just as easily, and Didit's own dashboard has no path to
   * tell this platform to revoke. Reuses applyDecision so User.kycStatus/
   * kycVerifiedAt update identically to every other decision path, and
   * immediately re-blocks the withdrawal/onboarding gates (both check only
   * kycStatus === APPROVED). Also clears diditIdentityFingerprint so the
   * user isn't permanently locked out of ever re-verifying under the
   * duplicate-identity check in applyDecision.
   */
  async adminRevokeVerification(id: string, reason: string) {
    const verification = await this.prisma.kycVerification.findUnique({ where: { id } });
    if (!verification) throw new NotFoundException('Verification not found');
    if (verification.status !== KycStatus.APPROVED) {
      throw new BadRequestException('Only an APPROVED verification can be revoked');
    }
    await this.applyDecision(verification.id, verification.userId, KycStatus.DECLINED, {
      status: 'Declined',
      idVerifications: [],
      faceMatchScore: verification.faceMatchScore?.toNumber() ?? null,
      faceMatchStatus: null,
      livenessScore: verification.livenessScore?.toNumber() ?? null,
      livenessStatus: null,
      declineReason: reason,
      raw: { provider: verification.provider, adminOverride: 'revoke', reason },
    });
    await this.prisma.user.update({
      where: { id: verification.userId },
      data: { diditIdentityFingerprint: null },
    });
    this.logger.warn(`Admin revoked previously-approved KycVerification ${id}: ${reason}`);
    await this.notifyKycDeclined(verification.userId, reason);
    return this.prisma.kycVerification.findUniqueOrThrow({ where: { id } });
  }

  private async getReviewableSelfHostedVerification(id: string) {
    const verification = await this.prisma.kycVerification.findUnique({ where: { id } });
    if (!verification) throw new NotFoundException('Verification not found');
    if (verification.provider !== 'self') {
      throw new BadRequestException(
        'Only self-hosted (DLKYC) verifications can be manually approved or declined here.',
      );
    }
    if (TERMINAL_STATUSES.includes(verification.status)) {
      throw new BadRequestException('This verification is already resolved');
    }
    return verification;
  }

  /** Admin counterpart of cancelMyVerification, for the KYC oversight queue. */
  async adminCancel(id: string) {
    const verification = await this.prisma.kycVerification.findUnique({ where: { id } });
    if (!verification) throw new NotFoundException('Verification not found');
    if (TERMINAL_STATUSES.includes(verification.status)) {
      throw new BadRequestException('This verification is already resolved');
    }
    await this.abandon(verification.id, verification.userId, 'Cancelled by admin to allow retry.');
    return this.prisma.kycVerification.findUniqueOrThrow({ where: { id } });
  }

  private async abandon(verificationId: string, userId: string, reason: string) {
    await this.prisma.$transaction([
      this.prisma.kycVerification.update({
        where: { id: verificationId },
        data: { status: KycStatus.ABANDONED, declineReason: reason },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { kycStatus: KycStatus.ABANDONED },
      }),
    ]);
  }

  async getMyStatus(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { kycStatus: true, kycVerifiedAt: true },
    });
    return { kycStatus: user.kycStatus, kycVerifiedAt: user.kycVerifiedAt };
  }

  async handleWebhook(
    payload: {
      session_id?: string;
      status?: string;
      webhook_type?: string;
      decision?: Record<string, unknown>;
    },
    rawBody: Buffer,
    headers: Record<string, string | undefined>,
  ) {
    if (!this.didit.verifyWebhookSignature(rawBody, headers, payload)) {
      this.logger.warn('Rejected Didit webhook with invalid signature');
      return { received: false };
    }
    const sessionId = payload.session_id;
    if (!sessionId) {
      return { received: true, matched: false };
    }
    const verification = await this.prisma.kycVerification.findUnique({
      where: { providerSessionId: sessionId },
    });
    if (!verification) {
      this.logger.warn(`Didit webhook for unknown session ${sessionId}`);
      return { received: true, matched: false };
    }
    // Idempotency: a resolved (terminal) status is never overwritten by a
    // stale/replayed webhook -- once APPROVED/DECLINED/ABANDONED/EXPIRED,
    // further deliveries for the same session are safe no-ops.
    if (TERMINAL_STATUSES.includes(verification.status)) {
      return { received: true, duplicate: true };
    }

    const status = mapDiditStatus(payload.status);
    const decision = payload.decision
      ? parseWebhookDecision(payload.status, payload.decision)
      : null;
    await this.applyDecision(verification.id, verification.userId, status, decision);
    return { received: true, matched: true };
  }

  /**
   * Called by kyc.controller.ts's POST /kyc/self/submit once a trainer has
   * completed document + selfie capture in the DLKYC app. Runs
   * SelfHostedKycService.evaluate() then feeds its DiditDecision-shaped
   * result through the exact same applyDecision path Didit's webhook uses,
   * so User.kycStatus/kycVerifiedAt updates identically regardless of
   * provider.
   */
  async submitSelfHostedVerification(verificationId: string, userId: string) {
    const verification = await this.prisma.kycVerification.findUnique({
      where: { id: verificationId },
    });
    if (!verification || verification.userId !== userId || verification.provider !== 'self') {
      throw new NotFoundException('Verification not found');
    }
    const decision = await this.selfHosted.evaluate(verificationId, userId);
    const status = mapSelfHostedStatus(decision.status);
    await this.applyDecision(verification.id, userId, status, decision);
    // Charged on submission, before any reviewer spends effort. Only for
    // a verification that actually lands in peer review -- one auto-decided
    // outright never reaches a reviewer, so there is nothing to fund.
    if (status === KycStatus.IN_REVIEW) {
      await this.chargeReviewFee(verification.id, userId);
    }
    return this.getMyStatus(userId);
  }

  /**
   * Charge the applicant for their own ID Review.
   *
   * Peer reviewers used to be paid with freshly minted DL, which made
   * every verification an issuance event. The member being verified funds
   * it instead, so the fee CIRCULATES (applicant -> reviewers) rather than
   * inflating supply, and a member has a concrete reason to acquire DL.
   *
   * Never blocks verification. KYC is a compliance requirement, and a
   * member who cannot withdraw or trade without it must not be stranded by
   * a thin wallet -- so a member who cannot pay is charged whatever they
   * have and the platform absorbs the rest, recorded in
   * reviewFeeShortfall. That column is the evidence for whether a lending
   * system is actually needed: if it stays empty, nobody was ever blocked.
   *
   * Idempotent via reviewFeeChargedAt, claimed with an updateMany guard so
   * two concurrent submissions of the same verification cannot both charge.
   */
  async chargeReviewFee(verificationId: string, userId: string): Promise<void> {
    const integration = await this.prisma.integration.findUnique({
      where: { slug: 'p2p-kyc-review' },
    });
    // No integration, disabled, or a zero fee -- nothing to charge, and
    // the platform keeps funding reviewers exactly as before.
    if (!integration || !integration.enabled) return;
    const fee = integration.feeTokenAmount;
    if (fee.lessThanOrEqualTo(0)) return;

    try {
      await this.prisma.$transaction(async (tx) => {
        // Claim first: if another call already charged this verification,
        // this updates nothing and we stop rather than double-charging.
        const claimed = await tx.kycVerification.updateMany({
          where: { id: verificationId, reviewFeeChargedAt: null },
          data: { reviewFeeChargedAt: new Date() },
        });
        if (claimed.count === 0) return;

        const wallet = await tx.wallet.upsert({
          where: { userId },
          update: {},
          create: { userId },
        });
        // Take what they have, up to the fee. Decimal.min keeps this
        // exact rather than rounding through a float.
        const charged = Prisma.Decimal.min(wallet.balance, fee);
        const shortfall = fee.minus(charged);

        if (charged.greaterThan(0)) {
          await tx.wallet.update({
            where: { id: wallet.id },
            data: { balance: { decrement: charged } },
          });
          await tx.ledgerEntry.create({
            data: {
              walletId: wallet.id,
              type: LedgerEntryType.KYC_REVIEW_FEE,
              amount: charged.negated(),
              reference: verificationId,
            },
          });
        }
        await tx.kycVerification.update({
          where: { id: verificationId },
          data: { reviewFeeTokenAmount: charged, reviewFeeShortfall: shortfall },
        });

        if (shortfall.greaterThan(0)) {
          this.logger.warn(
            `KYC review fee shortfall: user=${userId} verification=${verificationId} owed=${fee.toString()} paid=${charged.toString()} shortfall=${shortfall.toString()}`,
          );
        }
      });
    } catch (err) {
      // Never fail a verification over its fee -- the member has already
      // done the work of submitting, and KYC must not be gated on billing.
      this.logger.error(`Failed to charge KYC review fee for ${verificationId}: ${String(err)}`);
    }
  }

  /**
   * Give the fee back when nobody reviewed the document.
   *
   * A verification that is cancelled, expires, or is decided by an admin
   * without any peer review consumed none of the work the fee pays for.
   * Refunds only what was actually taken (reviewFeeTokenAmount), never the
   * shortfall the platform covered.
   */
  async refundReviewFeeIfUnreviewed(verificationId: string): Promise<void> {
    try {
      const verification = await this.prisma.kycVerification.findUnique({
        where: { id: verificationId },
        select: {
          userId: true,
          reviewFeeTokenAmount: true,
          reviewFeeChargedAt: true,
          reviewFeeRefundedAt: true,
          _count: { select: { peerReviews: true } },
        },
      });
      if (
        !verification ||
        !verification.reviewFeeChargedAt ||
        verification.reviewFeeRefundedAt ||
        // Somebody did the work -- the fee is theirs, not refundable.
        verification._count.peerReviews > 0
      ) {
        return;
      }
      const amount = verification.reviewFeeTokenAmount;
      if (!amount || amount.lessThanOrEqualTo(0)) {
        // Nothing was taken (full shortfall); just close it out so a
        // later call does not keep re-examining this row.
        await this.prisma.kycVerification.updateMany({
          where: { id: verificationId, reviewFeeRefundedAt: null },
          data: { reviewFeeRefundedAt: new Date() },
        });
        return;
      }

      await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.kycVerification.updateMany({
          where: { id: verificationId, reviewFeeRefundedAt: null },
          data: { reviewFeeRefundedAt: new Date() },
        });
        if (claimed.count === 0) return;

        const wallet = await tx.wallet.upsert({
          where: { userId: verification.userId },
          update: {},
          create: { userId: verification.userId },
        });
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { increment: amount } },
        });
        await tx.ledgerEntry.create({
          data: {
            walletId: wallet.id,
            type: LedgerEntryType.KYC_REVIEW_FEE_REFUND,
            amount,
            reference: verificationId,
          },
        });
      });
      this.logger.log(`Refunded unreviewed KYC review fee for ${verificationId}`);
    } catch (err) {
      this.logger.error(`Failed to refund KYC review fee for ${verificationId}: ${String(err)}`);
    }
  }

  /** Fallback poll used only by the admin "Refresh from Didit" action -- see didit.service.ts's getDecision doc comment. */
  async refreshFromProvider(id: string) {
    const verification = await this.prisma.kycVerification.findUnique({ where: { id } });
    if (!verification) throw new NotFoundException('Verification not found');
    if (verification.provider !== 'didit') {
      throw new BadRequestException(
        'This verification was not created via Didit and has no remote decision to refresh.',
      );
    }
    const decision = await this.didit.getDecision(verification.providerSessionId);
    const status = mapDiditStatus(decision.status);
    await this.applyDecision(verification.id, verification.userId, status, decision);
    return this.prisma.kycVerification.findUniqueOrThrow({ where: { id } });
  }

  private async applyDecision(
    verificationId: string,
    userId: string,
    status: KycStatus,
    decision: DiditDecision | null,
  ) {
    const idVerification = decision?.idVerifications[0];
    const resolvedAt = new Date();
    const verificationData = {
      status,
      documentType: idVerification?.documentType ?? undefined,
      documentNumberMasked: idVerification?.documentNumber
        ? maskDocumentNumber(idVerification.documentNumber)
        : undefined,
      faceMatchScore: decision?.faceMatchScore ?? undefined,
      livenessScore: decision?.livenessScore ?? undefined,
      declineReason: decision?.declineReason ?? undefined,
      decisionEncryptedJson: decision
        ? (encryptKycField(JSON.stringify(decision.raw)) as unknown as Prisma.InputJsonValue)
        : undefined,
      webhookReceivedAt: resolvedAt,
    };
    const identityFingerprint =
      status === KycStatus.APPROVED && idVerification?.documentNumber
        ? fingerprintKycDocument(idVerification.documentNumber)
        : null;

    try {
      await this.prisma.$transaction(
        async (tx) => {
          if (
            decision?.raw &&
            (decision.raw as Record<string, unknown>).approvalSource === 'submission'
          ) {
            const latest = await tx.kycVerification.findFirst({
              where: { userId },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            });
            if (!latest || latest.id !== verificationId || latest.status !== KycStatus.IN_PROGRESS)
              return;
          }
          await tx.kycVerification.update({
            where: { id: verificationId },
            data: verificationData,
          });
          await tx.user.update({
            where: { id: userId },
            data: {
              kycStatus: status,
              kycVerifiedAt: status === KycStatus.APPROVED ? resolvedAt : undefined,
              ...(identityFingerprint ? { diditIdentityFingerprint: identityFingerprint } : {}),
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (err) {
      const duplicateIdentity =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002' &&
        String(err.meta?.target ?? '').includes('diditIdentityFingerprint');
      if (!duplicateIdentity) throw err;

      // Do not reveal the account that already owns the identity. The raw
      // DIDIT decision remains encrypted for an authorised audit.
      await this.prisma.$transaction(async (tx) => {
        await tx.kycVerification.update({
          where: { id: verificationId },
          data: {
            ...verificationData,
            status: KycStatus.DECLINED,
            declineReason: 'This identity is already associated with another account.',
          },
        });
        await tx.user.update({
          where: { id: userId },
          data: { kycStatus: KycStatus.DECLINED, kycVerifiedAt: null },
        });
      });
      this.logger.warn(`DIDIT identity duplicate blocked for user=${userId}`);
    }
  }

  async adminList(filters: {
    status?: KycStatus;
    search?: string;
    page: number;
    pageSize: number;
  }) {
    const search = filters.search?.trim();
    const where: Prisma.KycVerificationWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(search
        ? {
            user: {
              OR: [
                { email: { contains: search, mode: 'insensitive' as const } },
                { firstName: { contains: search, mode: 'insensitive' as const } },
                { lastName: { contains: search, mode: 'insensitive' as const } },
                { phoneNumber: { contains: search, mode: 'insensitive' as const } },
              ],
            },
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.kycVerification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
        include: {
          user: {
            select: { id: true, email: true, firstName: true, lastName: true, phoneNumber: true },
          },
        },
      }),
      this.prisma.kycVerification.count({ where }),
    ]);
    return {
      items: items.map(toPublicVerification),
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    };
  }

  async adminGet(id: string) {
    const verification = await this.prisma.kycVerification.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, email: true, firstName: true, lastName: true, phoneNumber: true },
        },
      },
    });
    if (!verification) throw new NotFoundException('Verification not found');
    return toPublicVerification(verification);
  }

  /**
   * Decrypts and returns the raw decision payload -- the one place
   * decisionEncryptedJson is ever read back, gated to admins only
   * (RolesGuard on the controller route) and logged on every access, since
   * this is the only surface that can expose a trainer's raw document
   * number/name/DOB or self-hosted-kyc.service.ts's LLM-assisted OCR read.
   * For a self-hosted verification, `raw.botFindings` is the reviewer-
   * facing signal this exists for; for Didit, `raw` is its full decision
   * object as already stored today.
   */
  async adminGetDecision(id: string, adminId: string) {
    const verification = await this.prisma.kycVerification.findUnique({ where: { id } });
    if (!verification) throw new NotFoundException('Verification not found');
    if (!verification.decisionEncryptedJson) {
      return { raw: null };
    }
    this.logger.log(`Admin ${adminId} viewed decrypted decision for KycVerification ${id}`);
    const encrypted = verification.decisionEncryptedJson as unknown as {
      encryptedValue: string;
      iv: string;
      authTag: string;
    };
    const raw = JSON.parse(decryptKycField(encrypted));
    return { raw };
  }

  /** Lists captured evidence for a self-hosted verification (id/kind/capturedAt only -- never the bucket/key, since those are only ever resolved server-side by adminGetEvidenceRow for the redacted-copy endpoint). Didit verifications have no KycCaptureEvidence rows -- evidence lives on Didit's side. */
  async adminListEvidence(verificationId: string) {
    const verification = await this.prisma.kycVerification.findUnique({
      where: { id: verificationId },
    });
    if (!verification) throw new NotFoundException('Verification not found');
    const evidence = await this.prisma.kycCaptureEvidence.findMany({
      where: { kycVerificationId: verificationId },
      orderBy: { capturedAt: 'asc' },
      select: { id: true, kind: true, capturedAt: true },
    });
    return evidence;
  }

  /** Resolves one evidence row's bucket/key, scoped to the given verification so an evidence id from one trainer's verification can't be used to fetch another's. Used only by the redacted-copy endpoint -- raw bucket/key never leave this method. */
  async adminGetEvidenceRow(verificationId: string, evidenceId: string) {
    const evidence = await this.prisma.kycCaptureEvidence.findUnique({
      where: { id: evidenceId },
    });
    if (!evidence || evidence.kycVerificationId !== verificationId) {
      throw new NotFoundException('Evidence not found');
    }
    return evidence;
  }
}

function mapDiditStatus(status: string | undefined): KycStatus {
  if (!status) return KycStatus.IN_PROGRESS;
  return DIDIT_STATUS_MAP[status] ?? KycStatus.IN_PROGRESS;
}

/** self-hosted-kyc.service.ts's toDiditDecision emits the same "Approved"/"In Review"/"Declined" vocabulary Didit uses, so this reuses DIDIT_STATUS_MAP rather than a second lookup table. */
function mapSelfHostedStatus(status: string | undefined): KycStatus {
  return mapDiditStatus(status);
}

/** Parses the inline `decision` object a status.updated webhook carries -- same shape as DiditService.getDecision's fallback-poll response, so both paths converge on one DiditDecision shape before reaching applyDecision. */
function parseWebhookDecision(
  status: string | undefined,
  decision: Record<string, unknown>,
): DiditDecision {
  const idVerifications = toArray(decision.id_verifications).map((item) => ({
    documentType: strOrNull(item.document_type),
    documentNumber: strOrNull(item.document_number),
    firstName: strOrNull(item.first_name),
    lastName: strOrNull(item.last_name),
    dateOfBirth: strOrNull(item.date_of_birth),
    status: strOrNull(item.status),
  }));
  const faceMatch = toArray(decision.face_matches)[0];
  const liveness = toArray(decision.liveness_checks)[0];
  return {
    status: status ?? 'In Progress',
    idVerifications,
    faceMatchScore: numOrNull(faceMatch?.score),
    faceMatchStatus: strOrNull(faceMatch?.status),
    livenessScore: numOrNull(liveness?.score),
    livenessStatus: strOrNull(liveness?.status),
    declineReason: strOrNull(decision.decline_reason),
    raw: decision,
  };
}

function toArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function strOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function numOrNull(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function toPublicVerification(
  verification: Prisma.KycVerificationGetPayload<{
    include: {
      user: {
        select: {
          id: true;
          email: true;
          firstName: true;
          lastName: true;
          phoneNumber: true;
        };
      };
    };
  }>,
) {
  // Never includes decisionEncryptedJson -- ordinary reads never touch the decrypt path.
  return {
    id: verification.id,
    userId: verification.userId,
    user: verification.user,
    provider: verification.provider,
    status: verification.status,
    documentType: verification.documentType,
    documentNumberMasked: verification.documentNumberMasked,
    faceMatchScore: verification.faceMatchScore?.toString() ?? null,
    livenessScore: verification.livenessScore?.toString() ?? null,
    declineReason: verification.declineReason,
    webhookReceivedAt: verification.webhookReceivedAt,
    createdAt: verification.createdAt,
    updatedAt: verification.updatedAt,
  };
}
