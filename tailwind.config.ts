import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        sand: {
          50: "#fdf9f0",
          100: "#faf0d7",
          200: "#f5ecd7",
          300: "#edd8b0",
          400: "#e3c07f",
          500: "#d4a24e",
        },
        coral: {
          50: "#fef4f0",
          100: "#fde0d5",
          200: "#fbb89f",
          300: "#f58e6b",
          400: "#e8694a",
          500: "#d94e2e",
          600: "#b83a1f",
        },
        teal: {
          50: "#edf7f6",
          100: "#d0ebe9",
          200: "#a0d7d2",
          300: "#5fbab3",
          400: "#2a9d8f",
          500: "#207a6e",
          600: "#175c52",
        },
        ocean: {
          900: "#264653",
          800: "#2f5969",
          700: "#3a6e82",
        },
      },
      fontFamily: {
        display: ["Playfair Display", "Georgia", "serif"],
        body: ["Inter", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-in-out",
        "slide-up": "slideUp 0.4s ease-out",
        "pulse-soft": "pulseSoft 2s infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
