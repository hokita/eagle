import { test, expect, type Locator, type Page } from '@playwright/test'
import { boxOf, signInAndGetSentence } from './helpers'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')
const RING_OUTSIDE = 6
const RING_INSIDE = 4
const SAMPLED_SPAN = { from: 0.2, to: 0.8 }
const DRAWN_SHARE = 0.9
const SIDES = ['top', 'right', 'bottom', 'left'] as const

type Side = (typeof SIDES)[number]

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface PixelRect {
  x0: number
  y0: number
  x1: number
  y1: number
}

function ringBand(side: Side, box: Box, scale: number): PixelRect[] {
  const px = (css: number) => Math.round(css * scale)
  const edge = {
    top: px(box.y),
    bottom: px(box.y + box.height),
    left: px(box.x),
    right: px(box.x + box.width),
  }
  const [outside, inside] = [px(RING_OUTSIDE), px(RING_INSIDE)]
  const horizontal = side === 'top' || side === 'bottom'
  const start = horizontal ? box.x + box.width * SAMPLED_SPAN.from : box.y + box.height * SAMPLED_SPAN.from
  const end = horizontal ? box.x + box.width * SAMPLED_SPAN.to : box.y + box.height * SAMPLED_SPAN.to
  const across =
    side === 'top' || side === 'left' ? [edge[side] - outside, edge[side] + inside] : [edge[side] - inside, edge[side] + outside]
  const lines: PixelRect[] = []
  for (let line = px(start); line <= px(end); line++) {
    lines.push(
      horizontal
        ? { x0: line, x1: line + 1, y0: across[0], y1: across[1] }
        : { x0: across[0], x1: across[1], y0: line, y1: line + 1 }
    )
  }
  return lines
}

function changedShares(page: Page, focused: Buffer, blurred: Buffer, bands: PixelRect[][]): Promise<number[]> {
  return page.evaluate(
    async ({ focusedPng, blurredPng, bands }) => {
      const pixels = async (png: string) => {
        const image = new Image()
        image.src = `data:image/png;base64,${png}`
        await image.decode()
        const canvas = new OffscreenCanvas(image.width, image.height)
        const context = canvas.getContext('2d')
        if (!context) throw new Error('no 2d context')
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, image.width, image.height)
      }
      const [on, off] = await Promise.all([pixels(focusedPng), pixels(blurredPng)])
      const differs = (x: number, y: number) => {
        if (x < 0 || y < 0 || x >= on.width || y >= on.height) return false
        const i = (y * on.width + x) * 4
        return [0, 1, 2].some(channel => on.data[i + channel] !== off.data[i + channel])
      }
      const lineChanged = ({ x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }) => {
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (differs(x, y)) return true
        return false
      }
      return bands.map(lines => lines.filter(lineChanged).length / lines.length)
    },
    { focusedPng: focused.toString('base64'), blurredPng: blurred.toString('base64'), bands }
  )
}

async function focusVisibly(element: Locator) {
  await element.evaluate(node => {
    if (!(node instanceof HTMLElement)) throw new Error('not an HTMLElement')
    node.blur()
    node.focus({ focusVisible: true })
  })
  await expect(element).toBeFocused()
  expect(await element.evaluate(node => node.matches(':focus-visible'))).toBe(true)
}

function drawsAppRing(element: Locator): Promise<boolean> {
  return element.evaluate(node => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--ring)'
    document.body.append(probe)
    const ringColor = getComputedStyle(probe).color
    probe.remove()
    const ringHolder = node.closest('label') ?? node
    return getComputedStyle(node).outlineStyle === 'none' && getComputedStyle(ringHolder).boxShadow.includes(ringColor)
  })
}

async function missingSides(page: Page, element: Locator): Promise<{ missing: Side[]; focused: Buffer }> {
  await focusVisibly(element)
  const box = await element.boundingBox()
  if (!box) throw new Error('focused element has no box')
  const focused = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  await element.blur()
  const blurred = await page.screenshot({ animations: 'disabled', caret: 'hide' })
  const scale = await page.evaluate(() => window.devicePixelRatio)
  const shares = await changedShares(page, focused, blurred, SIDES.map(side => ringBand(side, box, scale)))
  return { missing: SIDES.filter((_, i) => shares[i] < DRAWN_SHARE), focused }
}

