import { RichText as LexicalToJSX } from '@payloadcms/richtext-lexical/react'
import React from 'react'

import { cn } from '@/components'
import type { TwoColumnTextBlock } from '@/payload-types'

/**
 * Lexical JSON → JSX, with **hand-written** prose styles.
 *
 * ⚠️ `@tailwindcss/typography` is NOT installed and is parked in the map's dependency
 * queue pending the user's approval, so `prose` is deliberately not used here. These are
 * the recorded fallback: arbitrary descendant variants against the `@theme` tokens, no
 * hex values, nothing that needs a plugin. If the plugin is ever approved, this constant
 * is the one place to replace.
 *
 * The converter itself is `@payloadcms/richtext-lexical/react`, already a dependency —
 * a server component, no `"use client"`, so rich text costs no client JavaScript.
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
