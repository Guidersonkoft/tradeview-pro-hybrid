/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'tv-bg': '#131722',
        'tv-panel': '#1e222d',
        'tv-hover': '#2a2e39',
        'tv-border': '#2a2e39',
        'tv-text': '#d1d4dc',
        'tv-muted': '#787b86',
        'tv-bull': '#089981',
        'tv-bear': '#f23645',
        'tv-blue': '#2962ff',
        'tv-amber': '#f59e0b',
        'tv-purple': '#a855f7',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Trebuchet MS"',
          'Roboto',
          'Ubuntu',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          '"Liberation Mono"',
          '"Courier New"',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
