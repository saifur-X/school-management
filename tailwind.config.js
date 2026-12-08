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
          100: '#F7F8FA',
          200: '#F3F4F6',
          300: '#E5E7EB',
        },
        forest: {
          950: '#17153B',
          900: '#1E1B4B',
          800: '#17153B',
          700: '#312E81',
          600: '#4B5563',
          500: '#6B7280',
        },
        hotpink: {
          400: '#818CF8',
          500: '#4F46E5',
          600: '#4338CA',
          100: '#EEF2FF',
        },
      },
      boxShadow: {
        'editorial': '0 10px 30px -12px rgba(30, 27, 75, 0.12)',
        'editorial-lg': '0 20px 44px -16px rgba(30, 27, 75, 0.18)',
        'pink-pop': '0 10px 24px -6px rgba(79, 70, 229, 0.48)',
        'forest-pop': '0 10px 24px -6px rgba(30, 27, 75, 0.35)',
      },
    },
  },
  plugins: [],
};
