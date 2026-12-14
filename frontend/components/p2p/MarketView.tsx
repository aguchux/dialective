'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { cardClass } from '@/components/dashboard/shared';

/**
 * The P2P DL market closed to new trades on 2026-12-14: nobody can buy DL,
 * from Dialect Library or from another user. The api refuses new offers and
 * accepting offers (410, P2PService.requireMarketEnabled). Trades already
 * open still finish (mark paid, release, dispute) on My trades & posts, and
 * a poster can still delete an open post to get its held DL back.
 */
export function MarketView() {
  const pathname = usePathname();
  const activityHref = pathname?.startsWith('/distributor')
    ? '/distributor/market-activity'
    : '/dashboard/market-activity';

  return (
    <div>
      <h1 className="mb-6 text-2xl font-black tracking-normal md:text-3xl">DL market</h1>
      <div className={`${cardClass} grid gap-3 p-5`}>
        <p className="font-black">The DL market has closed.</p>
        <p className="text-sm text-muted">
          DL can no longer be bought or sold between members. You earn DL through accepted training
          work and withdraw it to your payout account. If you have a trade or post still open,
          finish or delete it from My trades &amp; posts; any DL held for a post is returned to your
          wallet.
        </p>
        <Link
          className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-line bg-surface px-4 font-extrabold hover:bg-surface-muted"
          href={activityHref}
        >
          My trades &amp; posts <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
