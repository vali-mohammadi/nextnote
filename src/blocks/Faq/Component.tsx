import { ChevronDown } from 'lucide-react'
import React from 'react'

import { Heading, Section } from '@/components'
import type { FaqBlock } from '@/payload-types'

import { RichText } from '../RichText'
import { SectionHeading } from '../SectionHeading'
import type { BlockProps } from '../types'

/**
 * `faq` — questions and answers. No variant, and **no client JavaScript**: native
 * `<details>`/`<summary>` gives the disclosure for free, the same idiom the header's
 * mobile nav uses. `globals.css` already strips the UA marker for every `summary` on the
 * site, so the chevron below is the only affordance.
 *
 * No `name` attribute on the `<details>` (which would make the group exclusive): the
 * only stable per-block value to key it on would be `block.id`, and that has one shape
 * live and another under versions.
 */
export function Faq({ block, context }: BlockProps<FaqBlock>) {
  const items = block.items ?? []

  if (items.length === 0) {
    return null
  }

  return (
    <Section rule={context.index > 0}>
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <SectionHeading
            eyebrow={block.eyebrow}
            heading={block.heading}
            subheading={block.subheading}
          />
        </div>

        <div className="border-t border-ink-800 lg:col-span-7 lg:col-start-6">
          {items.map((item, index) => (
            <details className="group border-b border-ink-800" key={`${index}-${item.question}`}>
              <summary className="flex items-baseline justify-between gap-6 py-6">
                <Heading as="span" className="text-paper" size="h3">
                  {item.question}
                </Heading>
                <ChevronDown
                  aria-hidden
                  className="mt-1 shrink-0 text-faint transition-transform group-open:rotate-180"
                  height={18}
                  strokeWidth={1.5}
                  width={18}
                />
              </summary>
              <RichText className="pb-7" data={item.answer} />
            </details>
          ))}
        </div>
      </div>
    </Section>
  )
}
