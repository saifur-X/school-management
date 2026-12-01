/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-jakarta)', 'var(--font-bengali)', 'system-ui', 'sans-serif'],
      },
      colors: {
        obsidian: '#060913',
        surface: '#0d1324',
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.38)',
        'glow-indigo': '0 0 24px -4px rgba(99, 102, 241, 0.45)',
        'glow-emerald': '0 0 24px -4px rgba(16, 185, 129, 0.4)',
        'glow-amber': '0 0 24px -4px rgba(245, 158, 11, 0.4)',
        'glow-rose': '0 0 24px -4px rgba(244, 63, 94, 0.4)',
      },
    },
  },
  plugins: [],
};
