import { AuthService } from './auth.service';

const ADMIN_ID = '00000000-0000-4000-8000-000000000000';
const USER_ID = '11111111-1111-4111-8111-111111111111';

describe('AuthService.deleteUser audio purge', () => {
  const prisma = {
    user: { findUnique: jest.fn(), delete: jest.fn() },
    blogPost: { count: jest.fn() },
    course: { count: jest.fn() },
    wordRecording: { findMany: jest.fn(), updateMany: jest.fn() },
    domainConversationRecording: { findMany: jest.fn(), updateMany: jest.fn() },
    kycCaptureEvidence: { findMany: jest.fn() },
    vdclVersion: { findMany: jest.fn() },
  };
  const storage = { deleteObject: jest.fn() };
  const platformSettings = { isAdminPayoutOtpEnabled: jest.fn() };
  let service: AuthService;

  beforeEach(() => {
    jest.resetAllMocks();
    platformSettings.isAdminPayoutOtpEnabled.mockResolvedValue(false);
    prisma.user.findUnique.mockResolvedValue({ id: USER_ID, avatarKey: null });
    prisma.blogPost.count.mockResolvedValue(0);
    prisma.course.count.mockResolvedValue(0);
    prisma.kycCaptureEvidence.findMany.mockResolvedValue([]);
    prisma.vdclVersion.findMany.mockResolvedValue([]);
    service = new AuthService(
      prisma as any,
      {} as any,
      {} as any,
      platformSettings as any,
      {} as any,
      storage as any,
      {} as any,
      {} as any,
    );
  });

  it('deletes word and conversation audio and stamps only the rows it purged', async () => {
    prisma.wordRecording.findMany.mockResolvedValue([
      { id: 'w1', audioBucket: 'words', audioKey: 'a.m4a' },
      { id: 'w2', audioBucket: 'words', audioKey: 'b.m4a' },
    ]);
    prisma.domainConversationRecording.findMany.mockResolvedValue([
      { id: 'c1', audioBucket: 'convos', audioKey: 'c.m4a' },
    ]);
    storage.deleteObject.mockImplementation(async (_b: string, key: string) => {
      if (key === 'b.m4a') throw new Error('spaces down');
    });

    await expect(service.deleteUser(ADMIN_ID, USER_ID)).resolves.toEqual({
      id: USER_ID,
      deleted: true,
    });

    expect(storage.deleteObject).toHaveBeenCalledWith('convos', 'c.m4a');
    expect(prisma.wordRecording.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['w1'] } },
      data: expect.objectContaining({ audioBucket: null, audioKey: null }),
    });
    expect(prisma.domainConversationRecording.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['c1'] } },
      data: expect.objectContaining({ audioBucket: null, audioKey: null }),
    });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: USER_ID } });
  });

  it('deletes identity-verification images and licence documents', async () => {
    prisma.wordRecording.findMany.mockResolvedValue([]);
    prisma.domainConversationRecording.findMany.mockResolvedValue([]);
    prisma.kycCaptureEvidence.findMany.mockResolvedValue([{ bucket: 'kyc', key: 'selfie.jpg' }]);
    prisma.vdclVersion.findMany.mockResolvedValue([{ pdfKey: 'l.pdf', pngKey: null }]);

    await service.deleteUser(ADMIN_ID, USER_ID);

    expect(prisma.kycCaptureEvidence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { kycVerification: { userId: USER_ID } } }),
    );
    expect(storage.deleteObject).toHaveBeenCalledWith('kyc', 'selfie.jpg');
    expect(storage.deleteObject).toHaveBeenCalledWith(expect.any(String), 'l.pdf');
    expect(storage.deleteObject).toHaveBeenCalledTimes(2);
    expect(prisma.user.delete).toHaveBeenCalled();
  });
});
