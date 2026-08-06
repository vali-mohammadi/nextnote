import { getPayload } from 'payload'
import config from '../../src/payload.config.js'

/**
 * A dedicated login for the e2e suite, created in `beforeAll` and removed in `afterAll`.
 *
 * Deliberately NOT the seeded admin (`dev@payloadcms.com`): this helper's scaffold-era
 * version deleted and recreated that account, which changed its password mid-run and
 * left the database one user short afterwards — `pnpm verify:seed` counts exactly four
 * user rows. A throwaway address keeps the canonical seed untouched.
 */
export const testUser = {
  email: 'e2e-admin@example.com',
  password: 'e2e-halyard',
}

/**
 * Creates the e2e test user through the Payload local API, connecting straight to the
 * same SQLite file the dev server holds open (`busyTimeout` in payload.config.ts is what
 * makes that second connection wait instead of failing with SQLITE_BUSY).
 */
export async function seedTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  // Delete any leftover from an aborted previous run, then create fresh.
  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })

  await payload.create({
    collection: 'users',
    data: testUser,
  })
}

/**
 * Removes the e2e test user, restoring the canonical four seeded logins.
 */
export async function cleanupTestUser(): Promise<void> {
  const payload = await getPayload({ config })

  await payload.delete({
    collection: 'users',
    where: {
      email: {
        equals: testUser.email,
      },
    },
  })
}
