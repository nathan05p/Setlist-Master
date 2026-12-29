import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

/** Lets opacity modifiers such as bg-muted/50 or bg-current/10 work with these colors. */
const withAlpha = (color: string) =>
  `color-mix(in srgb, ${color} calc(<alpha-value> * 100%), transparent)`;

const config: Config = {
  // The app has its own light and dark surfaces; it does not follow the system theme
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        current: withAlpha("currentColor"),
        border: withAlpha("var(--border)"),
        input: withAlpha("var(--input)"),
        ring: withAlpha("var(--ring)"),
        background: withAlpha("var(--background)"),
        foreground: withAlpha("var(--foreground)"),
        primary: {
          DEFAULT: withAlpha("var(--primary)"),
          foreground: withAlpha("var(--primary-foreground)"),
        },
        secondary: {
          DEFAULT: withAlpha("var(--secondary)"),
          foreground: withAlpha("var(--secondary-foreground)"),
        },
        destructive: {
          DEFAULT: withAlpha("var(--destructive)"),
          foreground: withAlpha("var(--destructive-foreground)"),
        },
        muted: {
          DEFAULT: withAlpha("var(--muted)"),
          foreground: withAlpha("var(--muted-foreground)"),
        },
        accent: {
          DEFAULT: withAlpha("var(--accent)"),
          foreground: withAlpha("var(--accent-foreground)"),
        },
        popover: {
          DEFAULT: withAlpha("var(--popover)"),
          foreground: withAlpha("var(--popover-foreground)"),
        },
        card: {
          DEFAULT: withAlpha("var(--card)"),
          foreground: withAlpha("var(--card-foreground)"),
        },
        sidebar: {
          DEFAULT: withAlpha("var(--sidebar)"),
          foreground: withAlpha("var(--sidebar-foreground)"),
          primary: withAlpha("var(--sidebar-primary)"),
          "primary-foreground": withAlpha("var(--sidebar-primary-foreground)"),
          accent: withAlpha("var(--sidebar-accent)"),
          "accent-foreground": withAlpha("var(--sidebar-accent-foreground)"),
          border: withAlpha("var(--sidebar-border)"),
          ring: withAlpha("var(--sidebar-ring)"),
        },
        "brand-accent": withAlpha("var(--brand-accent)"),
        "brand-success": withAlpha("var(--brand-success)"),
        "brand-warning": withAlpha("var(--brand-warning)"),
      },
      // Steps used by the translucent surfaces; without them those classes are silently dropped
      opacity: Object.fromEntries(
        [8, 12, 14, 16, 18, 78, 86, 88, 92, 94, 96].map((n) => [n, String(n / 100)])
      ),
      scale: { "115": "1.15" },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        panel: "var(--radius-panel)",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "var(--font-inter)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        heading: ["var(--font-jakarta)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        glow: "0 4px 20px -2px rgba(26, 26, 24, 0.06)",
        "glow-accent": "0 8px 24px -4px rgba(26, 26, 24, 0.22)",
        pill: "0 14px 38px -6px rgba(26, 26, 24, 0.14), 0 4px 12px -2px rgba(26, 26, 24, 0.05)",
        "apple-card": "0 20px 50px -12px rgba(26, 26, 24, 0.12), 0 0 0 1px rgba(26, 26, 24, 0.06)",
      },
    },
  },
  plugins: [plugin(({ addVariant }) => {
    // A phone on its side: wide, but with little height
    addVariant("short", "@media (max-height: 500px)");
  })],
};
export default config;
