/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-jakarta)', 'var(--font-bengali)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-fraunces)', 'Georgia', 'serif'],
      },
      colors: {
        cream: {
          50: '#FFFFFF',
          100: '#F4F7FB',
          200: '#EDF2F7',
          300: '#CBD5E1',
        },
        forest: {
          950: '#1E293B',
          900: '#0F172A',
          800: '#1E293B',
          700: '#2D604B',
          600: '#475569',
          500: '#64748B',
        },
        hotpink: {
          400: '#60A5FA',
          500: '#2563EB',
          600: '#1D4ED8',
          100: '#EFF6FF',
        },
      },
      boxShadow: {
        'editorial': '0 10px 30px -12px rgba(15, 23, 42, 0.12)',
        'editorial-lg': '0 20px 44px -16px rgba(15, 23, 42, 0.18)',
        'pink-pop': '0 10px 24px -6px rgba(37, 99, 235, 0.48)',
        'forest-pop': '0 10px 24px -6px rgba(15, 23, 42, 0.35)',
      },
    },
  },
  plugins: [],
};
