import type { TwoColumnTextBlock } from '../payload-types'

/**
 * Plain text → Lexical JSON, paragraphs only.
 *
 * `richText` fields do not accept strings; they need the serialised Lexical editor
 * state, and passing a string through silently produces an unrenderable document.
 *
 * **This mapper is deliberately flat.** Every richText body in
 * `.scratch/nextnote-agency-site/seed-copy/` is paragraph-only by design — no bold,
 * italic, lists, headings or links anywhere in `posts.content`, `caseStudies.body`,
 * `services.body`, `twoColumnText.left`/`.right` or `faq.items[].answer`. So a paragraph
 * mapper is sufficient and a Markdown parser would be scaffolding for content that does
 * not exist. If richer copy ever lands, reach for
 * `@payloadcms/richtext-lexical`'s `convertMarkdownToLexical` rather than growing this.
 *
 * The return type is borrowed from a **generated** interface rather than hand-declared,
 * so it cannot drift from whatever the editor config produces.
 */
export type RichText = TwoColumnTextBlock['left']

/** One leaf. `format: 0` is "no marks", which is the only kind this content has. */
const textNode = (text: string) => ({
  detail: 0,
  format: 0,
  mode: 'normal',
  style: '',
  text,
  type: 'text',
  version: 1,
})

/**
 * `textFormat` and `textStyle` are Payload's own additions to the upstream Lexical
 * paragraph node. They are written by the real editor, so they are written here too —
 * a seeded document should be byte-comparable with one typed into the admin panel.
 */
const paragraphNode = (text: string) => ({
  children: [textNode(text)],
  direction: 'ltr',
  format: '',
  indent: 0,
  textFormat: 0,
  textStyle: '',
  type: 'paragraph',
  version: 1,
})

/**
 * A blank line starts a new paragraph; every other run of whitespace collapses to a
 * single space. That means the copy modules can wrap their prose at whatever width reads
 * well in the editor without the line breaks reaching the database.
 */
export function paragraphs(body: string): RichText {
  const blocks = body
    .trim()
    .split(/\n[ \t]*\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter((block) => block.length > 0)

  return {
    root: {
      children: blocks.map(paragraphNode),
      direction: 'ltr',
      format: '',
      indent: 0,
      type: 'root',
      version: 1,
    },
  }
}
