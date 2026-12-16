import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Be Vietnam Pro',
          'Plus Jakarta Sans',
          'SF Pro Display',
          'Segoe UI Variable',
          'Segoe UI',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
      },
      colors: {
        'station-verified': '#0D9488',
        'station-verified-bg': '#CCFBF1',
        'station-community': '#D97706',
        'voice-pulse': '#EC4899',
        'surface-night': '#0F172A',
        'luminous-violet': '#7C3AED',
        'luminous-violet-bright': '#9333EA',
        'luminous-aqua': '#14B8A6',
        'luminous-cyan': '#2DD4BF',
        'luminous-rose': '#F472B6',
      },
      boxShadow: {
        'glass-panel':
          '0 22px 48px -16px rgba(91, 66, 158, 0.16), 0 6px 18px -6px rgba(15, 23, 42, 0.06), inset 0 1px 1.5px rgba(255, 255, 255, 0.95)',
        'glass-card':
          '0 14px 32px -14px rgba(91, 66, 158, 0.14), 0 3px 10px -3px rgba(15, 23, 42, 0.05), inset 0 1px 1px rgba(255, 255, 255, 0.92)',
        'glow-violet':
          '0 12px 26px -6px rgba(124, 58, 237, 0.48), inset 0 1px 1px rgba(255, 255, 255, 0.45)',
        'glow-aqua':
          '0 12px 26px -6px rgba(13, 148, 136, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.45)',
        'glow-rose':
          '0 12px 26px -6px rgba(236, 72, 153, 0.46), inset 0 1px 1px rgba(255, 255, 255, 0.45)',
        'glow-amber':
          '0 10px 22px -6px rgba(217, 119, 6, 0.36), inset 0 1px 1px rgba(255, 255, 255, 0.45)',
      },
      keyframes: {
        'shimmer-slide': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(220%)' },
        },
        'soft-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-3px)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.95)', opacity: '0.75' },
          '70%': { transform: 'scale(1.16)', opacity: '0' },
          '100%': { transform: 'scale(1.16)', opacity: '0' },
        },
      },
      animation: {
        'shimmer-slide': 'shimmer-slide 1.8s ease-in-out infinite',
        'soft-float': 'soft-float 3.2s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(0.24, 0, 0.38, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
