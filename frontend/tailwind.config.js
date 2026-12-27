// CommonJS on purpose: recent Node versions cache a TypeScript config for the life of the
// dev server, so theme edits would not show until it was restarted.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}', './components/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#071d36',
        navy: '#062443',
        cream: '#f6f2e9',
        coral: '#cf4437',
        sky: '#dbe9f8',
        // shadcn/ui tokens, defined in app/globals.css.
        foreground: 'hsl(var(--foreground))',
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        background: 'hsl(var(--background))',
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        border: 'hsl(var(--border))',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'Arial', 'sans-serif'],
        display: ['var(--font-display)', 'Impact', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 20px 70px rgba(7, 29, 54, 0.12)',
      },
    },
  },
  plugins: [],
};
