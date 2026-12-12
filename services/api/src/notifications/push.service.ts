import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@dialectiva/db';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterPushDeviceDto } from './dto/register-push-device.dto';

/**
 * Mobile push notifications through Expo's push service.
 *
 * The trainer app (`mobile/`) registers an Expo push token per device. Expo
 * relays to FCM (Android) and APNs (iOS) using the credentials stored in the
 * EAS project, so api holds no Firebase or Apple key of its own.
 *
 * Sending is best effort: it runs after the notification rows are committed,
 * never throws, and a failure only costs the push, not the in-app inbox entry.
 */
export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH_SIZE = 100; // Expo's per-request maximum
const DEVICE_PAGE_SIZE = 1000;
const MAX_BODY_LENGTH = 500;

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string | null>;
}

export interface PushSendResult {
  attempted: number;
  accepted: number;
  failed: number;
  pruned: number;
}

interface ExpoTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Registers (or moves) a device token to `userId`. */
  async registerDevice(userId: string, dto: RegisterPushDeviceDto) {
    await this.prisma.pushDevice.upsert({
      where: { token: dto.token },
      create: {
        userId,
        token: dto.token,
        platform: dto.platform,
        appVersion: dto.appVersion ?? null,
      },
      update: { userId, platform: dto.platform, appVersion: dto.appVersion ?? null },
    });
    return { registered: true };
  }

  /** Removes a device token, only if it belongs to `userId`. */
  async unregisterDevice(userId: string, token: string) {
    const result = await this.prisma.pushDevice.deleteMany({ where: { token, userId } });
    return { removed: result.count };
  }

  /** Sends `message` to every registered device of the users matching `where`. Never throws. */
  async sendToUsers(where: Prisma.UserWhereInput, message: PushMessage): Promise<PushSendResult> {
    const result: PushSendResult = { attempted: 0, accepted: 0, failed: 0, pruned: 0 };
    try {
      let cursor: string | undefined;
      for (;;) {
        const devices = await this.prisma.pushDevice.findMany({
          where: { user: where },
          select: { id: true, token: true },
          orderBy: { id: 'asc' },
          take: DEVICE_PAGE_SIZE,
          ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        });
        if (devices.length === 0) break;
        for (let i = 0; i < devices.length; i += EXPO_BATCH_SIZE) {
          const batch = devices.slice(i, i + EXPO_BATCH_SIZE).map((d) => d.token);
          await this.sendBatch(batch, message, result);
        }
        if (devices.length < DEVICE_PAGE_SIZE) break;
        cursor = devices[devices.length - 1].id;
      }
    } catch (err) {
      this.logger.error(`Push fan-out aborted: ${(err as Error).message}`);
    }
    if (result.attempted > 0) {
      this.logger.log(
        `Push sent: attempted=${result.attempted} accepted=${result.accepted} failed=${result.failed} pruned=${result.pruned}`,
      );
    }
    return result;
  }

  private async sendBatch(tokens: string[], message: PushMessage, result: PushSendResult) {
    result.attempted += tokens.length;
    const body = truncate(message.body, MAX_BODY_LENGTH);
    let tickets: ExpoTicket[];
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          tokens.map((to) => ({
            to,
            title: message.title,
            body,
            data: message.data ?? {},
            sound: 'default',
            channelId: 'default',
          })),
        ),
      });
      if (!res.ok) {
        result.failed += tokens.length;
        this.logger.warn(`Expo push request failed: HTTP ${res.status}`);
        return;
      }
      const json = (await res.json()) as { data?: ExpoTicket[] };
      tickets = Array.isArray(json.data) ? json.data : [];
    } catch (err) {
      result.failed += tokens.length;
      this.logger.warn(`Expo push request failed: ${(err as Error).message}`);
      return;
    }

    const stale: string[] = [];
    tokens.forEach((token, index) => {
      const ticket = tickets[index];
      if (ticket?.status === 'ok') {
        result.accepted += 1;
        return;
      }
      result.failed += 1;
      if (ticket?.details?.error === 'DeviceNotRegistered') stale.push(token);
    });
    if (stale.length) {
      const removed = await this.prisma.pushDevice.deleteMany({ where: { token: { in: stale } } });
      result.pruned += removed.count;
    }
  }
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;
}
