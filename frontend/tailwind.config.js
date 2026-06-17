/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          900: '#0B0F19',
          800: '#151D30',
          700: '#1F2A45',
          600: '#2A3B5E'
        },
        risk: {
          green: '#10B981',
          yellow: '#F59E0B',
          orange: '#EF4444',
          red: '#DC2626'
        }
      }
    },
  },
  plugins: [],
}
