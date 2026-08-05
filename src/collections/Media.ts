import type { CollectionConfig } from 'payload'

import { anyone, authenticated } from '../access'
import { revalidateMedia, revalidateMediaDelete } from '../hooks/revalidate'

/**
 * TODO: Vercel Blob storage (not wired — local disk is deliberate for this POC).
 *
 * Uploads currently go to the local filesystem, which does not survive on Vercel's
 * ephemeral serverless filesystem. To swap in Vercel Blob:
 *
 *   1. pnpm add @payloadcms/storage-vercel-blob
 *
 *   2. Add the plugin in src/payload.config.ts (NOT here — it is a config-level
 *      plugin that rewrites this collection):
 *
 *        import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
 *
 *        plugins: [
 *          vercelBlobStorage({
 *            enabled: true,                     // optional, defaults to true
 *            collections: { media: true },      // must match this collection's slug
 *            token: process.env.BLOB_READ_WRITE_TOKEN,
 *            clientUploads: true,               // see (4) — required on Vercel
 *          }),
 *        ]
 *
 *   3. Set BLOB_READ_WRITE_TOKEN. Vercel adds it automatically once a Blob store is
 *      connected to the project. Leave it unset locally and the plugin disables
 *      itself and falls back to local disk, so this file needs no conditional logic
 *      and there is no `if (process.env.VERCEL)` fork anywhere. Do NOT set
 *      `disableLocalStorage` here — the plugin sets it to true itself for every
 *      collection listed above.
 *
 *   4. clientUploads: true is not optional on Vercel. A Vercel Function's request
 *      body is capped at 4.5 MB (413 FUNCTION_PAYLOAD_TOO_LARGE), so any upload over
 *      that fails before Payload sees it. With clientUploads the admin panel PUTs the
 *      file straight from the browser to Blob and only sends Payload the metadata,
 *      so the cap never applies. imageSizes still run server-side afterwards, because
 *      the plugin re-fetches the uploaded object and rehydrates req.file — so sharp
 *      resizing is unaffected by the switch. The token-minting route it registers
 *      defaults to "any logged-in Payload user"; narrow it with
 *      `clientUploads: { access: ({ req, collectionSlug }) => ... }` if this
 *      collection's create access ever becomes stricter than that.
 *
 * Docs: https://payloadcms.com/docs/upload/storage-adapters#vercel-blob-storage
 *       https://vercel.com/docs/vercel-blob/client-upload
 */
export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: 'Media item',
    plural: 'Media',
  },
  admin: {
    useAsTitle: 'alt',
    defaultColumns: ['filename', 'alt', 'mimeType', 'updatedAt'],
  },
  // Revalidation fires on UPDATE and DELETE, never on create: a just-uploaded file is
  // referenced by nothing, so no rendered page can be stale because of it. A replaced
  // file keeps its /api/media/file/<name> URL and changed alt text renders wherever the
  // image does, so an update can affect any page — hence site-wide.
  hooks: {
    afterChange: [revalidateMedia],
    afterDelete: [revalidateMediaDelete],
  },
  // Read must stay open — every image on the public site is served through
  // /api/media/file/<filename>, which is governed by this rule.
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      admin: {
        description: 'Describe the image for screen readers. Required.',
      },
    },
  ],
  // `upload: true` is the entire local-disk setup — the SQLite adapter needs nothing.
  // Files land in <process cwd>/media (already gitignored), NOT src/media, whatever the
  // docs' "relative to the directory that contains your config" implies.
  // No `imageSizes` on purpose: the seeded placeholders are SVG gradients, and sharp
  // would have to rasterise them to generate derivatives.
  upload: true,
}
