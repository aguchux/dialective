import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { OtpPurpose } from '@dialectiva/db';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../sms/sms.service';
import { SmsDeliveryException } from '../sms/sms-delivery.exception';
import { WhatsappService } from '../sms/whatsapp.service';
import { WhatsappDeliveryException } from '../sms/whatsapp-delivery.exception';
import { generateOpaqueToken, hashToken } from '../auth/token.util';
import { generateOtpCode, hashOtpCode } from './otp.util';

export type OtpChannel = 'EMAIL' | 'SMS' | 'WHATSAPP';

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_TTL_SECONDS = OTP_TTL_MS / 1000;

export interface IssuedTicketOtp {
  ticket: string;
  expiresInSeconds: number;
}

export interface IssuedRequestOtp {
  otpRequestId: string;
  expiresInSeconds: number;
}

/**
 * Shared OTP CRUD for every purpose (registration/login/withdrawal/deposit/
 * admin-payout) -- see OtpCode's doc comment in schema.prisma for why this
 * is one table/service rather than one per purpose. Two issuance shapes:
 *   - issueWithTicket: for pre-auth flows (registration/login) where the
 *     caller isn't authenticated yet -- returns an opaque ticket the client
 *     must present alongside the code, since there's no req.user to bind to.
 *   - issueForUser: for authenticated flows (wallet/admin transactions)
 *     where req.user.sub already identifies the caller -- returns the row id
 *     directly (no ticket needed) plus, when contextHash is supplied, binds
 *     the code to the exact transaction details it was issued for.
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly sms: SmsService,
    private readonly whatsapp: WhatsappService,
  ) {}

  /**
   * Sends the code on BOTH channels whenever SMS or WHATSAPP is in play,
   * rather than picking one -- a trainer with thin SMS coverage for their
   * country (see SmsFallbackChain / smsProviderOrder), or a mis/under-
   * configured MailerSend WhatsApp setup (see PlatformSettingsService.
   * getWhatsappConfig), must never be left with zero delivered codes just
   * because that channel was preferred. destination/channel (from
   * resolveOtpDestination) still decides the PRIMARY channel and is used as
   * the sole channel when there's no phone to dual-send to (e.g. unverified
   * phone -- channel is EMAIL and destination is the email); once SMS or
   * WHATSAPP is the channel, email also goes out too, in parallel, using
   * the user's own email address looked up here (rather than threading an
   * extra parameter through every call site, since every caller already has
   * the row) -- EXCEPT for PHONE_VERIFICATION, which is deliberately
   * SMS/WhatsApp-only (mirrors resend()'s existing behavior): the whole
   * point of that purpose is proving ownership of the phone number being
   * verified, so an emailed code proves nothing and must never be sent
   * regardless of primary-channel deliverability. Every other purpose keeps
   * the dual-send safety net. A failed provider no longer needs to be
   * caught specially -- it simply means only the email side landed (when
   * email was even in play), which already happened unconditionally.
   */
  private async deliver(
    channel: OtpChannel,
    destination: string,
    code: string,
    purpose: OtpPurpose,
    userId: string,
  ): Promise<void> {
    if (channel === 'EMAIL') {
      await this.mail.sendOtpEmail(destination, code, purpose);
      return;
    }
    const primarySend =
      channel === 'WHATSAPP'
        ? this.whatsapp.sendOtp(destination, code)
        : this.sms.sendOtp(destination, code);
    const expectedException =
      channel === 'WHATSAPP' ? WhatsappDeliveryException : SmsDeliveryException;
    const channelLabel = channel === 'WHATSAPP' ? 'WhatsApp' : 'SMS';

    if (purpose === 'PHONE_VERIFICATION') {
      try {
        await primarySend;
      } catch (err) {
        if (!(err instanceof expectedException)) throw err;
        // PHONE_VERIFICATION has no email fallback by design, so this warning
        // is the ONLY trace that a member was left with no code at all. It
        // carries the provider errors because without them a total delivery
        // outage is indistinguishable from a member not typing the code in:
        // both just look like an unconsumed OtpCode row.
        this.logger.warn(
          `${channelLabel} delivery failed for user=${userId} purpose=${purpose} (no email fallback for this purpose) -- ${describeDeliveryError(err)}`,
        );
        throw err;
      }
      return;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    const results = await Promise.allSettled([
      primarySend,
      ...(user ? [this.mail.sendOtpEmail(user.email, code, purpose)] : []),
    ]);
    const [primaryResult, mailResult] = results;
    if (
      primaryResult.status === 'rejected' &&
      !(primaryResult.reason instanceof expectedException)
    ) {
      throw primaryResult.reason;
    }
    if (primaryResult.status === 'rejected') {
      this.logger.warn(
        `${channelLabel} delivery failed for user=${userId} purpose=${purpose} -- ${describeDeliveryError(primaryResult.reason)}`,
      );
    }
    if (mailResult?.status === 'rejected') {
      this.logger.warn(
        `Email delivery failed for user=${userId} purpose=${purpose} -- ${describeDeliveryError(mailResult.reason)}`,
      );
    }
    if (primaryResult.status === 'rejected' && mailResult?.status === 'fulfilled') {
      // The caller gets a success response off the back of the email alone.
      // Say so explicitly: a member who expected an SMS and never looks at
      // their inbox reports this as "no code arrived", and the request log
      // would otherwise show a clean 200.
      this.logger.warn(
        `${channelLabel} down, delivered by email only: user=${userId} purpose=${purpose}`,
      );
    }
    if (primaryResult.status === 'rejected' && (!mailResult || mailResult.status === 'rejected')) {
      throw primaryResult.reason;
    }
  }

  async issueWithTicket(
    userId: string,
    purpose: OtpPurpose,
    destination: string,
    channel: OtpChannel = 'EMAIL',
  ): Promise<IssuedTicketOtp> {
    const { code, hash: codeHash } = generateOtpCode();
    const { token: ticket, hash: ticketHash } = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await this.prisma.otpCode.create({
      data: { userId, purpose, codeHash, ticketHash, expiresAt },
    });
    await this.deliver(channel, destination, code, purpose, userId);

    return { ticket, expiresInSeconds: OTP_TTL_SECONDS };
  }

  async issueForUser(
    userId: string,
    purpose: OtpPurpose,
    destination: string,
    contextHash: string | null,
    channel: OtpChannel = 'EMAIL',
  ): Promise<IssuedRequestOtp> {
    const { code, hash: codeHash } = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    const row = await this.prisma.otpCode.create({
      data: { userId, purpose, codeHash, contextHash, expiresAt },
    });
    await this.deliver(channel, destination, code, purpose, userId);

    return { otpRequestId: row.id, expiresInSeconds: OTP_TTL_SECONDS };
  }

  /**
   * Regenerates the code on the same still-pending row (keeps the same
   * ticket/otpRequestId/contextHash so the client doesn't need to re-fetch
   * an id) -- simpler than minting a fresh row, and equally safe since the
   * old code is overwritten (no longer valid) the moment this runs. Routes
   * to SMS for PHONE_VERIFICATION (destination = user.phoneNumber, set by
   * the same request that created this row) always -- deliberately no email
   * dual-send here, since the whole point of this purpose is proving phone
   * ownership, which an emailed code cannot do. LOGIN dual-sends SMS+email
   * whenever the user has SMS 2FA enabled (matching AuthService.login's
   * issuance choice) regardless of whether email 2FA is also on -- same
   * deliverability guarantee as OtpService.deliver, since a mandatory
   * security step must never have a channel-coverage dead end, even one
   * gated behind an opt-in 2FA preference.
   */
  async resend(idOrTicket: string, byTicket: boolean): Promise<void> {
    const row = byTicket
      ? await this.prisma.otpCode.findUnique({ where: { ticketHash: hashToken(idOrTicket) } })
      : await this.prisma.otpCode.findUnique({ where: { id: idOrTicket } });

    if (!row || row.consumedAt || row.expiresAt < new Date()) {
      throw new UnauthorizedException('This code request is no longer valid');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: row.userId } });
    const { code, hash: codeHash } = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await this.prisma.otpCode.update({
      where: { id: row.id },
      data: { codeHash, expiresAt, attempts: 0 },
    });

    if (row.purpose === 'PHONE_VERIFICATION') {
      if (!user.phoneNumber)
        throw new UnauthorizedException('This code request is no longer valid');
      await this.sms.sendOtp(user.phoneNumber, code);
      return;
    }

    const useSms = row.purpose === 'LOGIN' && user.twoFactorSmsEnabled && !!user.phoneVerifiedAt;
    if (useSms && user.phoneNumber) {
      const results = await Promise.allSettled([
        this.sms.sendOtp(user.phoneNumber, code),
        this.mail.sendOtpEmail(user.email, code, row.purpose),
      ]);
      const [smsResult, mailResult] = results;
      if (smsResult.status === 'rejected') {
        this.logger.warn(`SMS delivery failed for user=${user.id} purpose=${row.purpose}`);
      }
      if (mailResult.status === 'rejected') {
        this.logger.warn(`Email delivery failed for user=${user.id} purpose=${row.purpose}`);
        if (smsResult.status === 'rejected') throw smsResult.reason;
      }
      return;
    }
    await this.mail.sendOtpEmail(user.email, code, row.purpose);
  }

  /**
   * Looks up by ticket (pre-auth flows) or by id (authenticated flows),
   * validates purpose/expiry/lockout/context binding, compares the code,
   * and on success marks the row consumed -- all in one call so every
   * caller enforces the same checks in the same order. Throws
   * UnauthorizedException with a generic message on any failure (never
   * reveals which specific check failed, to avoid leaking state to a
   * brute-forcer). Does NOT run inside a transaction by default; callers
   * that need the consume-write to be atomic with a balance debit (e.g.
   * withdrawal) should use verifyWithoutConsuming + consumeInTransaction
   * instead.
   */
  async verify(params: {
    ticket?: string;
    otpRequestId?: string;
    userId?: string;
    purpose: OtpPurpose;
    code: string;
    contextHash?: string;
  }) {
    const row = await this.loadAndValidate(params);
    // Conditional on consumedAt still being null, so two concurrent
    // requests carrying the same code cannot both succeed.
    const claimed = await this.prisma.otpCode.updateMany({
      where: { id: row.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (claimed.count === 0) throw new UnauthorizedException('Invalid or expired code');
    return row;
  }

  /** Read-only validation, no write -- pairs with a caller-supplied transaction that folds in the consume write itself. */
  async verifyWithoutConsuming(params: {
    ticket?: string;
    otpRequestId?: string;
    userId?: string;
    purpose: OtpPurpose;
    code: string;
    contextHash?: string;
  }) {
    return this.loadAndValidate(params);
  }

  private async loadAndValidate(params: {
    ticket?: string;
    otpRequestId?: string;
    userId?: string;
    purpose: OtpPurpose;
    code: string;
    contextHash?: string;
  }) {
    const row = params.ticket
      ? await this.prisma.otpCode.findUnique({ where: { ticketHash: hashToken(params.ticket) } })
      : params.otpRequestId
        ? await this.prisma.otpCode.findUnique({ where: { id: params.otpRequestId } })
        : null;

    const invalid = () => new UnauthorizedException('Invalid or expired code');

    if (!row || row.purpose !== params.purpose) throw invalid();
    if (params.userId && row.userId !== params.userId) throw invalid();
    if (row.consumedAt || row.expiresAt < new Date()) throw invalid();
    if (row.attempts >= row.maxAttempts) throw invalid();
    if (params.contextHash !== undefined && row.contextHash !== params.contextHash) {
      throw new UnauthorizedException('This code was issued for a different transaction');
    }

    // Every guess spends one attempt before the comparison, claimed
    // atomically against the cap, so parallel guesses cannot exceed
    // maxAttempts between the read above and the increment.
    const spent = await this.prisma.otpCode.updateMany({
      where: { id: row.id, attempts: { lt: row.maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    if (spent.count === 0) throw invalid();
    if (hashOtpCode(params.code) !== row.codeHash) {
      throw invalid();
    }

    return row;
  }
}

/**
 * Unwraps the provider detail from a delivery failure.
 *
 * SmsFallbackChain/WhatsappService throw a bare
 * Sms/WhatsappDeliveryException once every provider in the order has
 * failed, having already logged each provider's own error separately. The
 * exception itself therefore carries no cause, so `${err}` alone yields
 * nothing actionable -- include whatever message and cause it does have so
 * one log line names the failure rather than only its category.
 */
function describeDeliveryError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = (err as { cause?: unknown }).cause;
  const causeText =
    cause instanceof Error ? `: ${cause.message}` : cause ? `: ${String(cause)}` : '';
  return `${err.name}: ${err.message}${causeText}`;
}
