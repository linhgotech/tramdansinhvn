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
          'Plus Jakarta Sans',
          'Inter',
          'Be Vietnam Pro',
          'SF Pro Display',
          'Segoe UI Variable',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      colors: {
        'bento-canvas': '#F2F4F8',
        'bento-surface': '#FFFFFF',
        'bento-border': '#E6E8EC',
        'fintech-cobalt': '#4F7CF6',
        'fintech-cobalt-deep': '#3B67EB',
        'fintech-ink': '#0F172A',
        'fintech-emerald': '#059669',
        'fintech-amber': '#D97706',
        'fintech-coral': '#E11D48',
      },
      boxShadow: {
        'bento-shell':
          '0 24px 60px -20px rgba(15, 23, 42, 0.12), 0 4px 16px -4px rgba(15, 23, 42, 0.04), inset 0 1px 1px rgba(255, 255, 255, 0.96)',
        'bento-card':
          '0 10px 28px -14px rgba(15, 23, 42, 0.09), 0 2px 8px -2px rgba(15, 23, 42, 0.04)',
        'bento-cobalt':
          '0 10px 24px -6px rgba(79, 124, 246, 0.48), inset 0 1px 1px rgba(255, 255, 255, 0.42)',
        'bento-emerald':
          '0 10px 24px -6px rgba(5, 150, 105, 0.4), inset 0 1px 1px rgba(255, 255, 255, 0.35)',
        'bento-virtual':
          '0 18px 36px -14px rgba(79, 124, 246, 0.22), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.95)',
      },
      keyframes: {
        'shimmer-slide': {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(220%)' },
        },
        'radar-pulse': {
          '0%': { transform: 'scale(0.95)', opacity: '0.72' },
          '75%': { transform: 'scale(1.22)', opacity: '0' },
          '100%': { transform: 'scale(1.22)', opacity: '0' },
        },
      },
      animation: {
        'shimmer-slide': 'shimmer-slide 1.7s ease-in-out infinite',
        'radar-pulse': 'radar-pulse 1.9s cubic-bezier(0.24, 0, 0.38, 1) infinite',
      },
    },
  },
  plugins: [],
};

export default config;
