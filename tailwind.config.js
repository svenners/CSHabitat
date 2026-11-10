/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        reno: {
          50: '#f4f6f8',
          100: '#e8ecf0',
          200: '#cbd5e1',
          300: '#94a3b8',
          400: '#64748b',
          500: '#475569',
          600: '#334155',
          700: '#1e293b',
          800: '#0f172a',
          900: '#020617',
        },
        sage: {
          50: '#f2f7f4',
          100: '#e1ede5',
          500: '#4f7d63',
          600: '#3d634e',
          700: '#2f4d3c',
        },
        terracotta: {
          50: '#fdf5f2',
          100: '#fae6df',
          500: '#c85a38',
          600: '#ab4728',
          700: '#89361c',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
