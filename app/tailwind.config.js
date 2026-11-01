/** @type {import('tailwindcss').Config} */
// Every value here points at a CSS custom property defined in
// src/styles/tokens/. The tokens are the source of truth; this file only makes
// them reachable from utility classes.
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // This app has one mobile/desktop line and it is not Tailwind's. The
      // design's mobile variants own the screen up to 860px — `MOBILE_QUERY`
      // in src/lib/useMediaQuery.ts, which is what `useIsMobile()` and every
      // shell's layout decision read. Tailwind's `md` is 768px, so chrome
      // switched with `md:` disagreed with the hook for 92px: an iPad in
      // portrait (768, 820, 834) rendered a shell's desktop header inside an
      // app that considered itself mobile, and the header overflowed the
      // viewport. `desktop:` is that query's exact complement, so a utility
      // and the hook can never disagree about which design is on screen.
      screens: {
        desktop: '861px',
        // A touch device at a desktop width. `Inspection.Tablet` is 1180×820
        // landscape — well above the 861px line, so it is a desktop *layout*
        // whose tablet-ness is target size rather than width: 56px back, 64px
        // choice, photo and CTA targets, which a mouse does not need and a
        // thumb on a bay-side tablet does.
        //
        // A `raw` query, not a width, because that is the whole point: it has
        // to be able to say "coarse pointer" where a breakpoint cannot. And
        // deliberately additive — `MOBILE_QUERY` (860px) and its `desktop:`
        // complement are untouched, because `useIsMobile()`, every shell's
        // layout decision and `e2e/tablet.spec.ts`'s assertions for all 441
        // routes read that line and it is ratcheted at zero.
        tablet: { raw: '(pointer: coarse) and (min-width: 861px)' },
      },
      colors: {
        salis: {
          blue: 'var(--salis-blue)',
          'blue-hover': 'var(--salis-blue-hover)',
          bright: 'var(--salis-blue-bright)',
          'bright-hover': 'var(--salis-blue-bright-hover)',
          navy: 'var(--salis-navy)',
          orange: 'var(--salis-orange)',
          'orange-hover': 'var(--salis-orange-hover)',
          // Text on light surfaces: the same hues deepened to clear AA 4.5:1.
          'orange-ink': 'var(--salis-orange-ink)',
          // Hover for a solid ink fill. A token, not `brightness()`, because
          // the ink inverts between themes — see tokens/colors.css.
          'orange-ink-hover': 'var(--salis-orange-ink-hover)',
          'bright-ink': 'var(--salis-bright-ink)',
          'blue-ink': 'var(--salis-blue-ink)',
        },
        // What reads on an orange fill. Never `white` — see tokens/colors.css.
        'on-orange': 'var(--on-orange)',
        // The focus indicator. Brand blue in light, bright blue in dark, so it
        // stays visible on the navy sidebar and on a dark page alike.
        focus: 'var(--ring)',
        page: 'var(--bg-page)',
        'page-alt': 'var(--bg-page-alt)',
        card: 'var(--surface-card)',
        inset: 'var(--surface-inset)',
        sidebar: 'var(--surface-sidebar)',
        chip: 'var(--surface-chip)',
        'row-hover': 'var(--surface-row-hover)',
        border: 'var(--border-default)',
        'border-strong': 'var(--border-strong)',
        heading: 'var(--text-heading)',
        body: 'var(--text-body)',
        muted: 'var(--text-muted)',
        faint: 'var(--text-faint)',
        // The navy ground: the sidebar in both themes, toasts, reversed panels.
        'on-navy': 'var(--on-navy)',
        'on-navy-dim': 'var(--on-navy-dim)',
        'on-navy-muted': 'var(--on-navy-muted)',
        'navy-raised': 'var(--navy-raised)',
        'navy-line': 'var(--navy-line)',
        // Status tints: an opaque fill, and the hairline that goes with it.
        // `tint-*` below are the 10 % translucent washes and stay as they are.
        'blue-tint': 'var(--blue-tint)',
        'blue-tint-border': 'var(--blue-tint-border)',
        'orange-tint': 'var(--orange-tint)',
        'orange-tint-border': 'var(--orange-tint-border)',
        tint: {
          blue: 'var(--tint-blue)',
          orange: 'var(--tint-orange)',
          bright: 'var(--tint-bright)',
          navy: 'var(--tint-navy)',
          neutral: 'var(--tint-neutral)',
        },
        // Blue = success/active/progress, orange = warning/critical. Green,
        // red, yellow, purple, pink and teal are forbidden (README §7).
        success: 'var(--success)',
        info: 'var(--info)',
        warning: 'var(--warning)',
        destructive: 'var(--destructive)',
        chart: {
          1: 'var(--chart-1)',
          2: 'var(--chart-2)',
          3: 'var(--chart-3)',
          4: 'var(--chart-4)',
          5: 'var(--chart-5)',
        },
      },
      fontFamily: {
        ui: 'var(--font-ui)',
        action: 'var(--font-action)',
        display: 'var(--font-display)',
        arabic: 'var(--font-arabic)',
        mono: 'var(--font-mono)',
      },
      // The design system's five text styles, each as one utility that carries
      // its leading with it. `text-[15px] leading-6` spelled out at 400 call
      // sites is how a scale stops being a scale.
      fontSize: {
        'title-xl': ['var(--text-h1-size)', { lineHeight: 'var(--text-h1-leading)', fontWeight: 'var(--text-h1-weight)' }],
        'title-md': ['var(--text-h2-size)', { lineHeight: 'var(--text-h2-leading)', fontWeight: 'var(--text-h2-weight)' }],
        'title-sm': ['var(--text-h3-size)', { lineHeight: 'var(--text-h3-leading)', fontWeight: 'var(--text-h3-weight)' }],
        copy: ['var(--text-body-size)', { lineHeight: 'var(--text-body-leading)' }],
        label: ['var(--text-label-size)', { lineHeight: '20px', fontWeight: 'var(--text-label-weight)' }],
        caption: ['var(--text-caption-size)', { lineHeight: 'var(--text-caption-leading)' }],
        id: ['var(--text-id-size)', { lineHeight: 'var(--text-id-leading)', fontWeight: 'var(--text-id-weight)' }],
      },
      // Tailwind 4 shifted the named scales down one step (v3 `sm` -> v4 `xs`,
      // v3 blur/backdrop-blur `sm` 4px -> 8px). Pinning `sm` keeps the v3 size
      // for the existing `rounded-sm` / `backdrop-blur-sm` call sites.
      blur: { sm: '4px' },
      backdropBlur: { sm: '4px' },
      borderRadius: {
        sm: '0.125rem',
        DEFAULT: 'var(--radius)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        DEFAULT: 'var(--shadow)',
        lg: 'var(--shadow-lg)',
        glow: 'var(--glow-blue)',
        'glow-lg': 'var(--glow-blue-lg)',
        'primary-btn': 'var(--shadow-primary-btn)',
      },
      // Safe-area insets, logical (start/end follow the writing direction).
      // Added to `spacing` so they reach every padding/margin/inset utility:
      // `pb-safe-bottom`, `pt-safe-top`, `ps-safe-start`, `pe-safe-end`.
      spacing: {
        'safe-top': 'var(--safe-top)',
        'safe-bottom': 'var(--safe-bottom)',
        'safe-start': 'var(--safe-start)',
        'safe-end': 'var(--safe-end)',
      },
      height: {
        input: 'var(--h-input)',
        btn: 'var(--h-btn)',
        'btn-sm': 'var(--h-btn-sm)',
        'btn-lg': 'var(--h-btn-lg)',
        topbar: 'var(--h-topbar)',
        // The 56px bar plus whatever the status bar / notch takes above it, so
        // the bar's contents stay 56px tall instead of being squashed by the
        // inset padding.
        'topbar-safe': 'calc(var(--h-topbar) + var(--safe-top))',
        // `100dvh` where supported, `100vh` otherwise — see styles/index.css.
        // Less whatever the impersonation banner is occupying (OC-07), which
        // is `0px` unless one is on screen.
        viewport: 'calc(var(--vh-full) - var(--impersonation-inset))',
      },
      minHeight: {
        viewport: 'calc(var(--vh-full) - var(--impersonation-inset))',
        // The floor under any control. `min-h-touch`, not `min-h-11`, so that
        // a change to the token moves every target at once.
        touch: 'var(--touch-min)',
      },
      width: { sidebar: 'var(--w-sidebar)' },
      backgroundImage: {
        'salis-gradient': 'var(--salis-gradient)',
        'salis-gradient-hover': 'var(--salis-gradient-hover)',
        'salis-gradient-r': 'var(--salis-gradient-r)',
      },
      transitionTimingFunction: { salis: 'var(--ease)' },
      animation: {
        'fade-up': 'fadeUp 0.3s ease',
        float: 'float 4s ease-in-out infinite',
        'spin-slow': 'spin 8s linear infinite',
        // The skeleton pulse the States artboard specifies: 1.6s ease-in-out,
        // against Tailwind's own `animate-pulse` at 2s on a cubic-bezier. The
        // keyframes came over with the design system (tokens/effects.css) and
        // were never wired to anything, so every skeleton in the app was
        // pulsing at the wrong rate on the wrong curve.
        skeleton: 'salis-skeleton 1.6s ease-in-out infinite',
        // The button spinner from the States artboard: .8s linear, against
        // Tailwind's `animate-spin` at 1s. A spinning ring is the one place
        // the design allows one — a busy *button* spins, a loading *panel*
        // pulses as a skeleton.
        spinner: 'spin .8s linear infinite',
      },
    },
  },
  plugins: [],
}
