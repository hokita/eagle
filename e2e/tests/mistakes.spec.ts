import { test, expect, type Page } from '@playwright/test'
import { boxOf, signInAndGetSentence } from './helpers'

test('an incorrect answer shows up on the mistakes page', async ({ page }) => {
  const sentence = await signInAndGetSentence(page)

  await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
  await page.getByRole('button', { name: 'Check translation' }).click()
  await expect(page.getByText(/^Not quite/)).toBeVisible()

  await page.getByRole('link', { name: 'Mistakes' }).click()
  await expect(page.getByRole('heading', { name: /^\d+ sentences? to review$/ })).toBeVisible()
  await expect(page.getByText(sentence.japanese)).toBeVisible()
  await expect(page.getByText(sentence.english)).toBeVisible()
  await expect(page.getByText('This is definitely the wrong answer').first()).toBeVisible()

  await page.getByRole('link', { name: 'Eagle' }).click()
  await expect(page.getByRole('heading', { name: 'Eagle' })).toBeVisible()
})

async function openMistakesWithOne(page: Page) {
  const sentence = await signInAndGetSentence(page)
  await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
  await page.getByRole('button', { name: 'Check translation' }).click()
  await expect(page.getByText(/^Not quite/)).toBeVisible()
  await page.getByRole('link', { name: 'Mistakes' }).click()
  await expect(page.getByRole('heading', { name: /^\d+ sentences? to review$/ })).toBeVisible()
  return sentence
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('each mistake reads across one row: sentence, correct answer, your answers', async ({ page }) => {
    const sentence = await openMistakesWithOne(page)
    const japanese = await boxOf(page.getByRole('cell', { name: sentence.japanese }))
    const correct = await boxOf(page.getByRole('cell', { name: sentence.english }))
    expect(correct.x).toBeGreaterThanOrEqual(japanese.x + japanese.width)
    expect(correct.y).toBe(japanese.y)
  })
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('each mistake stacks the correct answer under its sentence', async ({ page }) => {
    const sentence = await openMistakesWithOne(page)
    const japanese = await boxOf(page.getByText(sentence.japanese))
    const correct = await boxOf(page.getByText(sentence.english))
    expect(correct.y).toBeGreaterThanOrEqual(japanese.y + japanese.height)
  })
})
