import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

/**
 * `GET /next/preview?path=…&previewSecret=…` — the one door into draft mode.
 *
 * Reached from the admin's Preview button and from the live-preview `iframe`, both of
 * which build this URL through `generatePreviewPath` in `src/collections/paths.ts`. It
 * sets the `__prerender_bypass` cookie and forwards to the requested route, where
 * `pageContext()` picks draft mode up and threads a real `user` into every read.
 *
 * ---------------------------------------------------------------------------
 * TWO GATES, AND ONLY ONE OF THEM IS A CREDENTIAL
 * ---------------------------------------------------------------------------
 *   1. **`PREVIEW_SECRET`** — a cheap rejection before any database work. It is *not* a
 *      strong secret: it travels in the Preview button's `href` and the iframe's `src`,
 *      so every admin user's browser has it. Treat it as a handshake token.
 *   2. **`payload.auth({ headers })`** — the real gate. It reads the `payload-token`
 *      cookie off this request, so draft mode can only be entered by someone who is
 *      actually logged in right now.
 *
 * Both are checked. Neither is sufficient alone, and the secret being weak is exactly why
 * gate 2 exists.
 *
 * ⚠️ Two upstream bugs deliberately not reproduced:
 *
 *   * Payload's **docs** page writes `const user = await payload.auth(...)` and then
 *     `if (!user)`. `auth()` returns an object, so that check can never fire. The real
 *     gate is `authResult.user`, below.
 *   * Payload's **template** validates the redirect target with `path.startsWith('/')`
 *     alone, which happily accepts `//evil.com` — a protocol-relative URL that browsers
 *     resolve to another origin. See `isRelativePath`.
 *
 * ⚠️ This route is the only place in the app that may call `draftMode().enable()`.
 * `enable()`/`disable()` register dynamic access and would opt a page out of static
 * rendering; reading `isEnabled` (what `pageContext()` does) does not. That split is what
 * lets all nine routes stay prerendered while still being previewable.
 */

/**
 * Relative, same-origin paths only.
 *
 * `//host` is protocol-relative and `/\host` is normalised to the same thing by browsers,
 * so both are open redirects dressed as relative paths. Query-string decoding happens
 * before this runs, so `/%5Cevil.com` arrives as `/\evil.com` and is caught too.
 */
const isRelativePath = (path: string): boolean =>
  path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })

  const { searchParams } = new URL(req.url)
  const path = searchParams.get('path')
  const previewSecret = searchParams.get('previewSecret')
  const expectedSecret = process.env.PREVIEW_SECRET

  // Fail closed when the secret was never configured, rather than matching `null === null`
  // and letting an unconfigured deployment hand out draft mode.
  if (!expectedSecret || previewSecret !== expectedSecret) {
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!path) {
    return new Response('Insufficient search params', { status: 400 })
  }

  if (!isRelativePath(path)) {
    return new Response('This endpoint can only be used for relative previews', { status: 400 })
  }

  // `draftMode()` is async — since Next 15, and the back-compat shim for synchronous
  // access is gone in 16.
  const draft = await draftMode()

  let user: Awaited<ReturnType<typeof payload.auth>>['user'] = null

  try {
    user = (await payload.auth({ headers: req.headers })).user
  } catch (err) {
    payload.logger.error({ err }, 'Error verifying the session for draft preview')
    // Clear any stale bypass cookie rather than leaving one live next to a dead session.
    draft.disable()

    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!user) {
    draft.disable()

    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  draft.enable()

  // `redirect()` works by throwing, so it must be the last statement and must never sit
  // inside the `try` above.
  redirect(path)
}
