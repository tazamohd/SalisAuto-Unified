/**
 * Tailwind is bound to the design-system tokens rather than redefining them, so
 * a change in project/_ds propagates by re-copying the token CSS.
 *
 * Screens ported from the prototypes carry their own inline styles; Tailwind is
 * here for new components (AppShell, primitives) and for utility work on top.
 */
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class", ".dark"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        salis: {
          blue: "var(--salis-blue)",
          "blue-hover": "var(--salis-blue-hover)",
          bright: "var(--salis-blue-bright)",
          "bright-hover": "var(--salis-blue-bright-hover)",
          navy: "var(--salis-navy)",
          orange: "var(--salis-orange)",
          "orange-hover": "var(--salis-orange-hover)",
        },
        bg: {
          page: "var(--bg-page)",
          alt: "var(--bg-page-alt)",
        },
        surface: {
          card: "var(--surface-card)",
          inset: "var(--surface-inset)",
          sidebar: "var(--surface-sidebar)",
        },
        border: {
          DEFAULT: "var(--border-default)",
          strong: "var(--border-strong)",
        },
        text: {
          primary: "var(--text-primary)",
          heading: "var(--text-heading)",
          body: "var(--text-body)",
          muted: "var(--text-muted)",
          faint: "var(--text-faint)",
        },
        // Blue means success — green is forbidden. handoff/README.md §7.
        success: "var(--success)",
        info: "var(--info)",
        warning: "var(--warning)",
        destructive: "var(--destructive)",
        chart: {
          1: "var(--chart-1)",
          2: "var(--chart-2)",
          3: "var(--chart-3)",
          4: "var(--chart-4)",
          5: "var(--chart-5)",
        },
      },
      fontFamily: {
        ui: "var(--font-ui)",
        action: "var(--font-action)",
        display: "var(--font-display)",
        mono: "var(--font-mono)",
      },
      borderRadius: {
        DEFAULT: "var(--radius)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
        full: "var(--radius-full)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        DEFAULT: "var(--shadow)",
        lg: "var(--shadow-lg)",
        glow: "var(--glow-blue)",
        "glow-lg": "var(--glow-blue-lg)",
        "primary-btn": "var(--shadow-primary-btn)",
      },
      spacing: {
        section: "var(--space-section)",
        content: "var(--space-content)",
        item: "var(--space-item)",
        tight: "var(--space-tight)",
        sidebar: "var(--w-sidebar)",
        topbar: "var(--h-topbar)",
      },
      height: {
        input: "var(--h-input)",
        btn: "var(--h-btn)",
        "btn-sm": "var(--h-btn-sm)",
        "btn-lg": "var(--h-btn-lg)",
        topbar: "var(--h-topbar)",
      },
      backgroundImage: {
        "salis-gradient": "var(--salis-gradient)",
        "salis-gradient-hover": "var(--salis-gradient-hover)",
        "salis-gradient-r": "var(--salis-gradient-r)",
      },
      transitionTimingFunction: {
        salis: "var(--ease)",
      },
      animation: {
        fadeUp: "fadeUp 0.3s var(--ease)",
      },
    },
  },
  corePlugins: {
    // Ported screens supply their own resets inside global.css; Preflight's
    // aggressive normalisation would change their rendering.
    preflight: false,
  },
  plugins: [],
};
