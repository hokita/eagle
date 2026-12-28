import { test, expect, type Locator } from '@playwright/test'
import { signInAndGetSentence } from './helpers'

const ACCENT = 'rgb(29, 78, 216)'

interface Rendered {
  text: string
  background: string
  ratio: number
}

function rendered(locator: Locator): Promise<Rendered> {
  return locator.evaluate(element => {
    type Rgba = [number, number, number, number]
    const parse = (value: string): Rgba => {
      const numbers = (value.match(/[\d.]+/g) ?? []).map(Number)
      const isUnit = value.startsWith('color(')
      const [r, g, b] = numbers.slice(0, 3).map(n => (isUnit ? n * 255 : n))
      return [r, g, b, numbers[3] ?? 1]
    }
    const over = (top: Rgba, bottom: Rgba, alpha: number): Rgba => [
      top[0] * alpha + bottom[0] * (1 - alpha),
      top[1] * alpha + bottom[1] * (1 - alpha),
      top[2] * alpha + bottom[2] * (1 - alpha),
      1,
    ]
    const opacityFrom = (node: Element | null): number => {
      let product = 1
      for (let current = node; current; current = current.parentElement) {
        product *= Number(getComputedStyle(current).opacity)
      }
      return product
    }
    const luminance = ([r, g, b]: Rgba) => {
      const channel = (c: number) => {
        const s = c / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }
    const white: Rgba = [255, 255, 255, 1]

    let backgroundElement: Element | null = element
    while (backgroundElement && parse(getComputedStyle(backgroundElement).backgroundColor)[3] === 0) {
      backgroundElement = backgroundElement.parentElement
    }
    const ownBackground = backgroundElement ? parse(getComputedStyle(backgroundElement).backgroundColor) : white
    const background = over(ownBackground, white, ownBackground[3] * opacityFrom(backgroundElement))
    const ownText = parse(getComputedStyle(element).color)
    const text = over(ownText, background, ownText[3] * opacityFrom(element))

    const [light, dark] = [luminance(text), luminance(background)].sort((a, b) => b - a)
    const css = ([r, g, b]: Rgba) => `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
    return { text: css(text), background: css(background), ratio: (light + 0.05) / (dark + 0.05) }
  })
}

test('Check translation is the blue primary button', async ({ page }) => {
  await signInAndGetSentence(page)

  await page.getByLabel('Your English translation').fill('It is raining today.')

  const button = page.getByRole('button', { name: 'Check translation' })
  await expect.poll(async () => (await rendered(button)).background).toBe(ACCENT)
  expect((await rendered(button)).ratio).toBeGreaterThanOrEqual(4.5)
})

test('a disabled Check translation stays readable', async ({ page }) => {
  await signInAndGetSentence(page)

  const button = page.getByRole('button', { name: 'Check translation' })
  await expect(button).toBeDisabled()

  expect((await rendered(button)).ratio).toBeGreaterThanOrEqual(4.5)
})

test('the current nav item is in the accent colour', async ({ page }) => {
  await signInAndGetSentence(page)

  const current = await rendered(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Translate' }))
  expect(current.text).toBe(ACCENT)
  expect(current.ratio).toBeGreaterThanOrEqual(4.5)
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the current tab is in the accent colour', async ({ page }) => {
    await signInAndGetSentence(page)

    const current = await rendered(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Translate' }))
    expect(current.text).toBe(ACCENT)
    expect(current.ratio).toBeGreaterThanOrEqual(4.5)
  })
})
