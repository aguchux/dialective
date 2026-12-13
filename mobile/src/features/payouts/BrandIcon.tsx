import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, type ImageSourcePropType, View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { PayoutAccount } from '@/lib/types';
import { useTheme } from '@/theme';
import {
  BRAND_LABELS,
  brandForAccount,
  brandForAsset,
  brandForNetwork,
  type PaymentBrand,
} from './brands';

// Coins and chains are the web app's badges (frontend/public/crypto) and
// Flutterwave is its own site icon, downscaled to 96px for the bundle.
// Stripe, Airtel and Vodafone are Simple Icons marks (CC0) on their brand
// colours; MTN and Tigo publish no usable icon, so they are wordmark tiles.
const IMAGES: Partial<Record<PaymentBrand, ImageSourcePropType>> = {
  flutterwave: require('../../../assets/brands/flutterwave.png'),
  usdt: require('../../../assets/brands/usdt.png'),
  usdc: require('../../../assets/brands/usdc.png'),
  tron: require('../../../assets/brands/tron.png'),
  ethereum: require('../../../assets/brands/ethereum.png'),
  bnb: require('../../../assets/brands/binance.png'),
  solana: require('../../../assets/brands/solana.png'),
  polygon: require('../../../assets/brands/polygon.png'),
};

const ROUND = new Set<PaymentBrand>([
  'usdt',
  'usdc',
  'tron',
  'ethereum',
  'bnb',
  'solana',
  'polygon',
]);

const STRIPE_PATH =
  'M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z';
const AIRTEL_PATH =
  'M7.137 23.862c.79 0 1.708-.19 2.751-.554 1.55-.538 2.784-1.281 3.986-2.009l.316-.205a29.733 29.733 0 0 0 3.764-2.72 16.574 16.574 0 0 0 5.457-7.529c.395-1.138.949-3.384.268-5.487a7.117 7.117 0 0 0-2.862-3.749c-.158-.126-1.898-1.47-5.203-1.47-3.005 0-6.31 1.107-9.806 3.32l-.11.08-.317.205a20.133 20.133 0 0 0-2.309 1.693C1.585 6.813-.091 9.106.004 11.067c.031.79.427 1.534 1.075 2.008a3.472 3.472 0 0 0 2.214.68c1.803 0 3.765-.948 5.109-1.74l.253-.157.696-.443.237-.158c1.898-1.234 3.875-2.515 6.105-3.258a5.255 5.255 0 0 1 1.55-.285 3.163 3.163 0 0 1 .664.08 2.112 2.112 0 0 1 1.47 1.106c.523 1.012.396 2.61-.316 4.08a17.871 17.871 0 0 1-4.887 5.836 19.488 19.488 0 0 1-3.194 2.215l-.095.031a9.634 9.634 0 0 1-1.471.696l-.08.032-.41.158c-2.23.57-.87-1.329-.87-1.329.474-.537.98-1.028 1.518-1.502.316-.269.633-.554.933-.854l.064-.063c.395-.38.933-.902.901-1.645-.047-.98-1.075-1.582-2.056-1.613h-.063c-.95 0-1.819.522-2.404.98a7.27 7.27 0 0 0-1.598 1.74c-.6.901-1.85 3.226-.632 5.077.49.743 1.313 1.123 2.42 1.123z';
const VODAFONE_PATH =
  'M12 0A12 12 0 0 0 0 12A12 12 0 0 0 12 24A12 12 0 0 0 24 12A12 12 0 0 0 12 0M16.25 1.12C16.57 1.12 16.9 1.15 17.11 1.22C14.94 1.67 13.21 3.69 13.22 6C13.22 6.05 13.22 6.11 13.23 6.17C16.87 7.06 18.5 9.25 18.5 12.28C18.54 15.31 16.14 18.64 12.09 18.65C8.82 18.66 5.41 15.86 5.39 11.37C5.38 8.4 7 5.54 9.04 3.85C11.04 2.19 13.77 1.13 16.25 1.12Z';

