import { LedgerEntryType, type Prisma } from '@dialectiva/db';

const ALL_TYPES = Object.values(LedgerEntryType);

/**
 * Ledger types whose name matches a search term, read as words:
 * "referral" matches REFERRAL_COMMISSION and the two REFERRAL_*_BONUS types,
 * "training payout" matches TRAINING_PAYOUT. Lets a trainer search by what
 * an entry is, since LedgerEntry has no description column.
 */
export function ledgerTypesMatching(q: string): LedgerEntryType[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return ALL_TYPES.filter((type) => {
    const name = type.toLowerCase().replace(/_/g, ' ');
    return words.every((w) => name.includes(w));
  });
}

/**
 * The extra WHERE for a wallet list: `types` narrows to the requested ledger
 * types (intersected with `allowed`, the endpoint's own type set, when it
 * has one), and `q` matches the reference or the type name.
 */
export function ledgerListWhere(
  allowed: readonly LedgerEntryType[] | null,
  types: readonly LedgerEntryType[] | undefined,
  q: string | undefined,
): Prisma.LedgerEntryWhereInput {
  let typeSet: LedgerEntryType[] | null = allowed ? [...allowed] : null;
  if (types?.length) {
    typeSet = typeSet ? typeSet.filter((t) => types.includes(t)) : [...types];
  }
  const term = q?.trim();
  return {
    ...(typeSet ? { type: { in: typeSet } } : {}),
    ...(term
      ? {
          OR: [
            { reference: { contains: term, mode: 'insensitive' as const } },
            ...(ledgerTypesMatching(term).length
              ? [{ type: { in: ledgerTypesMatching(term) } }]
              : []),
          ],
        }
      : {}),
  };
}
