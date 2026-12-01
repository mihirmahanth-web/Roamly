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
        canvas: "#FFFFFF",
        surface: "#F7F7F8",
        ink: {
          DEFAULT: "#111114",
          secondary: "#5B5B66",
          muted: "#8E8E99",
        },
        line: "#E6E6EA",
        accent: {
          DEFAULT: "#1F4EF5",
          hover: "#163ED1",
          soft: "#EEF2FF",
        },
        status: {
          live: "#15803D",
          "live-bg": "#DCFCE7",
          estimated: "#B45309",
          "estimated-bg": "#FEF3C7",
          unavailable: "#5B5B66",
          "unavailable-bg": "#F1F1F4",
          conflict: "#B91C1C",
          "conflict-bg": "#FEE2E2",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        body: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
      },
      borderRadius: {
        card: "12px",
        control: "10px",
      },
      boxShadow: {
        float: "0 4px 16px rgba(17, 17, 20, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
