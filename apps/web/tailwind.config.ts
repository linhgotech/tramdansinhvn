import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'station-verified': '#0F766E',
        'station-verified-bg': '#CCFBF1',
        'station-community': '#D97706',
        'voice-pulse': '#DC2626',
        'surface-night': '#0B1120',
      },
    },
  },
  plugins: [],
};

export default config;
