import Image from 'next/image';
import { Banknote, Smartphone, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * One logo per payment gateway, coin, chain and mobile-money operator, so a
 * trainer or an admin can tell at a glance which rail a button, account or
 * withdrawal belongs to. Every surface that names a payment brand renders it
 * through here instead of keeping its own copy of the artwork.
 *
 * Artwork: Flutterwave and NOWPayments are their own published site icons
 * (public/brands); the coins and chains are the badges in public/crypto;
 * Stripe, Airtel and Vodafone are Simple Icons marks (CC0) on their brand
 * colours; MTN and Tigo publish no usable icon, so they are wordmark tiles
 * in their brand colours. Bank, mobile money (operator unknown) and a crypto
 * wallet are generic icons, since they are kinds of account, not brands.
 */
export type PaymentBrand =
  | 'nowpayments'
  | 'flutterwave'
  | 'stripe'
  | 'usdt'
  | 'usdc'
  | 'tron'
  | 'ethereum'
  | 'bnb'
  | 'solana'
  | 'polygon'
  | 'mtn'
  | 'airtel'
  | 'vodafone'
  | 'tigo'
  | 'bank'
  | 'mobile-money'
  | 'crypto-wallet';

export const PAYMENT_BRAND_LABELS: Record<PaymentBrand, string> = {
  nowpayments: 'NOWPayments',
  flutterwave: 'Flutterwave',
  stripe: 'Stripe',
  usdt: 'Tether (USDT)',
  usdc: 'USD Coin (USDC)',
  tron: 'Tron (TRC20)',
  ethereum: 'Ethereum (ERC20)',
  bnb: 'BNB Chain (BEP20)',
  solana: 'Solana',
  polygon: 'Polygon',
  mtn: 'MTN MoMo',
  airtel: 'Airtel Money',
  vodafone: 'Vodafone Cash',
  tigo: 'Tigo Pesa',
  bank: 'Bank account',
  'mobile-money': 'Mobile money',
  'crypto-wallet': 'Crypto wallet',
};

const IMAGE_SRC: Partial<Record<PaymentBrand, string>> = {
  nowpayments: '/brands/nowpayments.png',
  flutterwave: '/brands/flutterwave.png',
  usdt: '/crypto/usdt.png',
  usdc: '/crypto/usdc.png',
  tron: '/crypto/tron.png',
  ethereum: '/crypto/ethereum.png',
  bnb: '/crypto/binance.png',
  solana: '/crypto/solana.png',
  polygon: '/crypto/polygon.png',
};

// The coin and chain badges are circles already; everything else is a tile.
const ROUND = new Set<PaymentBrand>([
  'usdt',
  'usdc',
  'tron',
  'ethereum',
  'bnb',
  'solana',
  'polygon',
]);

/** Payment-provider tag as the API stores it (WithdrawalRequest/Deposit.provider). */
export function brandForProvider(provider: string | null | undefined): PaymentBrand | null {
  const p = provider?.toLowerCase() ?? '';
  if (p.startsWith('nowpayments')) return 'nowpayments';
  if (p.startsWith('flutterwave')) return 'flutterwave';
  if (p.startsWith('stripe')) return 'stripe';
  return null;
}

export function brandForAsset(asset: string | null | undefined): PaymentBrand | null {
  const a = asset?.toUpperCase();
  if (a === 'USDT') return 'usdt';
  if (a === 'USDC') return 'usdc';
  return null;
}

export function brandForNetwork(network: string | null | undefined): PaymentBrand | null {
  switch (network?.toUpperCase()) {
    case 'TRC20':
    case 'TRON':
      return 'tron';
    case 'ERC20':
    case 'ETH':
      return 'ethereum';
    case 'BEP20':
    case 'BSC':
      return 'bnb';
    case 'SOL':
    case 'SOLANA':
      return 'solana';
    case 'POLYGON':
    case 'MATIC':
      return 'polygon';
    default:
      return null;
  }
}

/** A mobile-money operator name; unknown operators fall back to the generic phone. */
export function brandForMobileNetwork(network: string | null | undefined): PaymentBrand {
  const n = network?.toUpperCase() ?? '';
  if (n.includes('MTN')) return 'mtn';
  if (n.includes('AIRTEL')) return 'airtel';
  if (n.includes('VODAFONE')) return 'vodafone';
  if (n.includes('TIGO')) return 'tigo';
  return 'mobile-money';
}

/** WithdrawalRequest.payoutMethod (null means the original typed-address crypto flow). */
export function brandForPayoutMethod(method: string | null | undefined): PaymentBrand {
  switch (method) {
    case 'BANK':
      return 'bank';
    case 'MOBILE_MONEY':
      return 'mobile-money';
    case 'STRIPE':
      return 'stripe';
    default:
      return 'crypto-wallet';
  }
}

export function brandForPayoutAccount(account: {
  type: string;
  mobileMoneyNetwork?: string | null;
  stablecoinAsset?: string | null;
}): PaymentBrand {
  if (account.type === 'STRIPE_CONNECT') return 'stripe';
  if (account.type === 'STABLECOIN_WALLET')
    return brandForAsset(account.stablecoinAsset) ?? 'crypto-wallet';
  if (account.type === 'MOBILE_MONEY') return brandForMobileNetwork(account.mobileMoneyNetwork);
  return 'bank';
}

const STRIPE_PATH =
  'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z';
const AIRTEL_PATH =
  'M7.137 23.862c.79 0 1.708-.19 2.751-.554 1.55-.538 2.784-1.281 3.986-2.009l.316-.205a29.733 29.733 0 0 0 3.764-2.72 16.574 16.574 0 0 0 5.457-7.529c.395-1.138.949-3.384.268-5.487a7.117 7.117 0 0 0-2.862-3.749c-.158-.126-1.898-1.47-5.203-1.47-3.005 0-6.31 1.107-9.806 3.32l-.11.08-.317.205a20.133 20.133 0 0 0-2.309 1.693C1.585 6.813-.091 9.106.004 11.067c.031.79.427 1.534 1.075 2.008a3.472 3.472 0 0 0 2.214.68c1.803 0 3.765-.948 5.109-1.74l.253-.157.696-.443.237-.158c1.898-1.234 3.875-2.515 6.105-3.258a5.255 5.255 0 0 1 1.55-.285 3.163 3.163 0 0 1 .664.08 2.112 2.112 0 0 1 1.47 1.106c.523 1.012.396 2.61-.316 4.08a17.871 17.871 0 0 1-4.887 5.836 19.488 19.488 0 0 1-3.194 2.215l-.095.031a9.634 9.634 0 0 1-1.471.696l-.08.032-.41.158c-2.23.57-.87-1.329-.87-1.329.474-.537.98-1.028 1.518-1.502.316-.269.633-.554.933-.854l.064-.063c.395-.38.933-.902.901-1.645-.047-.98-1.075-1.582-2.056-1.613h-.063c-.95 0-1.819.522-2.404.98a7.27 7.27 0 0 0-1.598 1.74c-.6.901-1.85 3.226-.632 5.077.49.743 1.313 1.123 2.42 1.123z';
const VODAFONE_PATH =
  'M12 0A12 12 0 0 0 0 12A12 12 0 0 0 12 24A12 12 0 0 0 24 12A12 12 0 0 0 12 0M16.25 1.12C16.57 1.12 16.9 1.15 17.11 1.22C14.94 1.67 13.21 3.69 13.22 6C13.22 6.05 13.22 6.11 13.23 6.17C16.87 7.06 18.5 9.25 18.5 12.28C18.54 15.31 16.14 18.64 12.09 18.65C8.82 18.66 5.41 15.86 5.39 11.37C5.38 8.4 7 5.54 9.04 3.85C11.04 2.19 13.77 1.13 16.25 1.12Z';

function MarkTile({ bg, path, fg = '#fff' }: { bg: string; path: string; fg?: string }) {
  return (
    <svg aria-hidden="true" className="size-full" viewBox="0 0 32 32">
      <rect fill={bg} height="32" rx="7" width="32" />
      <g transform="translate(6 6) scale(0.8333)">
        <path d={path} fill={fg} />
      </g>
    </svg>
  );
}

function WordTile({ bg, fg, text }: { bg: string; fg: string; text: string }) {
  return (
    <svg aria-hidden="true" className="size-full" viewBox="0 0 32 32">
      <rect fill={bg} height="32" rx="7" width="32" />
      <text
        dominantBaseline="central"
        fill={fg}
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize={text.length > 3 ? 10 : 11}
        fontWeight="900"
        textAnchor="middle"
        x="16"
        y="16.5"
      >
        {text}
      </text>
    </svg>
  );
}

function GenericTile({ children }: { children: ReactNode }) {
  return (
    <span className="grid size-full place-items-center rounded-[22%] bg-accent-soft text-accent-dark">
      {children}
    </span>
  );
}

function artwork(brand: PaymentBrand, size: number): ReactNode {
  const src = IMAGE_SRC[brand];
  if (src) {
    return (
      <Image
        alt=""
        className={`size-full object-contain ${ROUND.has(brand) ? 'rounded-full' : 'rounded-[22%]'}`}
        height={size}
        src={src}
        width={size}
      />
    );
  }
  const glyph = Math.max(10, Math.round(size * 0.6));
  switch (brand) {
    case 'stripe':
      return <MarkTile bg="#635BFF" path={STRIPE_PATH} />;
    case 'airtel':
      return <MarkTile bg="#E40000" path={AIRTEL_PATH} />;
    case 'vodafone':
      return <MarkTile bg="#fff" fg="#E60000" path={VODAFONE_PATH} />;
    case 'mtn':
      return <WordTile bg="#FFCB05" fg="#000" text="MTN" />;
    case 'tigo':
      return <WordTile bg="#00377B" fg="#fff" text="tigo" />;
    case 'bank':
      return (
        <GenericTile>
          <Banknote aria-hidden="true" style={{ width: glyph, height: glyph }} />
        </GenericTile>
      );
    case 'mobile-money':
      return (
        <GenericTile>
          <Smartphone aria-hidden="true" style={{ width: glyph, height: glyph }} />
        </GenericTile>
      );
    default:
      return (
        <GenericTile>
          <Wallet aria-hidden="true" style={{ width: glyph, height: glyph }} />
        </GenericTile>
      );
  }
}

/**
 * A payment brand's logo at one fixed pixel size. Carries the brand name as
 * its accessible label and hover title unless `decorative` (the brand name is
 * already printed beside it).
 */
export function PaymentBrandIcon({
  brand,
  size = 20,
  decorative = false,
  className = '',
}: {
  brand: PaymentBrand;
  size?: number;
  decorative?: boolean;
  className?: string;
}) {
  const label = PAYMENT_BRAND_LABELS[brand];
  return (
    <span
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : label}
      className={`inline-block shrink-0 align-middle ${className}`}
      role={decorative ? undefined : 'img'}
      style={{ width: size, height: size }}
      title={decorative ? undefined : label}
    >
      {artwork(brand, size)}
    </span>
  );
}

