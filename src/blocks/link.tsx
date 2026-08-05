import React from 'react'

import { type ButtonVariant, cn, Link } from '@/components'
import type { HeroBlock } from '@/payload-types'

/**
 * The `link` shape from `src/fields/link.ts`, as generated. `hero.links` and
 * `ctaBand.links` generate separate-but-identical interfaces, so one structural type
 * serves both — and the header/footer globals' `navItems` too, which is why
 * `resolveLinkHref` is exported from `@/blocks` for ticket 13 to reuse.
 */
export type BlockLink = NonNullable<HeroBlock['links']>[number]

type LinkReference = NonNullable<BlockLink['reference']>

/**
 * Where each linkable collection lives on the site. Declared `satisfies` a record over
 * the generated `relationTo` union, so adding a collection to
 * `linkReferenceCollections` without giving it a route is a compile error here.
 *
 * Ticket 13 owns the route files; these are the paths the map fixed.
 */
const ROUTE = {
  caseStudies: '/work',
  pages: '',
  posts: '/blog',
  services: '/services',
} satisfies Record<LinkReference['relationTo'], string>

/**
 * `null` means "nothing to link to, render nothing" — never a crash and never a dead
 * `href=""`. Three real cases produce it:
 *
 *   * a `custom` link with an empty URL;
 *   * a `reference` link whose target was deleted — the polymorphic row is cascaded out
 *     of `pages_rels`, leaving the link itself alive with a null reference;
 *   * a `reference` link fetched at `depth: 0`, where the target is a bare id and its
 *     slug is therefore unknowable.
 */
export function resolveLinkHref(link: BlockLink): null | string {
  if (link.type === 'custom') {
    return link.url && link.url.trim().length > 0 ? link.url : null
  }

  const reference = link.reference

  if (!reference || typeof reference.value === 'number') {
    return null
  }

  const { slug } = reference.value

  if (!slug) {
    return null
  }

  if (reference.relationTo === 'pages') {
    return slug === 'home' ? '/' : `/${slug}`
  }

  return `${ROUTE[reference.relationTo]}/${slug}`
}

export type BlockLinksProps = {
  /** `center` for the centred hero and the CTA band, `start` everywhere else. */
  align?: 'center' | 'start'
  className?: string
  links: BlockLink[] | null | undefined
}

/**
 * Up to two links, rendered as the pair the design system defines: the first is the
 * accent pill, the second the outlined one. Full-width below 375px, side by side above.
 */
export function BlockLinks({ align = 'start', className, links }: BlockLinksProps) {
  const resolved = (links ?? []).flatMap((link, index) => {
    const href = resolveLinkHref(link)

    return href ? [{ href, index, link }] : []
  })

  if (resolved.length === 0) {
    return null
  }

  const alignment =
    align === 'center'
      ? 'flex-col items-center xs:flex-row xs:justify-center'
      : 'flex-col items-start xs:flex-row xs:items-center'

  return (
    <div className={cn('flex gap-4', alignment, className)}>
      {resolved.map(({ href, index, link }) => {
        const variant: ButtonVariant = index === 0 ? 'accent' : 'ghost'

        return (
          <Link
            className="w-full justify-center xs:w-auto"
            // `<Link>` only honours target/rel when it renders a plain <a>, so a
            // new-tab internal link has to opt out of next/link explicitly.
            external={link.newTab === true ? true : undefined}
            href={href}
            key={`${index}-${link.label}`}
            target={link.newTab === true ? '_blank' : undefined}
            variant={variant}
          >
            {link.label}
          </Link>
        )
      })}
    </div>
  )
}
