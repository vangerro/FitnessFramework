import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#03A6FD",
          deep: "#0286CC",
        },
        zinc: {
          50: "#f7fcff",
          100: "#eef8ff",
          200: "#d7eefc",
          300: "#b9dcf3",
          400: "#8ec0de",
          500: "#6aa3c4",
          600: "#3e7498",
          700: "#1c5278",
          800: "#143e5c",
          900: "#0c2c44",
          950: "#071e30",
        },
      },
    },
  },
  plugins: [],
};

export default config;
