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
          50: '#FFFDF8',
          100: '#F6EFE2',
          200: '#EFE6D5',
          300: '#E3D5BD',
        },
        forest: {
          950: '#0E241B',
          900: '#16382B',
          800: '#1F4A39',
          700: '#2D604B',
          600: '#486357',
          500: '#647F73',
        },
        hotpink: {
          400: '#FF63B6',
          500: '#FF3EA5',
          600: '#E6268D',
          100: '#FFE4F2',
        },
      },
      boxShadow: {
        'editorial': '0 10px 30px -12px rgba(22, 56, 43, 0.12)',
        'editorial-lg': '0 20px 44px -16px rgba(22, 56, 43, 0.18)',
        'pink-pop': '0 10px 24px -6px rgba(255, 62, 165, 0.48)',
        'forest-pop': '0 10px 24px -6px rgba(22, 56, 43, 0.35)',
      },
    },
  },
  plugins: [],
};
