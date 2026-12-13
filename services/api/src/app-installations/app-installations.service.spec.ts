import { AppInstallationsService } from './app-installations.service';

function setup() {
  const prisma = {
    appInstallation: {
      upsert: jest.fn().mockResolvedValue({ id: 'row-1' }),
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn((ops: unknown[]) => Promise.all(ops)),
  };
  return { service: new AppInstallationsService(prisma as never), prisma };
}

const INSTALL = '6f1c2f0e-4c4b-4a53-9a51-1f0f3b8f4e11';

describe('AppInstallationsService.report', () => {
  it('upserts by installation id and moves the row to the reporting user', async () => {
    const { service, prisma } = setup();

    await service.report('user-2', {
      installationId: INSTALL,
      platform: 'ANDROID',
      appVersion: '1.0.0',
      osVersion: '15',
      deviceModel: 'Pixel 8',
    });

    const call = prisma.appInstallation.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ installationId: INSTALL });
    expect(call.create).toMatchObject({
      installationId: INSTALL,
      userId: 'user-2',
      platform: 'ANDROID',
      appVersion: '1.0.0',
      buildVersion: null,
      deviceModel: 'Pixel 8',
    });
    expect(call.update).toMatchObject({ userId: 'user-2', osVersion: '15' });
    expect(call.update.lastSeenAt).toBeInstanceOf(Date);
    expect(call.update).not.toHaveProperty('firstSeenAt');
  });
});

describe('AppInstallationsService.list', () => {
  it('filters by platform and searches the user name or email, newest activity first', async () => {
    const { service, prisma } = setup();
    prisma.appInstallation.count.mockResolvedValue(51);

    const result = await service.list({ page: 2, pageSize: 25, search: 'ada', platform: 'IOS' });

    const where = {
      platform: 'IOS',
      user: {
        OR: [
          { email: { contains: 'ada', mode: 'insensitive' } },
          { firstName: { contains: 'ada', mode: 'insensitive' } },
          { lastName: { contains: 'ada', mode: 'insensitive' } },
        ],
      },
    };
    expect(prisma.appInstallation.count).toHaveBeenCalledWith({ where });
    expect(prisma.appInstallation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, orderBy: { lastSeenAt: 'desc' }, skip: 25, take: 25 }),
    );
    expect(result).toMatchObject({ page: 2, total: 51, totalPages: 3 });
  });
});

describe('AppInstallationsService.summary', () => {
  it('counts installs, distinct users and recent activity windows', async () => {
    const { service, prisma } = setup();
    const now = new Date('2026-12-13T12:00:00Z');
    prisma.appInstallation.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(7);
    prisma.appInstallation.groupBy
      .mockResolvedValueOnce([{ userId: 'a' }, { userId: 'b' }, { userId: 'c' }])
      .mockResolvedValueOnce([{ platform: 'ANDROID', _count: { _all: 9 } }])
      .mockResolvedValueOnce([{ appVersion: null, _count: { _all: 2 } }]);

    const result = await service.summary(now);

    expect(result).toEqual({
      installations: 10,
      users: 3,
      active7Days: 4,
      active30Days: 7,
      byPlatform: [{ platform: 'ANDROID', count: 9 }],
      byVersion: [{ appVersion: 'unknown', count: 2 }],
    });
    expect(prisma.appInstallation.count).toHaveBeenCalledWith({
      where: { lastSeenAt: { gte: new Date('2026-12-06T12:00:00Z') } },
    });
  });
});
