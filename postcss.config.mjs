/**
 * Tailwind CSS v4 via its PostCSS plugin. CSS-first — there is deliberately no
 * `tailwind.config.*`; every design token lives in the `@theme` block of
 * `src/app/(frontend)/globals.css`.
 *
 * No `autoprefixer` and no bare `postcss` entry: v4's plugin handles prefixing
 * itself, and adding either is a v3-era habit.
 */
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}

export default config
