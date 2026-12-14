import { GoneException } from '@nestjs/common';
import { P2PService } from './p2p.service';

const decimal = (value: number) => ({ toString: () => String(value), toNumber: () => value });

function setup(options: { currency?: string; exchangeRate?: number } = {}) {
  const currency = options.currency ?? 'NGN';
  const exchangeRate = options.exchangeRate ?? 1500;
  const settings = {
    id: 'default',
    enabled: true,
    sellOffersEnabled: true,
    buyRequestsEnabled: true,
    minTradeTokens: decimal(1),
    maxTradeTokens: decimal(1000),
    paymentWindowMinutes: 15,
    cancelGraceMinutes: 5,
    offerExpiryMinutes: 1440,
    maxOpenOffersPerUser: 5,
    maxOpenTradesPerUser: 3,
    allowedFiatCurrencies: 'NGN,USD,USDT,USDC',
    allowedPaymentMethods: 'BANK_TRANSFER,MOBILE_MONEY,STABLECOIN',
    disputeWindowMinutes: 1440,
    adminOtpRequiredForDisputes: true,
  };
  const account = {
    id: 'account-1',
    userId: 'user-1',
    type: currency === 'USDT' ? 'STABLECOIN_WALLET' : 'BANK',
    currency,
  };
  const prisma: any = {
    p2PMarketSettings: { upsert: jest.fn().mockResolvedValue(settings) },
    p2PTokenOffer: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'offer-1' }),
    },
    p2POfferPaymentMethod: { createMany: jest.fn() },
    payoutAccount: { findMany: jest.fn().mockResolvedValue([account]) },
    // Settled-task counts behind the sell gate -- these suites are about
    // pricing, so the trader clears every bar.
    wordRecording: { count: jest.fn().mockResolvedValue(200) },
    domainConversationRecording: { count: jest.fn().mockResolvedValue(0) },
    wordValidation: { count: jest.fn().mockResolvedValue(0) },
    user: {
      findUniqueOrThrow: jest
        .fn()
        .mockResolvedValue({ phoneVerifiedAt: new Date(), kycStatus: 'APPROVED' }),
      findUnique: jest.fn().mockResolvedValue({
        country: {
          currencyCode: 'NGN',
          usdExchangeRate: decimal(1500),
          exchangeRateUpdatedAt: new Date('2026-09-16T00:00:00Z'),
        },
      }),
    },
    country: {
      findFirst: jest.fn().mockResolvedValue({
        currencyCode: 'NGN',
        usdExchangeRate: decimal(exchangeRate),
      }),
      findMany: jest.fn().mockResolvedValue([
        {
          currencyCode: 'NGN',
          usdExchangeRate: decimal(exchangeRate),
          exchangeRateUpdatedAt: new Date('2026-09-16T00:00:00Z'),
        },
      ]),
    },
    wallet: {
      upsert: jest.fn().mockResolvedValue({ id: 'wallet-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ledgerEntry: { create: jest.fn() },
    $transaction: jest.fn(async (callback: (tx: any) => unknown) => callback(prisma)),
  };
  const platformSettings = {
    isPhoneVerificationRequired: jest.fn().mockResolvedValue(true),
    getMinCompletedTasksForWithdrawal: jest.fn().mockResolvedValue(100),
    getTokenUsdRate: jest.fn().mockResolvedValue(0.1),
  };
  const service = new P2PService(
    prisma,
    {} as never,
    platformSettings as never,
    {} as never,
    { sendP2PRevokedEmail: jest.fn().mockResolvedValue(undefined) } as never,
  );
  jest.spyOn(service as any, 'getOfferForUser').mockResolvedValue({ id: 'offer-1' });
  return { service, prisma };
}

describe('P2PService server-owned offer pricing', () => {
  // The P2P market closed to new trades on 2026-12-14 (P2P_MARKET_CLOSED):
  // posting any offer is refused before pricing or escrow is touched.
  it.each(['SELL', 'BUY'])('refuses a new %s offer now the market has closed', async (type) => {
    const { service, prisma } = setup();

    await expect(
      service.createOffer('user-1', {
        type,
        tokenAmount: 100,
        fiatCurrency: 'NGN',
        paymentMethod: 'BANK_TRANSFER',
        paymentMethodIds: ['account-1'],
      } as never),
    ).rejects.toThrow(GoneException);
    expect(prisma.p2PTokenOffer.create).not.toHaveBeenCalled();
    expect(prisma.wallet.updateMany).not.toHaveBeenCalled();
  });

  it('returns country currency first and includes enabled stablecoin quotes', async () => {
    const { service } = setup();

    await expect(service.getReferenceRate('user-1')).resolves.toMatchObject({
      currencyCode: 'NGN',
      tokenReferencePrice: '150',
      tokenUsdPrice: '0.1',
      availableCurrencies: [
        { currencyCode: 'NGN', tokenReferencePrice: '150' },
        { currencyCode: 'USD', tokenReferencePrice: '0.1' },
        { currencyCode: 'USDT', tokenReferencePrice: '0.1' },
        { currencyCode: 'USDC', tokenReferencePrice: '0.1' },
      ],
    });
  });
});
