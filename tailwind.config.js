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
          100: '#F6F6F3',
          200: '#E6F3F0',
          300: '#E3E3DA',
        },
        forest: {
          950: '#1E302B',
          900: '#162420',
          800: '#1E302B',
          700: '#1F3831',
          600: '#57564F',
          500: '#8A887E',
        },
        hotpink: {
          400: '#2DD4BF',
          500: '#0F6B5D',
          600: '#0B4F45',
          100: '#E6F3F0',
        },
      },
      boxShadow: {
        'editorial': '0 10px 30px -12px rgba(22, 36, 32, 0.12)',
        'editorial-lg': '0 20px 44px -16px rgba(22, 36, 32, 0.18)',
        'pink-pop': '0 10px 24px -6px rgba(15, 107, 93, 0.48)',
        'forest-pop': '0 10px 24px -6px rgba(22, 36, 32, 0.35)',
      },
    },
  },
  plugins: [],
};
