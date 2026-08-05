import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'

/**
 * `GET /next/exit-preview` — clears `__prerender_bypass` and drops back to the published
 * site.
 *
 * ⚠️ **Trigger this from a `<form>`, never a `<Link>`.** Next prefetches `<Link>` on
 * hover and on viewport entry, which would fire this handler and clear the cookie *before*
 * the editor clicked — draft mode would appear to switch itself off at random. Forms are
 * never prefetched, whatever their method. `PreviewBanner` is a form for this reason and
 * this reason only.
 *
 * It takes **no redirect target**. Returning the editor to the exact page they were on
 * would mean accepting a path from the query string, i.e. re-opening the open-redirect
 * surface that `/next/preview` has to defend against — for a convenience worth much less
 * than the check is worth. `/` is a fine landing place, and it is the published homepage,
 * which is the thing they were trying to see.
 *
 * `GET` (rather than the more semantically correct `POST`) so it stays trivially
 * `curl`-able for verification, matching the upstream template.
 */
export async function GET(): Promise<Response> {
  const draft = await draftMode()

  draft.disable()

  redirect('/')
}
