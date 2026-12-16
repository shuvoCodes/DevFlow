/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        bd: {
          green: "#0A6B38",
          "green-dark": "#07522B",
          "green-soft": "#E9F5EC",
          "green-mint": "#F4FAF5",
          "green-border": "#D4E8D8",
          red: "#D9383A",
        },
      },
      fontFamily: {
        sans: ['"Noto Sans Bengali"', '"Inter"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
