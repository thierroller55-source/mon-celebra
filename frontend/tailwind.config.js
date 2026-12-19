/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        surface: 'rgb(var(--surface-rgb) / <alpha-value>)',
        glass: 'var(--surface)',
        overlay: 'var(--overlay)',
        line: 'rgb(var(--border-rgb) / <alpha-value>)',
        ink: 'rgb(var(--text-rgb) / <alpha-value>)',
        muted: 'rgb(var(--text-muted-rgb) / <alpha-value>)',
        gold: 'rgb(var(--gold-rgb) / <alpha-value>)',
        'on-gold': 'rgb(var(--on-gold-rgb) / <alpha-value>)',
        danger: 'rgb(var(--danger-rgb) / <alpha-value>)',
        success: 'rgb(var(--success-rgb) / <alpha-value>)',
        focus: 'rgb(var(--focus-rgb) / <alpha-value>)',
        paper: 'rgb(var(--paper-rgb) / <alpha-value>)',
        background: 'rgb(var(--bg-rgb) / <alpha-value>)',
        celebra: {
          gold: 'rgb(var(--gold-rgb) / <alpha-value>)',
          dark: 'rgb(var(--text-rgb) / <alpha-value>)',
          cream: 'rgb(var(--bg-rgb) / <alpha-value>)',
          paper: 'rgb(var(--surface-rgb) / <alpha-value>)',
          night: 'rgb(var(--bg-rgb) / <alpha-value>)',
          green: 'rgb(var(--success-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
        heading: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
        body: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
        ui: ['ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      fontSize: {
        body: ['var(--fs-body)', { lineHeight: '1.55' }],
        label: ['var(--fs-label)', { lineHeight: '1.2' }],
        button: ['var(--fs-button)', { lineHeight: '1.2' }],
      },
      backgroundImage: {
        'gold-grad': 'var(--gold-grad)',
        scrim: 'var(--scrim)',
      },
      borderRadius: {
        card: 'var(--radius-card)',
        pill: 'var(--radius-pill)',
      },
      backdropBlur: {
        card: 'var(--blur-card)',
      },
      boxShadow: {
        glass: '0 24px 80px -40px rgb(var(--bg-rgb) / 0.65)',
        gold: '0 18px 40px -24px rgb(var(--gold-rgb) / 0.7)',
      },
      letterSpacing: {
        label: '0.12em',
      },
    },
  },
  plugins: [],
};
