/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // A2A Protocol Demo Colors
        space: {
          900: '#030712',
          800: '#0d1117',
          700: '#161b22',
        },
        gold: {
          500: '#c9a84c',
          400: '#d4b85f',
        },
        // Agent colors
        agent: {
          atlas: '#c9a84c',
          skyler: '#38bdf8',
          haven: '#34d399',
          luma: '#a78bfa',
          vera: '#fb923c',
          finn: '#f472b6',
        },
      },
      fontFamily: {
        display: ['Space Grotesk', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
