import { test, expect, Page } from '@playwright/test'
import { login } from '../helpers/login'
import { seedTestUser, cleanupTestUser, testUser } from '../helpers/seedUser'

/**
 * Smoke tests for the Payload admin panel.
 *
 * This file shipped with the scaffold and had never actually run. Its navigation flow
 * (dashboard → list view → create view) was sound and is kept, but the assertions now
 * check this project's admin — its collections and seeded content — rather than
 * whatever any blank Payload install would render.
 *
 * Requires a seeded database: `pnpm seed`, then `pnpm test:e2e` (playwright.config.ts
 * starts its own server). The suite logs in as a throwaway user created in
 * `beforeAll`, not as the seeded admin — see tests/helpers/seedUser.ts.
 */
test.describe('Admin Panel', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    await seedTestUser()

    const context = await browser.newContext()
    page = await context.newPage()

    await login({ page, user: testUser })
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('dashboard lists this project’s collections', async () => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin$/)

    // Collections that exist only in this project's payload.config.ts — a blank
    // scaffold (Users + Media only) would fail both.
    await expect(page.getByRole('link', { name: 'Case Studies' }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Enquiries' }).first()).toBeVisible()
  })

  test('pages list view shows the four seeded pages', async () => {
    await page.goto('/admin/collections/pages')
    await expect(page.locator('h1', { hasText: 'Pages' }).first()).toBeVisible()

    for (const title of ['Home', 'About', 'Services', 'Contact']) {
      await expect(page.getByRole('link', { name: title }).first()).toBeVisible()
    }
  })

  test('users create view renders the auth fields', async () => {
    await page.goto('/admin/collections/users/create')
    await expect(page).toHaveURL(/\/admin\/collections\/users\/create$/)

    await expect(page.locator('input[name="email"]')).toBeVisible()
    await expect(page.locator('input[name="password"]')).toBeVisible()
  })
})
