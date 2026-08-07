/**
 * Asking the Vercel Blob store what is actually in it.
 *
 * ============================================================================
 * WHY THIS FILE EXISTS
 * ============================================================================
 *
 * The seed used to end by logging `media: 18 objects in Vercel Blob` — a number
 * it got from `payload.count({ collection: 'media' })`, which is a **database
 * row count**. It said 18 while the store held **one**. Seventeen images 404'd
 * on the live site and nothing in the seed's output suggested anything was
 * wrong. A self-check that reads a different system from the one it names is
 * worse than no self-check, because it is believed.
 *
 * So: this asks the store, over the store's own API.
 *
 * ============================================================================
 * WHY IT LISTS THE STORE RATHER THAN FETCHING EACH OBJECT'S URL
 * ============================================================================
 *
 * Fetching every `media` row's object over its public URL was tried first and
 * abandoned, and the reason is worth writing down because it looks like the
 * more thorough option.
 *
 * A public Blob object is served through Vercel's CDN with `cacheControlMaxAge`
 * — one year, the plugin's default — and the edge is eventually consistent per
 * point of presence. Measured on this store, on one object, immediately after a
 * purge-and-reseed of the same key:
 *
 *     bare URL       x6 → 200 404 200 404 200 200
 *     unique query   x6 → 200 200 200 404 200 404
 *
 * So a per-object GET answers "what did the edge that took this request last
 * see", which is not the question. It flaps in both directions: a **false 404**
 * fails a run that was fine, and — far worse for a gate — a **false 200** can be
 * served from a copy cached before the object was removed (one was observed with
 * `age: 453`). A verification that a stale edge can satisfy is the same class of
 * lie as counting rows and calling them objects.
 *
 * `?cache=0`, the SDK's cache bypass, is not available here: the store is public
 * and the API answers `cache=0 is only available for private stores`.
 *
 * The list endpoint has none of these properties. It is the store's own
 * authoritative index, strongly consistent, and it answers for every object in
 * one request instead of eighteen. Size comes back with it, which preserves the
 * one thing per-object fetching was buying — see `probeBlobObjects`.
 *
 * Whether the bytes are *servable to the public right now* is a CDN-warmth
 * question, not a seed-correctness question, and it belongs to QA against the
 * deployed site.
 *
 * ============================================================================
 * WHY THE API IS CALLED WITH `fetch` AND NOT `@vercel/blob`
 * ============================================================================
 *
 * `@vercel/blob` is a transitive dependency of `@payloadcms/storage-vercel-blob`,
 * not one this project declares. Importing it from application code would be a
 * phantom dependency that a future pnpm hoisting change could break, and adding
 * it to `package.json` to satisfy a self-check is a poor trade.
 *
 * The two constants below are therefore lifted from the installed SDK
 * (`@vercel/blob@2.3.1/dist/chunk-*.cjs`) and are the whole of the coupling:
 *
 *     var defaultVercelBlobApiUrl = 'https://vercel.com/api/blob'
 *     var BLOB_API_VERSION = 12
 *
 * If the store ever answers something this file cannot parse, it throws rather
 * than returning an empty listing — an unparseable response must not read as
 * "no objects found", which would turn a broken check into a passing one.
 */

const BLOB_API_URL = 'https://vercel.com/api/blob'
const BLOB_API_VERSION = '12'

/** One media row, reduced to the two fields the store can be asked about. */
export type MediaRow = { filename?: null | string; filesize?: null | number }

export type BlobProbe = {
  /** Size the store reports, or `null` when there is no such object. */
  bytes: null | number
  filename: string
  /** `true` only when the object exists AND its size matches the row. */
  ok: boolean
  reason: string
}

/** `true` when the Vercel Blob plugin is live, i.e. there is a store to ask. */
export function blobStoreConfigured(): boolean {
  return /^vercel_blob_rw_[a-z\d]+_[a-z\d]+$/i.test(process.env.BLOB_READ_WRITE_TOKEN ?? '')
}

/** One object in the store. */
type StoredObject = { pathname: string; size: number }

function parsePage(payload: unknown): { cursor: string | undefined; objects: StoredObject[] } {
  if (typeof payload !== 'object' || payload === null || !('blobs' in payload)) {
    throw new Error('Vercel Blob list response has no `blobs` array.')
  }

  const { blobs, cursor, hasMore } = payload as {
    blobs: unknown
    cursor?: unknown
    hasMore?: unknown
  }

  if (!Array.isArray(blobs)) {
    throw new Error('Vercel Blob list response `blobs` is not an array.')
  }

  const objects = blobs.map((blob): StoredObject => {
    if (
      typeof blob !== 'object' ||
      blob === null ||
      !('pathname' in blob) ||
      typeof blob.pathname !== 'string' ||
      !('size' in blob) ||
      typeof blob.size !== 'number'
    ) {
      throw new Error('Vercel Blob list response contains an entry without a pathname and size.')
    }

    return { pathname: blob.pathname, size: blob.size }
  })

  return {
    cursor: hasMore === true && typeof cursor === 'string' ? cursor : undefined,
    objects,
  }
}

/**
 * Every object in the store, following pagination to the end.
 *
 * Throws on a non-2xx or an unrecognised body. Silence is the failure mode this
 * whole file exists to prevent, so there is no "return what we got" path.
 */
export async function listBlobStore(): Promise<StoredObject[]> {
  const token = process.env.BLOB_READ_WRITE_TOKEN

  if (!token) {
    throw new Error('BLOB_READ_WRITE_TOKEN is not set, so the Blob store cannot be listed.')
  }

  const objects: StoredObject[] = []
  let cursor: string | undefined

  do {
    const query = new URLSearchParams({ limit: '1000' })

    if (cursor) {
      query.set('cursor', cursor)
    }

    const response = await fetch(`${BLOB_API_URL}?${query.toString()}`, {
      headers: { authorization: `Bearer ${token}`, 'x-api-version': BLOB_API_VERSION },
    })

    if (!response.ok) {
      throw new Error(`Vercel Blob list failed: HTTP ${response.status} ${response.statusText}`)
    }

    const page = parsePage(await response.json())

    objects.push(...page.objects)
    cursor = page.cursor
  } while (cursor)

  return objects
}

/**
 * Match every media row against the store's listing.
 *
 * Size is compared, not merely existence. That is deliberate: the aliasing bug
 * documented in `index.ts` had a sibling failure mode in which the plugin's
 * set-once `_payloadCloudStorage` cache re-uploaded the *first* file's bytes
 * under every later filename. Every object would have existed; every one after
 * the first would have been wrong. The eighteen generated SVGs differ in
 * length, so a size check is a cheap discriminator for that, and it comes back
 * in the listing for free.
 */
export async function probeBlobObjects(rows: MediaRow[]): Promise<BlobProbe[]> {
  const stored = new Map((await listBlobStore()).map((object) => [object.pathname, object.size]))

  return rows.map((row): BlobProbe => {
    const filename = row.filename ?? ''

    if (!filename) {
      return { bytes: null, filename: '(row has no filename)', ok: false, reason: 'row has no filename' }
    }

    const bytes = stored.get(filename)

    if (bytes === undefined) {
      return { bytes: null, filename, ok: false, reason: 'no such object in the store' }
    }

    const expected = row.filesize ?? bytes

    return {
      bytes,
      filename,
      ok: bytes === expected,
      reason: bytes === expected ? 'ok' : `store has ${bytes} bytes, row says ${expected}`,
    }
  })
}
