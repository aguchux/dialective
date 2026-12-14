'use client';

import { DistributorShell } from '@/components/distributor/DistributorShell';
import { MarketView } from '@/components/p2p/MarketView';

export default function DistributorMarketPage() {
  return (
    <DistributorShell>
      <div className="grid gap-6">
        <MarketView />
      </div>
    </DistributorShell>
  );
}
