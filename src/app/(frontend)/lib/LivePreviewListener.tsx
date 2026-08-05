'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useRef } from 'react'

/**
 * The client half of **server-side** live preview: Payload renders the frontend in an
 * `iframe` and `postMessage`s it on every save. A server component cannot hear that, so
 * something client-side has to listen and call `router.refresh()`.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS IS HAND-WRITTEN RATHER THAN `@payloadcms/live-preview-react`
 * ---------------------------------------------------------------------------
 * That package is not in the blank template, and the project's standing rule is to ask
 * before adding a dependency the brief does not imply. It has not been asked. The
 * protocol is two messages, so the whole component is what you see below — a faithful
 * port of `RefreshRouteOnSave`, matching `packages/live-preview/src/ready.ts` and
 * `isDocumentEvent.ts`:
 *
 *   * child → parent, once:  `{ type: 'payload-live-preview', ready: true }`
 *   * parent → child, per save: `{ type: 'payload-document-event' }`
 *
 * If the dependency is later approved, this file is a drop-in replacement for
 * `<RefreshRouteOnSave refresh={router.refresh} serverURL={…} />` and nothing else in the
 * app changes.
 *
 * ---------------------------------------------------------------------------
 * NOTES
 * ---------------------------------------------------------------------------
 *   * **The origin check is the security boundary.** Any page can `postMessage` into an
 *     iframe it owns; without `event.origin === origin` this would refresh on a stranger's
 *     say-so. The admin panel and the frontend are the same Next app, so the iframe's own
 *     origin is the right value and `window.location.origin` is the whole derivation.
 *   * **Rendered only when draft mode is on** (see `layout.tsx`), so it is never in the
 *     public bundle's render tree.
 *   * **Client-side live preview (`useLivePreview`) was not chosen.** It updates without
 *     saving, but only by turning the previewed subtree into a client component fed by
 *     props — a second rendering path parallel to the server one, for every block. Wrong
 *     trade here.
 */
export function LivePreviewListener() {
  const router = useRouter()
  const hasSentReady = useRef(false)

  useEffect(() => {
    const { origin } = window.location

    const onMessage = (event: MessageEvent): void => {
      if (
        event.origin === origin &&
        event.data &&
        typeof event.data === 'object' &&
        'type' in event.data &&
        event.data.type === 'payload-document-event'
      ) {
        router.refresh()
      }
    }

    window.addEventListener('message', onMessage)

    // Once per mount. `useEffect` runs twice under React Strict Mode in development, and
    // Payload only needs to be told the frame exists once.
    if (!hasSentReady.current) {
      hasSentReady.current = true

      // `opener` covers the pop-out preview window, `parent` the inline iframe.
      const host = window.opener ?? window.parent

      host?.postMessage({ ready: true, type: 'payload-live-preview' }, origin)

      // Upstream refreshes immediately after announcing readiness, and it is kept: the
      // frame's first paint predates the handshake, so anything saved between the request
      // and the listener mounting would otherwise sit stale until the next save.
      router.refresh()
    }

    return () => window.removeEventListener('message', onMessage)
  }, [router])

  return null
}
