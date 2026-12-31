import type { Config } from "tailwindcss";

/**
 * Design tokens. The palette is the original MyDocReader warm cream + slate
 * + bronze; `ink` text shades are tuned to meet WCAG AA contrast on cream.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: "#f5f0eb",
          surface: "#faf7f3",
          muted: "#f0ece6",
          line: "#e5ded7",
          shadow: "#ddd4ca",
        },
        ink: {
          strong: "#3d3833", // headings (11.0:1 on cream)
          DEFAULT: "#5c5650", // body (6.6:1)
          muted: "#6f6761", // secondary text (4.9:1)
        },
        primary: {
          50: "#f2f4f6",
          100: "#e2e6ec",
          200: "#c8d0da",
          300: "#a5b1c1",
          400: "#7c8a9e",
          500: "#6a7a90",
          600: "#5a697d",
          700: "#4d5969",
          800: "#434c59",
          900: "#3b424d",
        },
        accent: {
          50: "#faf5f0",
          100: "#f3e8dc",
          200: "#e7ceb9",
          300: "#d8af90",
          400: "#c4956a",
          500: "#b88152",
          600: "#a96d43",
          700: "#8d5839",
        },
        success: { bg: "#e8f0e6", line: "#cfdfcb", fg: "#4f7a4a" },
        danger: { bg: "#f7e7e4", line: "#ebc9c3", fg: "#a5524a" },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      fontSize: {
        caption: ["0.75rem", { lineHeight: "1rem" }], // 12
        secondary: ["0.8125rem", { lineHeight: "1.25rem" }], // 13
        body: ["0.9375rem", { lineHeight: "1.6rem" }], // 15
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        // Neumorphic depth: light from the top-left.
        "neu-sm": "3px 3px 6px rgba(170,154,138,.30), -3px -3px 6px rgba(255,255,255,.85)",
        neu: "6px 6px 14px rgba(170,154,138,.32), -6px -6px 14px rgba(255,255,255,.9)",
        "neu-lg": "12px 12px 28px rgba(170,154,138,.30), -10px -10px 24px rgba(255,255,255,.9)",
        "neu-inset":
          "inset 3px 3px 7px rgba(170,154,138,.30), inset -3px -3px 7px rgba(255,255,255,.85)",
        // Glass panels
        glass: "0 8px 32px rgba(77,89,105,.10), inset 0 1px 0 rgba(255,255,255,.6)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        "slide-in-left": { "0%": { transform: "translateX(-100%)" }, "100%": { transform: "translateX(0)" } },
        "slide-in-right": { "0%": { transform: "translateX(100%)" }, "100%": { transform: "translateX(0)" } },
        pulseDot: { "0%,80%,100%": { opacity: ".25" }, "40%": { opacity: "1" } },
      },
      animation: {
        "fade-up": "fade-up .35s ease-out both",
        "fade-in": "fade-in .2s ease-out both",
        "slide-in-left": "slide-in-left .25s ease-out both",
        "slide-in-right": "slide-in-right .25s ease-out both",
        "pulse-dot": "pulseDot 1.2s infinite ease-in-out",
      },
    },
  },
  plugins: [],
};

export default config;
