import { LedgerEntryType } from '@dialectiva/db';
import { ledgerListWhere, ledgerTypesMatching } from './ledger-search.util';

describe('ledger search', () => {
  it('matches type names as words, case-insensitively', () => {
    expect(ledgerTypesMatching('Referral')).toEqual(
      expect.arrayContaining([
        LedgerEntryType.REFERRAL_COMMISSION,
        LedgerEntryType.REFERRAL_FUNDING_BONUS,
        LedgerEntryType.REFERRAL_PAYOUT_BONUS,
      ]),
    );
    expect(ledgerTypesMatching('training payout')).toEqual([LedgerEntryType.TRAINING_PAYOUT]);
    expect(ledgerTypesMatching('   ')).toEqual([]);
  });

  it('builds no filter when nothing is asked', () => {
    expect(ledgerListWhere(null, undefined, undefined)).toEqual({});
  });

  it('intersects requested types with the endpoint allow-list', () => {
    const where = ledgerListWhere(
      [LedgerEntryType.TRAINING_PAYOUT, LedgerEntryType.REFERRAL_COMMISSION],
      [LedgerEntryType.REFERRAL_COMMISSION, LedgerEntryType.DEPOSIT],
      undefined,
    );
    expect(where).toEqual({ type: { in: [LedgerEntryType.REFERRAL_COMMISSION] } });
  });

  it('searches the reference and matching type names', () => {
    expect(ledgerListWhere(null, undefined, ' deposit ')).toEqual({
      OR: [
        { reference: { contains: 'deposit', mode: 'insensitive' } },
        { type: { in: [LedgerEntryType.DEPOSIT] } },
      ],
    });
    expect(ledgerListWhere(null, undefined, 'abc-123')).toEqual({
      OR: [{ reference: { contains: 'abc-123', mode: 'insensitive' } }],
    });
  });
});
