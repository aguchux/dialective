import { Prisma } from '@dialectiva/db';
import { WalletController } from './wallet.controller';

jest.mock('@dialectiva/db', () => ({
  ...jest.requireActual('@dialectiva/db'),
  creditTrainingPayout: jest.fn(),
  creditAdminFunding: jest.fn(),
  adjustAdminWallet: jest.fn(),
}));

const OWNER_ID = 'trainer-1';
const ACCOUNT_ID = 'bank-account-1';

/**
 * Bank and mobile-money withdrawals the team pays by hand. A free-entry
 * account (provider 'manual') needs Bank Transfer payouts
 * (isPlatformPayoutEnabled); a Flutterwave-verified account is accepted
 * while either Flutterwave or Bank Transfer payouts are on, and the
 * Flutterwave allowlists only apply when Flutterwave will pay it.
 */
function setup(opts: { provider?: string; flutterwave?: boolean; platform?: boolean } = {}) {
  const payoutAccount = {
    id: ACCOUNT_ID,
    userId: OWNER_ID,
    type: 'BANK',
    provider: opts.provider ?? 'manual',
    country: 'NG',
    currency: 'NGN',
    bankName: 'Test Bank',
    bankCode: null,
    accountNumberMasked: '******1234',
    accountName: 'Ada Trainer',
  };
  const prisma = {
    payoutAccount: { findUnique: jest.fn().mockResolvedValue(payoutAccount) },
    user: {
      findUniqueOrThrow: jest.fn().mockResolvedValue({
        email: 'trainer@example.com',
        emailVerified: true,
        phoneVerifiedAt: new Date(),
        kycStatus: 'APPROVED',
      }),
    },
    country: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ currencyCode: 'NGN', usdExchangeRate: new Prisma.Decimal(1500) }),
    },
    wallet: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'wallet-1',
        userId: OWNER_ID,
        balance: { toNumber: () => 1000 },
      }),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    withdrawalRequest: {
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'withdrawal-1', ...data }),
        ),
    },
    ledgerEntry: { create: jest.fn().mockResolvedValue({}) },
    otpCode: {
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: undefined as unknown as (input: unknown) => Promise<unknown>,
  };
  prisma.$transaction = jest.fn(async (input: unknown) => {
    if (typeof input === 'function') return (input as (tx: unknown) => unknown)(prisma);
    return Promise.all(input as Promise<unknown>[]);
  });

  const platformSettings = {
    getWithdrawalsEnabledStatus: jest.fn().mockResolvedValue({ enabled: true, message: null }),
    isFlutterwavePayoutsEnabled: jest.fn().mockResolvedValue(opts.flutterwave ?? false),
    isPlatformPayoutEnabled: jest.fn().mockResolvedValue(opts.platform ?? true),
    getAllowedFlutterwaveCurrencies: jest.fn().mockResolvedValue(['GHS']),
    getAllowedFlutterwaveCountries: jest.fn().mockResolvedValue(['GH']),
    getMinWithdrawalTokens: jest.fn().mockResolvedValue(1),
    getMinWalletBalanceTokens: jest.fn().mockResolvedValue(0),
    getMinCompletedTasksForWithdrawal: jest.fn().mockResolvedValue(0),
    isPhoneVerificationRequired: jest.fn().mockResolvedValue(false),
    isKycRequiredForWithdrawals: jest.fn().mockResolvedValue(false),
    getKycMinWithdrawalTokens: jest.fn().mockResolvedValue(0),
    getTokenUsdRate: jest.fn().mockResolvedValue(new Prisma.Decimal(1)),
  };
  const otp = { verifyWithoutConsuming: jest.fn().mockResolvedValue({ id: 'otp-1' }) };
  const controller = new WalletController(
    prisma as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    platformSettings as never,
    otp as never,
    {} as never,
    {} as never,
  );
  return { controller, prisma };
}

const req = { user: { sub: OWNER_ID } } as never;
const body = {
  tokenAmount: 50,
  payoutMethod: 'BANK' as const,
  payoutAccountId: ACCOUNT_ID,
  otpRequestId: 'otp-1',
  code: '123456',
};

describe('WalletController.createWithdrawal to a hand-paid bank or mobile money account', () => {
  it('accepts a free-entry account while Bank Transfer payouts are on, Flutterwave off', async () => {
    const { controller, prisma } = setup();

    await expect(controller.createWithdrawal(req, body as never)).resolves.toMatchObject({
      status: 'PENDING',
    });
    expect(prisma.withdrawalRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        payoutMethod: 'BANK',
        payoutAccountId: ACCOUNT_ID,
        destinationCountry: 'NG',
        destinationCurrency: 'NGN',
      }),
    });
  });

  it('refuses a free-entry account while Bank Transfer payouts are off', async () => {
    const { controller, prisma } = setup({ platform: false, flutterwave: true });

    await expect(controller.createWithdrawal(req, body as never)).rejects.toThrow(
      'Fiat withdrawals are currently disabled',
    );
    expect(prisma.withdrawalRequest.create).not.toHaveBeenCalled();
  });

  it('accepts a Flutterwave account for hand payment while Flutterwave is off', async () => {
    const { controller, prisma } = setup({ provider: 'flutterwave' });

    await controller.createWithdrawal(req, body as never);
    expect(prisma.withdrawalRequest.create).toHaveBeenCalled();
  });

  it('applies the Flutterwave allowlists when Flutterwave will pay', async () => {
    const { controller, prisma } = setup({ provider: 'flutterwave', flutterwave: true });

    await expect(controller.createWithdrawal(req, body as never)).rejects.toThrow(
      'NGN is not an allowed withdrawal currency',
    );
    expect(prisma.withdrawalRequest.create).not.toHaveBeenCalled();
  });

  it('refuses every fiat account when both rails are off', async () => {
    const { controller } = setup({ provider: 'flutterwave', platform: false });

    await expect(controller.createWithdrawal(req, body as never)).rejects.toThrow(
      'Fiat withdrawals are currently disabled',
    );
  });

  it('refuses a payout method that does not match the account type', async () => {
    const { controller, prisma } = setup();

    await expect(
      controller.createWithdrawal(req, { ...body, payoutMethod: 'CRYPTO_SAVED' } as never),
    ).rejects.toThrow('This payout account is paid by BANK');
    expect(prisma.withdrawalRequest.create).not.toHaveBeenCalled();
  });

  it('refuses a code another request already consumed, before any debit', async () => {
    const { controller, prisma } = setup();
    prisma.otpCode.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(controller.createWithdrawal(req, body as never)).rejects.toThrow(
      'Invalid or expired code',
    );
    expect(prisma.wallet.updateMany).not.toHaveBeenCalled();
    expect(prisma.withdrawalRequest.create).not.toHaveBeenCalled();
  });

  it('writes no request or ledger row when the balance does not cover it', async () => {
    const { controller, prisma } = setup();
    prisma.wallet.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(controller.createWithdrawal(req, body as never)).rejects.toThrow(
      'Insufficient balance',
    );
    expect(prisma.withdrawalRequest.create).not.toHaveBeenCalled();
    expect(prisma.ledgerEntry.create).not.toHaveBeenCalled();
  });
});
