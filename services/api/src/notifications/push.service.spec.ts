import { NotificationsService } from './notifications.service';
import { EXPO_PUSH_URL, PushService } from './push.service';

function tokens(n: number, offset = 0) {
  return Array.from({ length: n }, (_, i) => ({
    id: `d${String(i + offset).padStart(5, '0')}`,
    token: `ExponentPushToken[tok${i + offset}]`,
  }));
}

function setup() {
  const prisma = {
    pushDevice: {
      upsert: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      findMany: jest.fn(),
    },
  };
  const service = new PushService(prisma as never);
  return { service, prisma };
}

function okResponse(tickets: unknown[]) {
  return { ok: true, status: 200, json: async () => ({ data: tickets }) };
}

describe('PushService', () => {
  const realFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn();
    global.fetch = fetchMock as never;
  });
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('registers a token by upserting on the token, moving it to the caller', async () => {
    const { service, prisma } = setup();
    await service.registerDevice('user-2', {
      token: 'ExponentPushToken[abcdefgh12]',
      platform: 'ANDROID' as never,
      appVersion: '1.0.0',
    });
    expect(prisma.pushDevice.upsert).toHaveBeenCalledWith({
      where: { token: 'ExponentPushToken[abcdefgh12]' },
      create: expect.objectContaining({ userId: 'user-2', platform: 'ANDROID' }),
      update: expect.objectContaining({ userId: 'user-2' }),
    });
  });

  it('only removes a token that belongs to the caller', async () => {
    const { service, prisma } = setup();
    await service.unregisterDevice('user-1', 'ExponentPushToken[abcdefgh12]');
    expect(prisma.pushDevice.deleteMany).toHaveBeenCalledWith({
      where: { token: 'ExponentPushToken[abcdefgh12]', userId: 'user-1' },
    });
  });

  it('batches 100 tokens per Expo request and pages devices by cursor', async () => {
    const { service, prisma } = setup();
    prisma.pushDevice.findMany
      .mockResolvedValueOnce(tokens(1000))
      .mockResolvedValueOnce(tokens(150, 1000));
    fetchMock.mockImplementation(async (_url: string, init: { body: string }) =>
      okResponse(JSON.parse(init.body).map(() => ({ status: 'ok', id: 'x' }))),
    );

    const result = await service.sendToUsers({}, { title: 'T', body: 'B', data: { href: '/x' } });

    expect(result).toEqual({ attempted: 1150, accepted: 1150, failed: 0, pruned: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(12);
    expect(fetchMock.mock.calls[0][0]).toBe(EXPO_PUSH_URL);
    const first = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(first).toHaveLength(100);
    expect(first[0]).toEqual(
      expect.objectContaining({
        title: 'T',
        body: 'B',
        data: { href: '/x' },
        channelId: 'default',
      }),
    );
    expect(prisma.pushDevice.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ skip: 1, cursor: { id: 'd00999' } }),
    );
  });

  it('prunes tokens Expo reports as DeviceNotRegistered', async () => {
    const { service, prisma } = setup();
    prisma.pushDevice.findMany.mockResolvedValueOnce(tokens(3));
    prisma.pushDevice.deleteMany.mockResolvedValue({ count: 1 });
    fetchMock.mockResolvedValue(
      okResponse([
        { status: 'ok', id: 'a' },
        { status: 'error', details: { error: 'DeviceNotRegistered' } },
        { status: 'error', details: { error: 'MessageRateExceeded' } },
      ]),
    );

    const result = await service.sendToUsers({}, { title: 'T', body: 'B' });

    expect(result).toEqual({ attempted: 3, accepted: 1, failed: 2, pruned: 1 });
    expect(prisma.pushDevice.deleteMany).toHaveBeenCalledWith({
      where: { token: { in: ['ExponentPushToken[tok1]'] } },
    });
  });

  it('never throws when Expo or the database fails', async () => {
    const { service, prisma } = setup();
    prisma.pushDevice.findMany.mockResolvedValueOnce(tokens(2));
    fetchMock.mockRejectedValue(new Error('network down'));
    await expect(service.sendToUsers({}, { title: 'T', body: 'B' })).resolves.toEqual({
      attempted: 2,
      accepted: 0,
      failed: 2,
      pruned: 0,
    });

    prisma.pushDevice.findMany.mockRejectedValueOnce(new Error('db down'));
    await expect(service.sendToUsers({}, { title: 'T', body: 'B' })).resolves.toEqual({
      attempted: 0,
      accepted: 0,
      failed: 0,
      pruned: 0,
    });
  });

  it('truncates long bodies', async () => {
    const { service, prisma } = setup();
    prisma.pushDevice.findMany.mockResolvedValueOnce(tokens(1));
    fetchMock.mockResolvedValue(okResponse([{ status: 'ok' }]));
    await service.sendToUsers({}, { title: 'T', body: 'x'.repeat(2000) });
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body)[0];
    expect(sent.body.length).toBe(500);
    expect(sent.body.endsWith('…')).toBe(true);
  });
});

describe('NotificationsService.publishUpdate push fan-out', () => {
  function publishSetup(recipientIds: string[]) {
    const tx = {
      systemUpdate: { create: jest.fn().mockResolvedValue({ id: 'up1', href: '/learn/x' }) },
      userNotification: { createMany: jest.fn() },
    };
    const prisma = {
      systemUpdate: { findUnique: jest.fn().mockResolvedValue(null) },
      user: { findMany: jest.fn().mockResolvedValue(recipientIds.map((id) => ({ id }))) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const push = { sendToUsers: jest.fn().mockResolvedValue(undefined) };
    const service = new NotificationsService(prisma as never, push as never);
    return { service, push };
  }

  it('pushes to the same audience as the inbox after committing', async () => {
    const { service, push } = publishSetup(['u1', 'u2']);
    await service.publishUpdate({ kind: 'COURSE' as never, title: ' New ', message: ' Msg ' });
    expect(push.sendToUsers).toHaveBeenCalledWith(
      expect.objectContaining({ courseNotificationsEnabled: true }),
      { title: 'New', body: 'Msg', data: { href: '/learn/x', updateId: 'up1' } },
    );
  });

  it('does not push when nobody receives the update', async () => {
    const { service, push } = publishSetup([]);
    await service.publishUpdate({ kind: 'COURSE' as never, title: 'New', message: 'Msg' });
    expect(push.sendToUsers).not.toHaveBeenCalled();
  });
});