function Mark({
  size,
  bg,
  fg = '#fff',
  path,
}: {
  size: number;
  bg: string;
  fg?: string;
  path: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect width={32} height={32} rx={7} fill={bg} />
      <G transform="translate(6 6) scale(0.8333)">
        <Path d={path} fill={fg} />
      </G>
    </Svg>
  );
}

function Word({ size, bg, fg, text }: { size: number; bg: string; fg: string; text: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect width={32} height={32} rx={7} fill={bg} />
      <SvgText
        x={16}
        y={20}
        fill={fg}
        fontSize={text.length > 3 ? 10 : 11}
        fontWeight="900"
        textAnchor="middle"
      >
        {text}
      </SvgText>
    </Svg>
  );
}

function Artwork({ brand, size }: { brand: PaymentBrand; size: number }) {
  const t = useTheme();
  const image = IMAGES[brand];
  if (image) {
    return (
      <Image
        source={image}
        style={{
          width: size,
          height: size,
          borderRadius: ROUND.has(brand) ? size / 2 : size * 0.22,
        }}
      />
    );
  }
  switch (brand) {
    case 'stripe':
      return <Mark size={size} bg="#635BFF" path={STRIPE_PATH} />;
    case 'airtel':
      return <Mark size={size} bg="#E40000" path={AIRTEL_PATH} />;
    case 'vodafone':
      return <Mark size={size} bg="#FFFFFF" fg="#E60000" path={VODAFONE_PATH} />;
    case 'mtn':
      return <Word size={size} bg="#FFCB05" fg="#000000" text="MTN" />;
    case 'tigo':
      return <Word size={size} bg="#00377B" fg="#FFFFFF" text="tigo" />;
    default:
      return (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size * 0.22,
            backgroundColor: t.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons
            name={
              brand === 'bank' ? 'business' : brand === 'mobile-money' ? 'phone-portrait' : 'wallet'
            }
            size={Math.round(size * 0.58)}
            color={t.accent}
          />
        </View>
      );
  }
}

/** A payment brand's logo at a fixed size, labelled with the brand for screen readers. */
export function BrandIcon({ brand, size = 28 }: { brand: PaymentBrand; size?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={BRAND_LABELS[brand]}>
      <Artwork brand={brand} size={size} />
    </View>
  );
}

/** A stablecoin with its chain as a small corner badge, e.g. USDT on BEP20. */
export function CryptoPairIcon({
  asset,
  network,
  size = 28,
}: {
  asset: string | null | undefined;
  network: string | null | undefined;
  size?: number;
}) {
  const coin = brandForAsset(asset);
  const chain = brandForNetwork(network);
  if (!coin || !chain) return <BrandIcon brand={coin ?? chain ?? 'crypto-wallet'} size={size} />;
  const badge = Math.max(12, Math.round(size * 0.5));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${BRAND_LABELS[coin]} on ${BRAND_LABELS[chain]}`}
      style={{ width: size, height: size }}
    >
      <Artwork brand={coin} size={size} />
      <View
        style={{
          position: 'absolute',
          right: -3,
          bottom: -2,
          padding: 1,
          borderRadius: badge,
          backgroundColor: '#FFFFFF',
        }}
      >
        <Artwork brand={chain} size={badge} />
      </View>
    </View>
  );
}

/** The right logo for a saved payout account. */
export function AccountBrandIcon({
  account,
  size = 28,
}: {
  account: Pick<
    PayoutAccount,
    'type' | 'mobileMoneyNetwork' | 'stablecoinAsset' | 'stablecoinNetwork'
  >;
  size?: number;
}) {
  if (account.type === 'STABLECOIN_WALLET') {
    return (
      <CryptoPairIcon
        asset={account.stablecoinAsset}
        network={account.stablecoinNetwork}
        size={size}
      />
    );
  }
  return <BrandIcon brand={brandForAccount(account)} size={size} />;
}
