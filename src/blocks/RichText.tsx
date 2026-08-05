import { RichText as LexicalToJSX } from '@payloadcms/richtext-lexical/react'
import React from 'react'

import { cn } from '@/components'
import type { TwoColumnTextBlock } from '@/payload-types'

/**
 * Lexical JSON → JSX, with **hand-written** prose styles.
 *
 * The converter itself is `@payloadcms/richtext-lexical/react`, already a dependency —
 * a server component, no `"use client"`, so rich text costs no client JavaScript.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS CONSTANT STILL EXISTS ALONGSIDE `@tailwindcss/typography`
 * ---------------------------------------------------------------------------
 * The plugin IS installed and IS attached (`@plugin` in `globals.css`, with every
 * `--tw-prose-*` re-pointed at the `@theme` tokens). Three routes pass `LONG_FORM`
 * (`'prose max-w-none'`) on top of this constant, so both style systems land on the same
 * element; the arbitrary descendant variants below carry specificity `(0,1,1)` against the
 * plugin's `:where()`-wrapped `(0,1,0)`, so for the elements they name, these win.
 *
 * That was recorded as harmless duplication — "visually identical, both point at the same
 * tokens" — and ticket 17 was asked to delete the constant on that basis. **The claim is
 * false.** Measured with `getComputedStyle` against the built CSS on
 * `/blog/most-rebrands-solve-the-wrong-problem`, by cloning the prose wrapper and dropping
 * only these classes: all thirteen element types moved. The load-bearing ones —
 *
 *   body/`p` line-height  26.4px → 28px   (1.65 → the plugin's 1.75, i.e. every line
 *                                          of every article on the site)
 *   `h2` font-size        25.6px → 24px   (the `--text-h2` clamp → the plugin's 1.5em,
 *                                          so headings stop scaling with the viewport)
 *   `h3` line-height      24.7px → 32px
 *   `strong`/`h4` weight  500    → 600    (the display face is not loaded at 600)
 *   `blockquote` rule     1px ink-700 → 4px
 *   inline `code`         ink-850 chip, 4px radius, 6px/2px padding → NOTHING; the
 *                         plugin styles code colour and weight but ships no chip
 *
 * So this is not dead weight, it is the house type scale, and deleting it would silently
 * re-typeset every article. The plugin is still doing real work — it owns the long tail
 * these rules never named (tables, `figure`/`figcaption`, `dl`, `kbd`, `pre`, `h1`,
 * `h5`/`h6`, `.lead`), which is exactly the division `lib/prose.ts` describes. Two systems
 * on one element is the arrangement, deliberately.
 *
 * ⚠️ If these ever *should* go, the replacement is not deletion — it is teaching the
 * plugin the `@theme` type scale in the `.prose` block in `globals.css`, then re-running
 * the comparison above. Do not delete on the strength of a second "they look the same".
 *
 * Note the two block call sites (`TwoColumnText`, `Faq`) pass no `prose` class at all, so
 * for them this constant is the *only* prose styling there is.
 *
 * Ticket 13 owns the site-wide rich-text strategy (`posts.content`, `caseStudies.body`,
 * `services.body`). Import this rather than writing a second converter.
 */
const PROSE = [
  'text-body text-muted',
  '[&>*:first-child]:mt-0',
  '[&_p]:mt-4',
  '[&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-h2 [&_h2]:text-paper',
  '[&_h3]:mt-8 [&_h3]:font-display [&_h3]:text-h3 [&_h3]:text-paper',
  '[&_h4]:mt-6 [&_h4]:font-medium [&_h4]:text-paper',
  '[&_strong]:font-medium [&_strong]:text-paper',
  '[&_a]:text-signal [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-signal-hi',
  '[&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5',
  '[&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5',
  '[&_li]:mt-1.5 [&_li]:pl-1',
  '[&_blockquote]:mt-6 [&_blockquote]:border-l [&_blockquote]:border-ink-700 [&_blockquote]:pl-5 [&_blockquote]:text-paper',
  '[&_hr]:my-10 [&_hr]:border-ink-800',
  '[&_code]:rounded [&_code]:bg-ink-850 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-small',
  '[&_img]:mt-6 [&_img]:max-w-full',
].join(' ')

/**
 * The generated shape of a `richText` field. Taken from a real generated interface so it
 * cannot drift; `faq.items[].answer` generates the identical shape.
 */
export type SerializedRichText = TwoColumnTextBlock['left']

export type RichTextProps = {
  className?: string
  data: null | SerializedRichText | undefined
}

export function RichText({ className, data }: RichTextProps) {
  if (!data) {
    return null
  }

  return <LexicalToJSX className={cn(PROSE, className)} data={data} />
}
