import { expect, test } from '@playwright/test'

// Real browser check against the served game: the page loads and renders without uncaught errors. This is the
// entry point every later parity scenario builds on. It does not prove any parity behavior by itself.
test('served game loads and renders with no uncaught page errors', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/', { waitUntil: 'load' })
  await page.waitForTimeout(3000)

  await expect(page.locator('body')).toBeVisible()
  expect(pageErrors).toEqual([])
})
