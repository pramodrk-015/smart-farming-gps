/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        farm: {
          50: '#f2f9f1',
          100: '#e1f2df',
          200: '#c3e5c0',
          300: '#94d090',
          400: '#5eb358',
          500: '#399635',
          600: '#277a24',
          700: '#1f601d',
          800: '#1c4d1b',
          900: '#163f16',
        },
        earth: {
          50: '#fbf8f1',
          100: '#f4ecd8',
          200: '#e7d5ad',
          300: '#d7ba7d',
          400: '#c79b52',
          500: '#b58134',
          600: '#996628',
          700: '#7b4f23',
          800: '#654022',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
