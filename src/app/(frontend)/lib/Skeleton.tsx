import React from 'react'

import { cn, Measure, Section } from '@/components'

/**
 * The shared `loading.tsx` body for the three dynamic routes.
 *
 * All three are prerendered, so this is not the common path — it is what a visitor sees
 * while a **non-prerendered** param streams in: a draft preview, or a document published
 * since the last build (`dynamicParams` is left at its default `true`, so those render on
 * demand rather than 404).
 *
 * Deliberately dumb: block-level bars at the real type sizes so the page does not jump
 * when the content arrives. No spinner, no client JavaScript, and it inherits the layout,
 * so the header and footer never flicker.
 */
const Bar = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn('rounded bg-ink-850', className)} />
)

export function DocumentSkeleton() {
  return (
    <>
      <Section>
        {/* One visually-hidden live message rather than a screen reader trying to read
            twenty placeholder bars. The bars themselves are all `aria-hidden`. */}
        <p aria-live="polite" className="sr-only" role="status">
          Loading.
        </p>

        {/* `motion-reduce:animate-none`: an infinite pulse is exactly the kind
            of looping motion the reduced-motion policy forbids — static bars
            say "loading" just as well. */}
        <div aria-busy className="animate-pulse motion-reduce:animate-none">
          <Bar className="h-3 w-28" />
          <Bar className="mt-8 h-12 w-full max-w-2xl" />
          <Bar className="mt-4 h-12 w-2/3 max-w-xl" />
          <Bar className="mt-10 h-5 w-full max-w-measure" />
          <Bar className="mt-3 h-5 w-4/5 max-w-measure" />
        </div>
      </Section>

      <Section rule>
        <Measure>
          <div className="animate-pulse space-y-4 motion-reduce:animate-none">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((line) => (
              <Bar className={line % 4 === 3 ? 'h-4 w-3/5' : 'h-4 w-full'} key={line} />
            ))}
          </div>
        </Measure>
      </Section>
    </>
  )
}
