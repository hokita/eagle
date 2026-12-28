import { test, expect } from '@playwright/test'
import { boxOf, signInAndGetSentence } from './helpers'

test.describe('desktop', () => {
  test('the rail links to history and marks it current', async ({ page }) => {
    await signInAndGetSentence(page)

    const nav = page.getByRole('navigation', { name: 'Main' })
    await nav.getByRole('link', { name: 'History' }).click()

    await expect(page.getByRole('heading', { name: 'Discussion History' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page')
  })

  test('the discussion page leaves the history link to the rail', async ({ page }) => {
    await signInAndGetSentence(page)

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Discussion' }).click()
    await expect(page.getByLabel('Your answer')).toBeVisible()

    await expect(page.getByRole('link', { name: 'History', exact: true })).toHaveCount(1)
  })

  test('the account menu opens inside the viewport', async ({ page }) => {
    await signInAndGetSentence(page)

    await page.getByRole('button', { name: 'Account menu' }).click()

    const menu = await boxOf(page.getByRole('menu'))
    const viewportHeight = await page.evaluate(() => window.innerHeight)
    expect(menu.y).toBeGreaterThanOrEqual(0)
    expect(menu.y + menu.height).toBeLessThanOrEqual(viewportHeight)
  })
})

test.describe('desktop settings', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('settings open as a dialog in the middle of the screen, not docked to its bottom edge', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByRole('button', { name: 'Settings' }).click()

    const dialog = await boxOf(page.getByRole('dialog', { name: 'Settings' }))
    const spaceAbove = dialog.y
    const spaceBelow = 800 - (dialog.y + dialog.height)
    expect(spaceBelow).toBeGreaterThan(16)
    expect(Math.abs(spaceAbove - spaceBelow)).toBeLessThanOrEqual(2)
  })
})

test.describe('tablet', () => {
  test.use({ viewport: { width: 820, height: 1000 } })

  test('the page starts right of the rail', async ({ page }) => {
    const sentence = await signInAndGetSentence(page)

    const nav = await boxOf(page.getByRole('navigation', { name: 'Main' }))
    const main = await boxOf(page.getByRole('main'))
    expect(main.x).toBeGreaterThanOrEqual(nav.x + nav.width)
    await expect(page.getByText(sentence.japanese)).toBeVisible()
  })
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the tab bar shows four tabs and leaves history to the discussion page', async ({ page }) => {
    await signInAndGetSentence(page)

    const nav = page.getByRole('navigation', { name: 'Main' })
    for (const name of ['Translate', 'Discussion', 'Mistakes', 'Phrases']) {
      await expect(nav.getByRole('link', { name })).toBeVisible()
    }
    await expect(nav.getByRole('link', { name: 'History' })).toBeHidden()
  })

  test('the discussion page links to history', async ({ page }) => {
    await signInAndGetSentence(page)

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Discussion' }).click()
    await page.getByRole('main').getByRole('link', { name: 'History' }).click()

    await expect(page.getByRole('heading', { name: 'Discussion History' })).toBeVisible()
  })
})
