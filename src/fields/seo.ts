import type { Tab } from 'payload'

/**
 * The SEO group from ticket 08 — a **named tab**, not a `group`.
 *
 * A tab keeps it out of the way of the blocks builder in the edit view; naming it
 * (`name: 'seo'`) is what stops `seo.title` colliding with the document's own `title`
 * field, and nests the values under `doc.seo` in the generated types.
 *
 * Applied to the four collections with routes of their own — `pages`, `posts`,
 * `caseStudies`, `services`. Not `team` or `testimonials`.
 *
 * Every field is optional on purpose. `generateMetadata` (ticket 13) resolves the
 * fallbacks: `seo.title` → the document's own `title` (`clientName` on `caseStudies`),
 * `seo.description` → `blurb` / `summary`, `seo.image` → `heroImage`. No canonical
 * field — out of scope for a POC.
 */
export const seoTab: Tab = {
  name: 'seo',
  label: 'SEO',
  fields: [
    {
      name: 'title',
      type: 'text',
      admin: {
        description: "Falls back to this document's own title.",
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Falls back to the summary or blurb. Aim for ~155 characters.',
      },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      label: 'Open Graph image',
      admin: {
        description: 'Falls back to the hero image where the document has one.',
      },
    },
    {
      name: 'noIndex',
      type: 'checkbox',
      label: 'Hide from search engines',
    },
  ],
}
