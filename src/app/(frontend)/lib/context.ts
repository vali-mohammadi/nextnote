import configPromise from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { getPayload, type Payload, type TypedUser } from 'payload'

/**
 * Who is asking, and what they may see. Built once per route render and threaded into
 * every read in `queries.ts` and into `<RenderBlocks draft user>`.
 *
 * The three fields exist together because they are only ever correct together: `draft`
 * without `user` shows an anonymous visitor unpublished content, and `user` without
 * `overrideAccess: false` at the call site is inert. See
 * `src/access/publishedOrAuthenticated.ts`.
 */
export type FrontendContext = {
  /** From `draftMode()`. Passed to `find`/`findByID` as `draft`, never as `overrideAccess`. */
  draft: boolean
  payload: Payload
  /** From `payload.auth({ headers })`, and `null` for the whole of the public internet. */
  user: null | TypedUser
}

const client = async (): Promise<Payload> => getPayload({ config: configPromise })

/**
 * The context for a page render.
 *
 * ---------------------------------------------------------------------------
 * WHY `await headers()` IS INSIDE THE `if` — do not lift it out
 * ---------------------------------------------------------------------------
 * `headers()` is a Dynamic API: touching it anywhere a route can reach makes that route
 * render per request, which would silently convert all nine routes from prerendered to
 * dynamic and take on-demand revalidation (ticket 14) with it. `draftMode()` is NOT a
 * Dynamic API in this sense — Next special-cases it, so reading `isEnabled` keeps the
 * route static and simply reports `false` during the prerender. Confirmed here by the
 * build output, not assumed: every route is still `○`/`●` with this call in place.
 *
 * So authentication happens only on the branch that is already dynamic by definition:
 * a draft preview arrives with the `__prerender_bypass` cookie, which is what took the
 * request off the static path in the first place.
 *
 * ⚠️ And the authentication is the point of the branch. `draft: true` alone would ask
 * Payload for unpublished documents; it is `overrideAccess: false` **plus this user**
 * that decides whether it gets them. Never `overrideAccess: draft` — that would make
 * the unsigned `__prerender_bypass` cookie a master key over all access control.
 */
export async function pageContext(): Promise<FrontendContext> {
  const payload = await client()
  const { isEnabled: draft } = await draftMode()

  if (!draft) {
    return { draft: false, payload, user: null }
  }

  // Importing `headers` is free; CALLING it is what would go dynamic, so the call — and
  // only the call — lives on this branch.
  const { user } = await payload.auth({ headers: await headers() })

  return { draft: true, payload, user: user ?? null }
}

/**
 * The context for `generateStaticParams` and any other build-time read: strictly
 * anonymous, because a prerendered path list must contain published documents only.
 *
 * There is no request here, so there is nothing to authenticate against — which is also
 * why this must not call `pageContext()`: `draftMode()` outside a request throws.
 */
export async function buildContext(): Promise<FrontendContext> {
  return { draft: false, payload: await client(), user: null }
}
