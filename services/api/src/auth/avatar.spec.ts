import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { avatarPublicUrl } from './avatar';

const USER_ID = '11111111-1111-4111-8111-111111111111';

function baseUser(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    firstName: 'Ada',
    lastName: 'Obi',
    gender: null,
    email: 'ada@example.com',
    role: 'TRAINER',
    status: 'ACTIVE',
    trainerRating: null,
    validatorLevel: null,
    emailVerified: null,
    phoneNumber: null,
    phoneVerifiedAt: null,
    avatarKey: null,
    kycStatus: 'NOT_STARTED',
    kycVerifiedAt: null,
    originCountryId: null,
    countryId: null,
    dialectId: null,
    dialectVariantId: null,
    referralCode: 'ABC',
    emailNotificationsEnabled: true,
    smsNotificationsEnabled: true,
    twoFactorEmailEnabled: false,
    twoFactorSmsEnabled: false,
    marketingNotificationsEnabled: true,
    blogNewsNotificationsEnabled: true,
    courseNotificationsEnabled: true,
    pwaInstalledAt: null,
    auditHoldAt: null,
    auditHoldReleasedAt: null,
    dialect: null,
    dialectVariant: null,
    ...overrides,
  };
}

describe('AuthService avatars', () => {
  const prisma = {
    user: { findUnique: jest.fn(), update: jest.fn() },
  };
  const storage = {
    createPresignedUploadUrl: jest.fn(),
    getObjectMetadata: jest.fn(),
    makeObjectPublic: jest.fn().mockResolvedValue(undefined),
    deleteObject: jest.fn(),
  };
  let service: AuthService;
  const env = { ...process.env };

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.SPACES_ENDPOINT = 'https://nyc3.digitaloceanspaces.com';
    process.env.SPACES_MARKETING_BUCKET = 'test-marketing';
    service = new AuthService(
      prisma as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      storage as any,
      {} as any,
      {} as any,
    );
  });

  afterAll(() => {
    process.env = env;
  });

  it('issues a private upload URL for a server-generated key under the caller prefix', async () => {
    storage.createPresignedUploadUrl.mockResolvedValue({
      url: 'https://signed',
      key: 'ignored',
      expiresInSeconds: 900,
    });
    const result = await service.createAvatarUploadUrl(USER_ID, 'image/png');
    expect(result.uploadUrl).toBe('https://signed');
    expect(result.key).toMatch(new RegExp(`^avatars/${USER_ID}/[0-9a-f-]{36}\\.png$`));
    expect(storage.createPresignedUploadUrl).toHaveBeenCalledWith(
      'test-marketing',
      result.key,
      'image/png',
    );
  });

  it('rejects a key outside the caller prefix without touching storage', async () => {
    await expect(service.setAvatar(USER_ID, 'avatars/someone-else/x.png')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.setAvatar(USER_ID, `avatars/${USER_ID}/../other/x.png`),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.getObjectMetadata).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('rejects and deletes an upload that is too large or not an allowed image', async () => {
    const key = `avatars/${USER_ID}/a.png`;
    storage.getObjectMetadata.mockResolvedValue({
      contentLength: 6 * 1024 * 1024,
      contentType: 'image/png',
    });
    await expect(service.setAvatar(USER_ID, key)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    storage.getObjectMetadata.mockResolvedValue({ contentLength: 100, contentType: 'text/html' });
    await expect(service.setAvatar(USER_ID, key)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(storage.deleteObject).toHaveBeenCalledTimes(2);
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(storage.makeObjectPublic).not.toHaveBeenCalled();
  });

  it('rejects a key that was never uploaded', async () => {
    storage.getObjectMetadata.mockRejectedValue(new Error('NotFound'));
    await expect(service.setAvatar(USER_ID, `avatars/${USER_ID}/a.png`)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('sets the avatar, returns its public URL and deletes the previous photo', async () => {
    const key = `avatars/${USER_ID}/new.jpg`;
    storage.getObjectMetadata.mockResolvedValue({ contentLength: 2048, contentType: 'image/jpeg' });
    prisma.user.findUnique.mockResolvedValue({ avatarKey: `avatars/${USER_ID}/old.jpg` });
    prisma.user.update.mockResolvedValue(baseUser({ avatarKey: key }));

    const user = await service.setAvatar(USER_ID, key);

    expect(storage.makeObjectPublic).toHaveBeenCalledWith('test-marketing', key);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: USER_ID }, data: { avatarKey: key } }),
    );
    expect(user.avatarUrl).toBe(
      `https://test-marketing.nyc3.digitaloceanspaces.com/avatars/${USER_ID}/new.jpg`,
    );
    expect(storage.deleteObject).toHaveBeenCalledWith(
      'test-marketing',
      `avatars/${USER_ID}/old.jpg`,
    );
  });

  it('removes the avatar and still succeeds when the storage delete fails', async () => {
    prisma.user.findUnique.mockResolvedValue({ avatarKey: `avatars/${USER_ID}/old.jpg` });
    prisma.user.update.mockResolvedValue(baseUser());
    storage.deleteObject.mockRejectedValue(new Error('spaces down'));

    const user = await service.removeAvatar(USER_ID);

    expect(user.avatarUrl).toBeNull();
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { avatarKey: null } }),
    );
  });

  it('avatarPublicUrl returns null without a key or endpoint', () => {
    expect(avatarPublicUrl(null)).toBeNull();
    delete process.env.SPACES_ENDPOINT;
    expect(avatarPublicUrl('avatars/x/y.png')).toBeNull();
  });
});
