import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#09090B",
        panel: "#111113",
        raised: "#18181B",
        well: "#070708",
        bone: "#F4F4F5",
        ash: "#A1A1AA",
        faint: "#71717A",
        ember: {
          DEFAULT: "#FF5A1F",
          soft: "#FFB088",
          deep: "#FF6E38",
        },
        sage: "#4ADE80",
        ice: "#38BDF8",
        lilac: "#A78BFA",
        danger: "#F87171",
      },
      fontFamily: {
        sans: [
          "Geist",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        specular:
          "inset 0 1px 0 0 rgba(255,255,255,0.10), 0 1px 2px rgba(0,0,0,0.55)",
        "specular-strong":
          "inset 0 1px 0 0 rgba(255,255,255,0.22), 0 1px 2px rgba(0,0,0,0.6)",
        panel: "inset 0 1px 0 0 rgba(255,255,255,0.06)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
      keyframes: {
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(320%)" },
        },
      },
      animation: {
        shimmer: "shimmer 2.4s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
