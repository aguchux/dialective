import { useColorScheme } from 'react-native';

// Same tokens as frontend/app/globals.css (:root and the dark variant).
const light = {
  bg: '#f7f5fa',
  surface: '#ffffff',
  surfaceMuted: '#f0eaf7',
  ink: '#1f1929',
  muted: '#675d75',
  line: '#ded4ea',
  accent: '#6a18a8',
  accentDark: '#4f1080',
  accentSoft: '#e8dcf5',
  onAccent: '#ffffff',
  danger: '#dc2626',
  warning: '#f59e0b',
  success: '#10b981',
};

const dark: typeof light = {
  bg: '#15111c',
  surface: '#1f1929',
  surfaceMuted: '#291f36',
  ink: '#f3edf9',
  muted: '#ab9ebd',
  line: '#392c49',
  accent: '#a866e0',
  accentDark: '#8a4bc4',
  accentSoft: '#33244a',
  onAccent: '#ffffff',
  danger: '#f87171',
  warning: '#fbbf24',
  success: '#34d399',
};

export type Palette = typeof light;

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