/**
 * A stablecoin with its chain as a small badge on the corner, e.g. USDT on
 * BEP20. Either half may be missing; whatever is known is shown.
 */
export function CryptoPairIcon({
  asset,
  network,
  size = 24,
  className = '',
}: {
  asset: string | null | undefined;
  network: string | null | undefined;
  size?: number;
  className?: string;
}) {
  const coin = brandForAsset(asset);
  const chain = brandForNetwork(network);
  if (!coin && !chain)
    return <PaymentBrandIcon brand="crypto-wallet" size={size} className={className} />;
  if (!coin || !chain)
    return <PaymentBrandIcon brand={(coin ?? chain)!} size={size} className={className} />;
  const badge = Math.max(10, Math.round(size * 0.5));
  return (
    <span
      aria-label={`${PAYMENT_BRAND_LABELS[coin]} on ${PAYMENT_BRAND_LABELS[chain]}`}
      className={`relative inline-block shrink-0 align-middle ${className}`}
      role="img"
      style={{ width: size, height: size }}
      title={`${PAYMENT_BRAND_LABELS[coin]} on ${PAYMENT_BRAND_LABELS[chain]}`}
    >
      {artwork(coin, size)}
      <span
        className="absolute -bottom-0.5 -right-1 rounded-full bg-white p-px shadow-sm"
        style={{ width: badge + 2, height: badge + 2 }}
      >
        {artwork(chain, badge)}
      </span>
    </span>
  );
}