function nameOf(element: Locator): Promise<string> {
  return element.evaluate(node => {
    const label = node.getAttribute('aria-label') || node.textContent?.trim() || node.getAttribute('placeholder')
    return `${node.tagName.toLowerCase()} "${(label || '').slice(0, 40)}"`
  })
}

async function ringProblems(page: Page, element: Locator): Promise<string[]> {
  const { missing, focused } = await missingSides(page, element)
  await focusVisibly(element)
  const problems = [
    ...(missing.length > 0 ? [`missing ${missing.join(', ')}`] : []),
    ...((await drawsAppRing(element)) ? [] : ['shows the browser outline instead of the app ring']),
  ]
  await element.blur()
  if (problems.length > 0) {
    await test.info().attach(`${await nameOf(element)} focused`, { body: focused, contentType: 'image/png' })
  }
  return problems
}

async function badRings(page: Page, scope: Locator): Promise<string[]> {
  const bad: string[] = []
  for (const element of await scope.locator(FOCUSABLE).filter({ visible: true }).all()) {
    const problems = await ringProblems(page, element)
    if (problems.length > 0) bad.push(`${await nameOf(element)} ${problems.join('; ')}`)
  }
  return bad
}

async function openNav(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
}

async function finishDiscussion(page: Page) {
  await openNav(page, 'Discussion')
  for (const answer of ['I think companies.', 'Because they pollute more.', 'They can change.']) {
    await page.getByLabel('Your answer').fill(answer)
    await page.getByRole('button', { name: 'Send' }).click()
  }
  await page.getByLabel('Japanese reflection').fill('制度そのものを変える必要があると思う。')
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('link', { name: 'View history' })).toBeVisible()
}

