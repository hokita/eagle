import { test, expect, type Page } from '@playwright/test'
import { boxOf, signInAndGetSentence } from './helpers'

async function answerWrongly(page: Page) {
  await signInAndGetSentence(page)
  await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
  await page.getByRole('button', { name: 'Check translation' }).click()
  await expect(page.getByText(/^Not quite/)).toBeVisible()
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the correction appears beside the answer, not below it', async ({ page }) => {
    await answerWrongly(page)

    const answer = await boxOf(page.getByLabel('Your English translation'))
    const verdict = await boxOf(page.getByText(/^Not quite/))
    expect(verdict.x).toBeGreaterThanOrEqual(answer.x + answer.width)
    expect(verdict.y).toBeLessThan(answer.y + answer.height)
  })

  test('Next sentence is on screen without scrolling after a wrong answer', async ({ page }) => {
    await answerWrongly(page)

    const next = await boxOf(page.getByRole('button', { name: 'Next sentence' }))
    expect(next.y + next.height).toBeLessThanOrEqual(800)
  })
})

test.describe('tablet', () => {
  test.use({ viewport: { width: 820, height: 1000 } })

  test('the correction follows the answer in one column', async ({ page }) => {
    await answerWrongly(page)

    const answer = await boxOf(page.getByLabel('Your English translation'))
    const verdict = await boxOf(page.getByText(/^Not quite/))
    expect(verdict.y).toBeGreaterThanOrEqual(answer.y + answer.height)
  })
})
