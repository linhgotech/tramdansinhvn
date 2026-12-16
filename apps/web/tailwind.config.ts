import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Agent 5 High-Contrast Glare-Proof Emergency Palette (WCAG 2.1 AA/AAA)
        'radar-safe': '#0F766E',
        'radar-safe-bg': '#CCFBF1',
        'flood-1': '#CA8A04',
        'flood-2': '#EA580C',
        'flood-3': '#DC2626',
        'utility-power': '#7C3AED',
        'utility-water': '#0284C7',
        'surface-night': '#0B1120',
      },
    },
  },
  plugins: [],
};

export default config;
