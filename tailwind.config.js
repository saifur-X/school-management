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
          100: '#FAF8FF',
          200: '#F3E8FF',
          300: '#E9D5FF',
        },
        forest: {
          950: '#3B0764',
          900: '#4C1D95',
          800: '#3B0764',
          700: '#5B21B6',
          600: '#5B4B75',
          500: '#7E6E99',
        },
        hotpink: {
          400: '#A855F7',
          500: '#7C3AED',
          600: '#6D28D9',
          100: '#F3E8FF',
        },
      },
      boxShadow: {
        'editorial': '0 10px 30px -12px rgba(76, 29, 149, 0.12)',
        'editorial-lg': '0 20px 44px -16px rgba(76, 29, 149, 0.18)',
        'pink-pop': '0 10px 24px -6px rgba(124, 58, 237, 0.48)',
        'forest-pop': '0 10px 24px -6px rgba(76, 29, 149, 0.35)',
      },
    },
  },
  plugins: [],
};
