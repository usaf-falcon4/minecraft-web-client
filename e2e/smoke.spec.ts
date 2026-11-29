import { test } from '@playwright/test'
import { openApp, waitForWorld } from './shared'

test('Loads & renders singleplayer', async ({ page }) => {
  await openApp(page, '/?singleplayer=1', { flatSingleplayerWorld: true })
  await waitForWorld(page)
})

test('Loads & renders singleplayer from a seed link', async ({ page }) => {
  // The noise generator does far more work than the flat worlds above: 20-30 s on a fast idle machine, over 60 s on a busy one.
  test.setTimeout(200_000)
  await openApp(page, '/?singleplayer=1&seed=abc', { changedSettings: { renderDistance: 2 } })
  await waitForWorld(page, 180_000)
})

test('Loads & renders zip world', async ({ page }) => {
  await openApp(page)
  // shift+click opens the zip / folder picker; the file input is filled directly
  const fileChooser = page.waitForEvent('filechooser')
  await page.locator('[data-test-id="select-file-folder"]').click({ modifiers: ['Shift'] })
  await (await fileChooser).setFiles('e2e/superflat.zip')
  // the world screen describes it first (read only by default)
  await page.getByText('superflat.zip (zip)').waitFor()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await waitForWorld(page)
})
