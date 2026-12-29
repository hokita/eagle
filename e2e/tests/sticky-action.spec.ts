import { test, expect, type Locator, type Page } from '@playwright/test'
import { boxOf, signInAndGetSentence } from './helpers'

test.use({ viewport: { width: 390, height: 844 } })

test('the action row sits right below the content when it fits the viewport', async ({ page }) => {
  await signInAndGetSentence(page)

  const checkButton = page.getByRole('button', { name: 'Check translation' })
  await checkButton.waitFor()

  const gap = await checkButton.evaluate(button => {
    const actionRow = button.parentElement as HTMLElement
    const content = actionRow.previousElementSibling as HTMLElement
    return actionRow.getBoundingClientRect().top - content.getBoundingClientRect().bottom
  })
  expect(gap).toBeGreaterThanOrEqual(0)
  expect(gap).toBeLessThanOrEqual(16)
})

test('the action row stays reachable when review content overflows the viewport', async ({ page }) => {
  await signInAndGetSentence(page)

  await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
  await page.getByRole('button', { name: 'Check translation' }).click()
  await expect(page.getByText(/^Not quite/)).toBeVisible()

  const nextButton = page.getByRole('button', { name: 'Next sentence' })
  await nextButton.waitFor()

  await nextButton.evaluate(button => {
    const actionRow = button.parentElement?.parentElement as HTMLElement | null
    const content = actionRow?.previousElementSibling as HTMLElement | null
    if (!content) throw new Error('could not locate the content container to overflow')
    const spacer = document.createElement('div')
    spacer.style.height = '2600px'
    spacer.setAttribute('data-testid', 'e2e-overflow-spacer')
    content.appendChild(spacer)
  })

  const actionRowPosition = await nextButton.evaluate(button => {
    const actionRow = button.parentElement?.parentElement as HTMLElement
    return getComputedStyle(actionRow).position
  })
  expect(actionRowPosition).toBe('sticky')

  const { bottom } = await nextButton.evaluate(button => button.getBoundingClientRect())
  const viewportHeight = await page.evaluate(() => window.innerHeight)
  expect(bottom).toBeLessThanOrEqual(viewportHeight)
})

test.describe('a mouse press in a field next to the action row', () => {
  test.use({ viewport: { width: 390, height: 664 } })

  const QUESTION = 'Why does the past tense fit here better than the present tense, and would the present perfect also work in this sentence?'
  const PRESS_OFFSET = { x: 120, y: 10 }

  async function placeFieldTopAbove(field: Locator, y: number) {
    await field.evaluate((node, top) => {
      const main = node.closest('main')
      if (!main) throw new Error('field is not inside main')
      main.scrollTop += node.getBoundingClientRect().top - top
    }, y)
  }

  async function pressAndDragOnePixel(page: Page, field: Locator) {
    const box = await boxOf(field)
    const main = page.getByRole('main')
    const scrollTopBefore = await main.evaluate(node => node.scrollTop)
    await page.mouse.move(box.x + PRESS_OFFSET.x, box.y + PRESS_OFFSET.y)
    await page.mouse.down()
    await page.mouse.move(box.x + PRESS_OFFSET.x + 1, box.y + PRESS_OFFSET.y)
    await page.mouse.up()
    return {
      caret: await field.evaluate(node => (node instanceof HTMLTextAreaElement ? node.selectionStart : -1)),
      scrolled: (await main.evaluate(node => node.scrollTop)) - scrollTopBefore,
    }
  }

  test('keeps the field still and the caret where the press landed', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
    await page.getByRole('button', { name: 'Check translation' }).click()
    await page.getByRole('button', { name: 'Explain' }).click()
    const field = page.getByLabel('Your question about this explanation')
    await field.fill(QUESTION)
    await page.getByRole('main').evaluate(main => {
      const spacer = document.createElement('div')
      spacer.style.height = '1200px'
      main.firstElementChild?.prepend(spacer)
    })
    const actionsTop = (await boxOf(page.getByRole('button', { name: 'Next sentence' }))).y

    await placeFieldTopAbove(field, actionsTop - 300)
    const clear = await pressAndDragOnePixel(page, field)
    await field.blur()
    await placeFieldTopAbove(field, actionsTop - 30)
    const nextToTheBar = await pressAndDragOnePixel(page, field)

    expect(nextToTheBar.scrolled).toBe(0)
    expect(nextToTheBar.caret).toBe(clear.caret)
  })
})

test('the action row sits above the tab bar', async ({ page }) => {
  await signInAndGetSentence(page)

  await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
  await page.getByRole('button', { name: 'Check translation' }).click()

  const next = await boxOf(page.getByRole('button', { name: 'Next sentence' }))
  const tabs = await boxOf(page.getByRole('navigation', { name: 'Main' }))
  expect(next.y + next.height).toBeLessThanOrEqual(tabs.y)
})
