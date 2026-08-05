import { Instrument_Serif, Inter } from 'next/font/google'

/**
 * The two faces, instantiated exactly once for the whole app.
 *
 * Both are applied as a `className` on <html> in src/app/(frontend)/layout.tsx,
 * and bridged into Tailwind's `--font-display` / `--font-sans` by the
 * `@theme inline` block in (frontend)/globals.css.
 *
 * The `variable` names here MUST differ from the Tailwind theme variable names.
 * `--font-sans: var(--font-sans)` is circular and silently resolves to nothing.
 *
 * Calling the loaders from the (frontend) layout rather than a shared top-level
 * one also keeps font preloading off the /admin routes.
 */

/** Display face — headings only. Instrument Serif ships a single weight (400). */
export const instrumentSerif = Instrument_Serif({
  display: 'swap',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-instrument-serif',
  weight: '400',
})

/** Body face. Inter is a variable font, so no `weight` is passed. */
export const inter = Inter({
  display: 'swap',
  subsets: ['latin'],
  variable: '--font-inter',
})

/** Convenience for the one place that needs both: <html className={fontClassNames}>. */
export const fontClassNames = `${inter.variable} ${instrumentSerif.variable}`
