/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  prefix: "tw-",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Barlow", "system-ui", "sans-serif"],
        display: ["Barlow Condensed", "Barlow", "sans-serif"],
      },
      colors: {
        background: "var(--bg)",
        surface: "var(--raised)",
        primary: "var(--accent)",
        muted: "var(--ink-2)",
        danger: "var(--danger)",
      },
    },
  },
  plugins: [],
};
