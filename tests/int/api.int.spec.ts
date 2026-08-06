import { getPayload, Payload } from 'payload'
import config from '@/payload.config'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let payload: Payload

/**
 * Integration smoke tests against the Payload local API — straight onto the SQLite
 * database, no HTTP server involved.
 *
 * This file shipped with the scaffold and had never actually run; its single assertion
 * (`users` is defined) was vacuous. It now checks the seeded state and the one access
 * rule the local API can meaningfully exercise. Requires `pnpm seed` first.
 */
describe('Payload local API', () => {
  beforeAll(async () => {
    const payloadConfig = await config
    payload = await getPayload({ config: payloadConfig })
  })

  afterAll(async () => {
    await payload.destroy()
  })

  it('serves the four seeded pages', async () => {
    const pages = await payload.find({ collection: 'pages', limit: 10, sort: 'slug' })

    expect(pages.totalDocs).toBe(4)
    expect(pages.docs.map((page) => page.slug)).toEqual(['about', 'contact', 'home', 'services'])
  })

  it('holds exactly the four seeded logins', async () => {
    const users = await payload.count({ collection: 'users' })

    expect(users.totalDocs).toBe(4)
  })

  it('hides users from anonymous readers', async () => {
    // `overrideAccess: false` with no user makes the local API behave like an anonymous
    // REST call. Payload may answer with an empty page or a Forbidden error — both count
    // as closed, and either way no rows leak.
    const visible = await payload
      .find({ collection: 'users', limit: 1, overrideAccess: false })
      .then((result) => result.totalDocs)
      .catch(() => 0)

    expect(visible).toBe(0)
  })
})
