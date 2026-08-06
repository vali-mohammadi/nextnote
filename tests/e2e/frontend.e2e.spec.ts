import { test, expect } from '@playwright/test'

/**
 * Smoke test for the block-composed homepage.
 *
 * This file shipped with the scaffold asserting the template's own content
 * (`/Payload Blank Template/` and "Welcome to your new project.") and so would have failed
 * against this project. It now asserts the seeded Halyard homepage instead.
 *
 * Requires a seeded database: `pnpm seed`, then `pnpm test:e2e` (playwright.config.ts
 * starts its own server and provides the baseURL).
 */
test.describe('Frontend', () => {
  test('the homepage renders its seeded blocks', async ({ page }) => {
    await page.goto('/')

    // Comes from the `home` page's SEO tab, not from a hardcoded layout.
    await expect(page).toHaveTitle(/Halyard/)

    // The hero block's heading. Asserted loosely because the heading carries real line
    // breaks and an asterisk-marked accent run that the renderer strips.
    await expect(page.locator('h1').first()).toContainText('You already')

    // Proof the page is genuinely block-composed rather than a static template: content
    // seeded into three different block types is all present on the one route.
    await expect(page.getByText('Positioning', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Ostgard', { exact: false }).first()).toBeVisible()
  })

  test('a missing page returns a real 404', async ({ page }) => {
    const response = await page.goto('/work/does-not-exist')
    expect(response?.status()).toBe(404)
  })
})
