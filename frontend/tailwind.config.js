/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        txt: {
          black: "#000000",
          white: "#ffffff",
          gray: "#717171",
          light: "#f7f7f7",
          dark: "#14171a",
        },
        brand: {
          primary: "#000000",
          accent: "#1d9bf0",
        },
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
}
