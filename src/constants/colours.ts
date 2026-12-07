/**
 * Colour constants for Wine Words application.
 * 
 * Design tokens based on the visual identity audit:
 * - Primary: Wine parchment off-white (#fffaf4)
 * - Accent: Deep wine red (#681a2a, #3e1520)
 * - Secondary: Warm browns and muted tones
 * - Status colours: Consistent across the app
 * 
 * Usage: import { COLORS } from '@/constants/colours';
 * 
 * Note: Bootstrap --bs-* variables are loaded via CDN in native builds.
 * These tokens are for the React web app only.
 */

export const COLORS = {
  // Primary background (wine parchment)
  background: '#fffaf4',
  backgroundLight: '#fcfcfd',

  // Primary text
  primary: '#241b19',
  primaryLight: '#6b5a4d',
  primaryMuted: '#877971',

  // Accent / action colours
  accent: '#681a2a',      // Dark wine red - headings
  accentSecondary: '#3e1520', // Deep red - section titles
  accentTertiary: '#27615e', // Teal - links/buttons

  // Secondary colours
  secondary: '#6c757d',
  secondaryLight: '#e9ecef',

  // Warm/neutral palette (from audit analysis)
  warmWhite: '#fafafa',
  warmYellow: '#f5f5f5',
  warmOrange: '#f8f9fa',
  warmGold: '#ffaf40',

  // Status colours (consistent across app)
  success: '#175c36',
  successLight: '#dff3e6',
  warning: '#704b0a',
  warningLight: '#fff1ce',
  error: '#8a2238',
  errorLight: '#fff0f0',

  // Muted/placeholder colours
  muted: '#5d554d',
  mutedDark: '#4f4440',

  // Border colours
  border: '#e4d9cd',
  borderLight: '#d8c8c0',
  divider: '#e9ddd1',

  // RGB values for rgba functions
  primaryRgb: '36, 27, 25',
  onPrimaryRgb: '255, 255, 255',

  // Gradients used in components
  gradientGold: 'radial-gradient(circle at 30% 30%, #fff8e1 0%, #d4af37 55%, #9a7d1a 100%)',
  gradientSilver: 'radial-gradient(circle at 30% 30%, #ffffff 0%, #c0c0c0 50%, #8a8a8a 100%)',
  gradientBronze: 'radial-gradient(circle at 30% 30%, #ffe8d0 0%, #cd7f32 55%, #8b5a2b 100%)',

  // Card styling
  cardBackground: '#fffaf4',
  cardBorder: '#e4d9cd',

  // Semantic colours used in badges/labels
  badgePublished: '#27615e',
  badgeDraft: '#704b0a',
  badgeBronze: '#8b5a2b',
  badgeGold: '#d4af37',
  badgeSilver: '#c0c0c0',
  badgeNone: '#fcebe7',

  // Analytics KPI colours
  kpiGood: '#175c36',
  kpiWarning: '#7a4a0a',
  kpiDanger: '#8a2238',
  kpiPrimary: '#241b19',
} as const

export type ColorKey = keyof typeof COLORS

// Helper for rgba variants
export const rgba = {
  lightOverlay: (opacity = 0.1) => `rgba(36, 27, 25, ${opacity})`,
  cardShadow: '0 2px 10px rgba(36, 27, 25, 0.06)',
  buttonShadow: '0 -2px 10px rgba(36, 27, 25, 0.06)',
  reducedMotion: '0 -2px 10px rgba(36, 27, 25, 0.06)',
}