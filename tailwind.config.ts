import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        base: "#0b0b09",
        surface: "#111110",
        raised: "#1a1a17",
        sunken: "#1f1f1c",
        outline: "#2e2e2a",
        "outline-subtle": "#222220",
        ink: "#ede9df",
        "ink-2": "#9a9890",
        "ink-3": "#4a4a44",
        amber: {
          accent: "#d97706",
          hover: "#b45309",
          bg: "#1c1100",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Noto Sans Thai", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