test.describe('every focus shows the app ring on all four edges', () => {
  test('translate', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByLabel('Your English translation').fill('It is raining today.')
    expect(await badRings(page, page.locator('body'))).toEqual([])
  })

  test('translate review', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
    await page.getByRole('button', { name: 'Check translation' }).click()
    await page.getByRole('button', { name: 'Explain' }).click()
    await expect(page.getByLabel('Your question about this explanation')).toBeVisible()
    expect(await badRings(page, page.getByRole('main'))).toEqual([])
  })

  test('discussion', async ({ page }) => {
    await signInAndGetSentence(page)
    await openNav(page, 'Discussion')
    await page.getByLabel('Your answer').fill('I think so.')
    expect(await badRings(page, page.getByRole('main'))).toEqual([])
  })

  test('discussion history', async ({ page }) => {
    await signInAndGetSentence(page)
    await openNav(page, 'Discussion')
    await page.getByRole('link', { name: 'History', exact: true }).filter({ visible: true }).first().click()
    const main = page.getByRole('main')
    await expect(
      main.getByRole('list', { name: 'Past discussions' }).or(main.getByRole('link', { name: 'Start a discussion' }))
    ).toBeVisible()
    expect(await badRings(page, main)).toEqual([])
  })

  test('discussion summary and a history row', async ({ page }) => {
    await signInAndGetSentence(page)
    await finishDiscussion(page)
    const main = page.getByRole('main')
    await main.locator('summary').click()
    const summaryBad = await badRings(page, main)

    await page.getByRole('link', { name: 'View history' }).click()
    await expect(main.getByRole('list', { name: 'Past discussions' })).toBeVisible()
    const historyBad = await badRings(page, main)
    await main.getByRole('list', { name: 'Past discussions' }).getByRole('button').first().click()
    await expect(main.getByRole('heading', { name: 'Your 3 answers, rewritten' })).toBeVisible()
    expect([...summaryBad, ...historyBad, ...(await badRings(page, main))]).toEqual([])
  })

  test('mistakes', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
    await page.getByRole('button', { name: 'Check translation' }).click()
    await expect(page.getByText(/^Not quite/)).toBeVisible()
    await openNav(page, 'Mistakes')
    await expect(page.getByRole('table', { name: 'Sentences to review' })).toBeVisible()
    expect(await badRings(page, page.locator('body'))).toEqual([])
  })

  test('phrases', async ({ page }) => {
    const sentence = await signInAndGetSentence(page)
    const phrase = sentence.english.replace(/\.$/, '').split(' ').slice(0, 2).join(' ')
    await page.getByLabel('Your English translation').fill(sentence.english)
    await page.getByRole('button', { name: 'Check translation' }).click()
    await page.getByLabel('Phrase', { exact: true }).fill(phrase)
    await page.getByRole('button', { name: 'Save phrase' }).click()
    await expect(page.getByRole('list', { name: 'Saved phrases' })).toContainText(phrase)
    await openNav(page, 'Phrases')
    await expect(page.getByRole('heading', { name: phrase })).toBeVisible()
    const bad = await badRings(page, page.getByRole('main'))

    await page.getByRole('button', { name: `Delete ${phrase}` }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('heading', { name: phrase })).toHaveCount(0)
    expect(bad).toEqual([])
  })

  test('settings', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByRole('button', { name: 'Settings' }).click()
    expect(await badRings(page, page.getByRole('dialog', { name: 'Settings' }))).toEqual([])
  })

  test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 664 } })

    test('a field focused while partly under the action bar scrolls clear of it', async ({ page }) => {
      await signInAndGetSentence(page)
      await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
      await page.getByRole('button', { name: 'Check translation' }).click()
      await page.getByRole('button', { name: 'Explain' }).click()
      const field = page.getByLabel('Your question about this explanation')
      const actionsTop = (await boxOf(page.getByRole('button', { name: 'Next sentence' }))).y
      await field.evaluate((node, bottomUnderTheBar) => {
        const main = node.closest('main')
        if (!main) throw new Error('field is not inside main')
        main.scrollTop += node.getBoundingClientRect().bottom - bottomUnderTheBar
      }, actionsTop + 10)

      expect((await missingSides(page, field)).missing).toEqual([])
    })

    test('a control focused while partly above the top of the page shows its whole ring', async ({ page }) => {
      await signInAndGetSentence(page)
      await page.getByLabel('Your English translation').fill('This is definitely the wrong answer')
      await page.getByRole('button', { name: 'Check translation' }).click()
      const explain = page.getByRole('button', { name: 'Explain' })
      await explain.evaluate(node => {
        const main = node.closest('main')
        if (!main) throw new Error('button is not inside main')
        const spacer = document.createElement('div')
        spacer.style.height = '1200px'
        main.firstElementChild?.append(spacer)
        main.scrollTop += node.getBoundingClientRect().top + 10 - main.getBoundingClientRect().top
      })

      expect((await missingSides(page, explain)).missing).toEqual([])
    })
  })

  test('account menu', async ({ page }) => {
    await signInAndGetSentence(page)
    await page.getByRole('button', { name: 'Account menu' }).click()
    expect(await badRings(page, page.getByRole('menu'))).toEqual([])
  })
})

test.describe('pointer clicks near the action bar', () => {
  test.use({ viewport: { width: 390, height: 664 } })

  test('a button in the bottom 80px of a long page still takes the click', async ({ page }) => {
    const sentence = await signInAndGetSentence(page)
    const phrase = sentence.english.replace(/\.$/, '').split(' ').slice(0, 2).join(' ')
    await page.getByLabel('Your English translation').fill(sentence.english)
    await page.getByRole('button', { name: 'Check translation' }).click()
    await page.getByLabel('Phrase', { exact: true }).fill(phrase)
    await page.getByRole('button', { name: 'Save phrase' }).click()
    await expect(page.getByRole('list', { name: 'Saved phrases' })).toContainText(phrase)
    await openNav(page, 'Phrases')
    const deleteButton = page.getByRole('button', { name: `Delete ${phrase}` })
    await deleteButton.evaluate((node, distanceFromBottom) => {
      const main = node.closest('main')
      if (!main?.firstElementChild) throw new Error('button is not inside main content')
      const spacer = document.createElement('div')
      spacer.style.height = '1200px'
      main.firstElementChild.prepend(spacer)
      main.scrollTop += node.getBoundingClientRect().bottom - (main.getBoundingClientRect().bottom - distanceFromBottom)
    }, 30)

    const pressed = await boxOf(deleteButton)
    await page.mouse.move(pressed.x + pressed.width / 2, pressed.y + pressed.height / 2)
    await page.mouse.down()
    await page.mouse.up()

    await expect(page.getByText('Delete this phrase?')).toBeVisible()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('heading', { name: phrase })).toHaveCount(0)
  })
})
