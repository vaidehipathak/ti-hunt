/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: '#121316',
        sidebar: '#17191E',
        panel: '#191B20',
        secondary: '#20232A',
        border: '#282C34',
        textPrimary: '#E6E8EC',
        textSecondary: '#9298A3',
        accent: '#5B8DEF',
      },
    },
  },
  plugins: [],
}
