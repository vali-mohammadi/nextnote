import React from 'react'

/**
 * The "you are looking at drafts" marker, plus the only way out.
 *
 * Rendered from `layout.tsx` on the draft branch only, so it costs the published site
 * nothing — not a byte of HTML and not a request.
 *
 * ⚠️ **The exit control is a `<form method="GET">`, not a `<Link>`.** Next prefetches
 * links on hover and on viewport entry; a prefetch of `/next/exit-preview` would run the
 * handler and clear `__prerender_bypass` before anyone clicked it, so draft mode would
 * silently switch itself off while the editor was reading. Forms are never prefetched.
 * See the docblock on the route.
 *
 * Colours are the design system's: `signal` fill takes `ink-950` text, never white — the
 * contrast polarity inverts on an accent fill.
 */
export function PreviewBanner() {
  return (
    <aside
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full bg-signal px-5 py-2.5 text-small text-ink-950 shadow-lg"
      role="status"
    >
      <span className="font-medium">Draft preview</span>

      <form action="/next/exit-preview" className="contents" method="GET">
        <button
          className="rounded-full px-2 py-0.5 underline underline-offset-2 transition-colors hover:bg-ink-950/10"
          type="submit"
        >
          Exit
        </button>
      </form>
    </aside>
  )
}
