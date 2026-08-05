import type { Footer, Header } from '../../payload-types'

/**
 * Nav labels from `.scratch/nextnote-agency-site/seed-copy/pages.md` (the
 * "Reference — header and footer globals" section), which lifted them from the approved
 * prototype. The copy offered **Enquire** or **Start a project** for the header CTA;
 * `Start a project` is the clearer of the two and is what ships.
 *
 * Every target here is a **real route**. Two shapes are in play, because the site has two
 * kinds of destination:
 *
 *   * `reference` → a `pages` document, which `resolveLinkHref` turns into `/<slug>`
 *     (and `home` into `/`);
 *   * `custom` → `/work` and `/blog`, the collection index routes. Those are route files
 *     in ticket 13, not documents, so there is nothing to reference — a `reference` link
 *     can only point at a document.
 */
export type GlobalRefs = {
  pageIds: Record<'about' | 'contact' | 'home' | 'services', number>
}

const reference = (label: string, id: number) => ({
  label,
  type: 'reference' as const,
  reference: { relationTo: 'pages' as const, value: id },
  newTab: false,
})

const custom = (label: string, url: string, newTab = false) => ({
  label,
  type: 'custom' as const,
  url,
  newTab,
})

export const headerGlobal = ({ pageIds }: GlobalRefs): Omit<Header, 'id'> => ({
  navItems: [
    custom('Work', '/work'),
    reference('Services', pageIds.services),
    reference('About', pageIds.about),
    custom('Journal', '/blog'),
  ],
  cta: reference('Start a project', pageIds.contact),
})

export const footerGlobal = ({ pageIds }: GlobalRefs): Omit<Footer, 'id'> => ({
  columns: [
    {
      title: 'Studio',
      links: [
        custom('Work', '/work'),
        reference('Services', pageIds.services),
        reference('About', pageIds.about),
        custom('Journal', '/blog'),
      ],
    },
    {
      title: 'Elsewhere',
      links: [
        custom('LinkedIn', 'https://www.linkedin.com/company/halyard-studio', true),
        custom('Instagram', 'https://www.instagram.com/halyard.studio', true),
        custom('Are.na', 'https://www.are.na/halyard-studio', true),
      ],
    },
    {
      title: 'Enquiries',
      links: [custom('hello@halyard.studio', 'mailto:hello@halyard.studio')],
    },
  ],
  // All three URLs are invented and point nowhere real, per the copy file.
  socialLinks: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/company/halyard-studio' },
    { label: 'Instagram', url: 'https://www.instagram.com/halyard.studio' },
    { label: 'Are.na', url: 'https://www.are.na/halyard-studio' },
  ],
  legalText: '© 2026 Halyard Studio ApS · Vester Voldgade 83, Copenhagen',
})
