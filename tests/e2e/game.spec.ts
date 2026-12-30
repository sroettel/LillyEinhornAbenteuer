import { devices, expect, test, type Page } from '@playwright/test'
import { PNG } from 'pngjs'

async function configureFirstRun(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Lillys Einhorn Abenteuer' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Lilly freut sich/ })).toBeVisible()
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()
  await expect(page.getByRole('heading', { name: 'Für Erwachsene' })).toBeVisible()
  await page.getByLabel('PIN', { exact: true }).fill('4826')
  await page.getByLabel('Spielzeit').selectOption('0')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('heading', { name: 'Lilly', exact: true })).toBeVisible()
}

test('tablet home-screen metadata serves square app icons', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes')
  const links = await page.evaluate(() => ({
    manifest: document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href,
    appleIcon: document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')!.href,
    favicon: document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href,
  }))
  const manifestResponse = await page.request.get(links.manifest)
  expect(manifestResponse.ok()).toBe(true)
  const manifest: {
    start_url: string
    scope: string
    display: string
    icons: { src: string; sizes: string; type: string }[]
  } = await manifestResponse.json()
  expect(manifest.display).toBe('standalone')
  expect(new URL(manifest.start_url, links.manifest).href).toBe(page.url())
  expect(new URL(manifest.scope, links.manifest).href).toBe(page.url())
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
    expect.objectContaining({ sizes: '512x512', type: 'image/png' }),
  ]))

  const icons = [
    { url: links.appleIcon, size: 180 },
    { url: links.favicon, size: 192 },
    ...manifest.icons.map((icon) => ({
      url: new URL(icon.src, links.manifest).href,
      size: Number(icon.sizes.split('x')[0]),
    })),
  ]
  for (const icon of icons) {
    const response = await page.request.get(icon.url)
    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toContain('image/png')
    const png = PNG.sync.read(await response.body())
    expect(png.width).toBe(icon.size)
    expect(png.height).toBe(icon.size)
  }
})

test('credits provide music attribution and third-party notices', async ({ page }) => {
  await configureFirstRun(page)
  await page.getByRole('button', { name: 'Credits und Lizenzen' }).click()

  await expect(page.getByRole('heading', { name: 'Credits & Lizenzen' })).toBeVisible()
  await expect(page.getByText('“Morning” Kevin MacLeod (incompetech.com)')).toBeVisible()
  await expect(page.getByText('Licensed under Creative Commons: By Attribution 4.0')).toBeVisible()

  const notices = page.getByRole('link', { name: 'Vollständige Drittanbieterhinweise öffnen' })
  await expect(notices).toHaveAttribute('href', /THIRD_PARTY_NOTICES\.txt$/)
  const response = await page.request.get(await notices.getAttribute('href') ?? '')
  expect(response.ok()).toBe(true)
  expect(await response.text()).toContain('PHASER 3.90.0')

  await page.getByRole('button', { name: 'Zurück' }).click()
  await expect(page.getByRole('heading', { name: 'Lilly', exact: true })).toBeVisible()
})

async function collectLevel(page: Page): Promise<void> {
  for (let index = 0; index < 10; index += 1) {
    await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.collect())).toBe(true)
  }
}

async function expectCanvasHasColor(page: Page): Promise<void> {
  const screenshot = await page.locator('canvas').screenshot()
  const pixels = PNG.sync.read(screenshot).data
  const colorCount = (() => {
    const colors = new Set<string>()
    const step = Math.max(4, Math.floor(pixels.length / 24_000 / 4) * 4)
    for (let index = 0; index < pixels.length; index += step) {
      if (pixels[index + 3] > 0) colors.add(`${pixels[index]}-${pixels[index + 1]}-${pixels[index + 2]}`)
    }
    return colors.size
  })()
  expect(colorCount).toBeGreaterThan(5)
}

async function playerPosition(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate(() => window.__LILLIS_TEST__!.playerPosition())
}

async function playerVisual(page: Page) {
  return page.evaluate(() => window.__LILLIS_TEST__!.playerVisual())
}

async function expectRainbowInRegion(
  page: Page,
  region: { left: number; right: number; top: number; bottom: number },
): Promise<number> {
  const screenshot = PNG.sync.read(await page.locator('canvas').screenshot({
    scale: 'css',
    style: '.pause-screen { visibility: hidden }',
  }))
  const targets = [
    [240, 93, 146], [242, 139, 54], [255, 212, 92],
    [78, 201, 120], [69, 191, 208], [140, 99, 189],
  ]
  const matches = targets.map(() => 0)
  let firstRow = Infinity
  let lastRow = -Infinity
  const left = Math.max(0, Math.floor(region.left))
  const right = Math.min(screenshot.width - 1, Math.floor(region.right))
  const top = Math.max(0, Math.floor(region.top))
  const bottom = Math.min(screenshot.height - 1, Math.floor(region.bottom))
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const offset = (y * screenshot.width + x) * 4
      targets.forEach((target, index) => {
        if (
          Math.abs(screenshot.data[offset] - target[0]) < 18 &&
          Math.abs(screenshot.data[offset + 1] - target[1]) < 18 &&
          Math.abs(screenshot.data[offset + 2] - target[2]) < 18
        ) {
          matches[index] += 1
          firstRow = Math.min(firstRow, y)
          lastRow = Math.max(lastRow, y)
        }
      })
    }
  }
  expect(Math.min(...matches), `Rainbow pixel counts: ${matches.join(', ')}`).toBeGreaterThan(10)
  return lastRow - firstRow + 1
}

test('menu title uses a bundled font with clear spacing across screen sizes', async ({ page }) => {
  await configureFirstRun(page)
  await page.evaluate(() => document.fonts.ready)
  const loadedWeights = await page.evaluate(() => [...document.fonts]
    .filter((font) => font.family.replaceAll('"', '') === 'Fredoka' && font.status === 'loaded')
    .map((font) => font.weight),
  )
  expect(loadedWeights).toEqual(expect.arrayContaining(['400', '700']))

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1180, height: 820 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 375, height: 667 },
  ]) {
    await page.setViewportSize(viewport)
    const spacing = await page.locator('.title-block').evaluate((header) => {
      const eyebrow = header.querySelector('.eyebrow')!
      const title = header.querySelector('h1')!
      const subtitle = header.querySelector('p')!
      const titleText = document.createRange()
      titleText.selectNodeContents(title)
      const subtitleText = document.createRange()
      subtitleText.selectNodeContents(subtitle)
      return {
        fonts: [title, subtitle].map((element) =>
          getComputedStyle(element).fontFamily.split(',')[0].replaceAll('"', '').trim(),
        ),
        aboveTitle: title.getBoundingClientRect().top - eyebrow.getBoundingClientRect().bottom,
        belowTitle: subtitle.getBoundingClientRect().top - title.getBoundingClientRect().bottom,
        betweenText: subtitleText.getBoundingClientRect().top - titleText.getBoundingClientRect().bottom,
      }
    })
    const screen = `${viewport.width}x${viewport.height}`
    expect(spacing.fonts, screen).toEqual(['Fredoka', 'Fredoka'])
    expect(spacing.aboveTitle, screen).toBeGreaterThanOrEqual(11.9)
    expect(spacing.belowTitle, screen).toBeGreaterThanOrEqual(11.9)
    expect(spacing.betweenText, screen).toBeGreaterThanOrEqual(8)
    await expect(page.locator('.title-block')).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: /^Wiese/ })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Sternenland, gesperrt' })).toBeInViewport({ ratio: 1 })
  }
})

test('desktop setup, menu and gameplay render correctly', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await configureFirstRun(page)
  await expect(page.locator('[data-world]')).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Wolkenland, gesperrt', exact: true })).toBeDisabled()
  await page.screenshot({ path: testInfo.outputPath('desktop-menu.png'), fullPage: true })

  await page.getByRole('button', { name: /^Wiese/ }).click()
  await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeVisible()
  const start = await playerPosition(page)
  await expect.poll(async () => (await playerPosition(page)).x, { timeout: 6_000 }).toBeGreaterThan(start.x + 70)
  const movingRight = await playerPosition(page)
  expect(Math.abs(movingRight.y - start.y)).toBeLessThan(4)
  await expectRainbowInRegion(page, {
    left: start.x + 2,
    right: movingRight.x - 8,
    top: movingRight.y - 16,
    bottom: movingRight.y + 42,
  })
  await page.getByRole('button', { name: 'Nach oben' }).click()
  const turnedAt = await playerPosition(page)
  await expect.poll(async () => (await playerPosition(page)).y, { timeout: 6_000 }).toBeLessThan(turnedAt.y - 35)
  const movingUp = await playerPosition(page)
  expect(Math.abs(movingUp.x - turnedAt.x)).toBeLessThan(4)
  await expectRainbowInRegion(page, {
    left: movingUp.x - 34,
    right: movingUp.x + 34,
    top: movingUp.y + 2,
    bottom: turnedAt.y - 2,
  })
  await expectCanvasHasColor(page)
  const controlSizes = await page.locator('.control-button').evaluateAll((buttons) => buttons.map((button) => {
    const rect = button.getBoundingClientRect()
    return Math.min(rect.width, rect.height)
  }))
  expect(Math.min(...controlSizes)).toBeGreaterThanOrEqual(64)
  await page.screenshot({ path: testInfo.outputPath('desktop-game.png'), fullPage: true })
})

test('gallop follows horizontal turns, retains its facing vertically and freezes when stopped', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await configureFirstRun(page)
  await page.getByRole('button', { name: /^Wiese/ }).click()
  await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBeGreaterThan(0)
  expect((await playerVisual(page)).texture).toBe('unicorn-gallop')
  const firstFrame = (await playerVisual(page)).frame
  await expect.poll(async () => (await playerVisual(page)).frame).not.toBe(firstFrame)

  for (const turn of [
    { key: 'ArrowUp', axis: 'y', direction: -1, flipped: false },
    { key: 'ArrowLeft', axis: 'x', direction: -1, flipped: true },
    { key: 'ArrowDown', axis: 'y', direction: 1, flipped: true },
    { key: 'ArrowRight', axis: 'x', direction: 1, flipped: false },
  ] as const) {
    const before = await playerPosition(page)
    await page.keyboard.press(turn.key)
    await expect.poll(async () => turn.direction * ((await playerPosition(page))[turn.axis] - before[turn.axis])).toBeGreaterThan(8)
    const visual = await playerVisual(page)
    expect(visual.flipX).toBe(turn.flipped)
    expect(visual.angle).toBe(0)
  }
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const paused = await playerVisual(page)
  const position = await playerPosition(page)
  await page.waitForTimeout(150)
  expect(await playerVisual(page)).toEqual(paused)
  expect(await playerPosition(page)).toEqual(position)
  await page.getByRole('button', { name: 'Weiterspielen' }).click()
  await expect.poll(async () => (await playerVisual(page)).frame).not.toBe(paused.frame)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Zum Menü' }).click()
  await page.getByRole('button', { name: /^Wiese/ }).click()
  await collectLevel(page)
  await expect(page.getByRole('heading', { name: 'Welt geschafft!' })).toBeVisible()
  const finished = await playerVisual(page)
  await page.waitForTimeout(150)
  expect(await playerVisual(page)).toEqual(finished)
})

for (const device of [
  { name: 'desktop', viewport: { width: 1024, height: 768 }, screen: { width: 1440, height: 900 }, touch: false, scale: 1.1 },
  { name: 'phone', viewport: { width: 390, height: 664 }, screen: { width: 390, height: 844 }, touch: true, scale: 390 / 834 * 1.1 },
]) {
  test.describe(`galloping rewards on ${device.name}`, () => {
    test.use({ viewport: device.viewport, contextOptions: { screen: device.screen }, hasTouch: device.touch, isMobile: device.touch })

    test('crown and wings follow animated poses in both directions and remain still in pause', async ({ page }, testInfo) => {
      await page.addInitScript(() => {
        localStorage.setItem('lillis-einhorn-state', JSON.stringify({
          parent: { pinSalt: '00', pinHash: '00', timerMinutes: 0 },
          completedWorlds: ['meadow', 'clouds', 'candy', 'starlight'],
          cosmetics: { wings: true, crown: true },
          equipped: { wings: true, crown: true, companion: true, trail: 'starlight' },
        }))
      })
      await page.goto('/')
      await page.getByRole('button', { name: 'Abenteuer starten' }).click()
      await page.getByRole('button', { name: /^Wiese/ }).click()
      await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBeGreaterThan(0)
      const right = await playerVisual(page)
      expect(right.crown!.x).toBeGreaterThan(15 * device.scale)
      expect(right.crown!.y).toBeLessThan(-20 * device.scale)
      expect(right.crown!.width).toBeCloseTo(27 * device.scale)
      expect(right.wings!.width).toBeCloseTo(44 * device.scale)
      expect(right.companion!.x).toBeLessThan(-50 * device.scale)
      await expect.poll(async () => (await playerVisual(page)).crown!.y).not.toBe(right.crown!.y)
      await expect.poll(async () => (await playerVisual(page)).wings!.angle).not.toBe(right.wings!.angle)

      await page.getByRole('button', { name: 'Nach oben' }).click()
      await page.getByRole('button', { name: 'Nach links' }).click()
      await expect.poll(async () => (await playerVisual(page)).flipX).toBe(true)
      const left = await playerVisual(page)
      expect(left.crown!.x).toBeLessThan(-15 * device.scale)
      expect(left.crown!.y).toBeLessThan(-20 * device.scale)
      expect(left.wings!.flipX).toBe(true)
      expect(left.crown!.flipX).toBe(true)
      expect(left.companion!.x).toBeGreaterThan(50 * device.scale)
      await page.getByRole('button', { name: 'Pause', exact: true }).click()
      const paused = await playerVisual(page)
      await page.waitForTimeout(150)
      expect(await playerVisual(page)).toEqual(paused)
      await page.locator('canvas').screenshot({
        path: testInfo.outputPath('galloping-rewards.png'),
        style: '.pause-screen { visibility: hidden }',
      })
      await page.getByRole('button', { name: 'Weiterspielen' }).click()
      await expect.poll(async () => (await playerVisual(page)).frame).not.toBe(paused.frame)
      expect(await page.evaluate(() => window.__LILLIS_TEST__!.collect())).toBe(true)
      await expect.poll(async () => (await playerVisual(page)).companion!.width).toBeCloseTo(64 * .72 * device.scale)
    })
  })
}

test('mobile portrait keeps controls and canvas in view', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await configureFirstRun(page)
  await expect(page.getByRole('button', { name: 'Sternenland, gesperrt' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: testInfo.outputPath('mobile-menu.png'), fullPage: true })
  await page.getByRole('button', { name: /^Wiese/ }).click()
  await expectCanvasHasColor(page)
  const viewportFit = await page.locator('.controls').evaluate((controls) => {
    const rect = controls.getBoundingClientRect()
    return rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight
  })
  expect(viewportFit).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('mobile-game.png'), fullPage: true })
})

test.describe('tablet viewport changes', () => {
  test.use({
    hasTouch: true, isMobile: true, deviceScaleFactor: 1.125,
    contextOptions: { screen: { width: 800, height: 1340 } },
  })

  for (const { name, from, to, random, moves } of [
    { name: 'portrait to landscape', from: { width: 711, height: 1131 }, to: { width: 1191, height: 651 }, random: 0.99, moves: true },
    { name: 'landscape to portrait', from: { width: 1191, height: 651 }, to: { width: 711, height: 1131 }, random: 0.99, moves: true },
    { name: 'treasure already fits', from: { width: 711, height: 1131 }, to: { width: 1191, height: 651 }, random: 0.25, moves: false },
  ]) {
    test(`treasure remains reachable after rotation: ${name}`, async ({ page }) => {
      await page.addInitScript((value) => { Math.random = () => value }, random)
      await page.setViewportSize(from)
      await configureFirstRun(page)
      const shortSide = await page.evaluate(() => Math.min(screen.width, screen.height))
      const scale = shortSide < 768 ? shortSide / 834 : 1
      await page.getByRole('button', { name: /^Wiese/ }).tap()
      await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBeCloseTo(145 * scale)
      await page.getByRole('button', { name: 'Pause', exact: true }).tap()
      const before = await page.evaluate(() => window.__LILLIS_TEST__!.collectiblePosition())
      expect(before).not.toBeNull()
      if (moves) expect(before!.x > to.width || before!.y > to.height).toBe(true)

      await page.setViewportSize(to)
      await expect(page.locator('canvas')).toHaveJSProperty('width', to.width)
      await expect(page.locator('canvas')).toHaveJSProperty('height', to.height)
      const after = await page.evaluate(() => window.__LILLIS_TEST__!.collectiblePosition())
      expect(after).not.toBeNull()
      expect(after!.x - after!.width / 2).toBeGreaterThanOrEqual(0)
      expect(after!.y - after!.height / 2).toBeGreaterThanOrEqual(0)
      expect(after!.x + after!.width / 2).toBeLessThanOrEqual(to.width)
      expect(after!.y + after!.height / 2).toBeLessThanOrEqual(to.height)
      if (!moves) expect(after).toEqual(before)
      const player = await playerPosition(page)
      expect(Math.hypot(after!.x - player.x, after!.y - player.y)).toBeGreaterThan(180 * scale)

      await page.getByRole('button', { name: 'Weiterspielen' }).tap()
      await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBeCloseTo(145 * scale)
      await expect(page.locator('.progress-dot.is-filled')).toHaveCount(0)
      await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeInViewport({ ratio: 1 })
    })
  }

  async function swipeParentPanelToBottom(page: Page): Promise<void> {
    const panel = page.locator('.adult-panel')
    await expect(panel).toBeInViewport({ ratio: 1 })
    await panel.evaluate((element) => { element.scrollTop = 0 })
    const box = (await panel.boundingBox())!
    const cdp = await page.context().newCDPSession(page)
    try {
      for (let swipe = 0; swipe < 4; swipe += 1) {
        const atBottom = await panel.evaluate((element) => element.scrollTop + element.clientHeight >= element.scrollHeight - 1)
        if (atBottom) break
        const x = box.x + box.width - 16
        const startY = box.y + box.height - 24
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: startY }] })
        for (let step = 1; step <= 12; step += 1) {
          const y = startY - (box.height - 48) * step / 12
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
          await page.waitForTimeout(20)
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
    } finally {
      await cdp.detach()
    }
    await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  }

  for (const viewport of [{ width: 893, height: 473 }, { width: 711, height: 1131 }]) {
    test(`parent forms stay usable with a reduced keyboard viewport at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/')
      await page.getByRole('button', { name: 'Abenteuer starten' }).tap()
      await expect(page.locator('.adult-panel')).toBeInViewport({ ratio: 1 })
      await page.getByLabel('PIN', { exact: true }).fill('4826')
      await page.setViewportSize({ width: viewport.width, height: 300 })
      await swipeParentPanelToBottom(page)
      const save = page.getByRole('button', { name: 'Speichern' })
      await expect(save).toBeInViewport({ ratio: 1 })
      await save.tap()
      await page.setViewportSize(viewport)
      await expect(page.getByRole('heading', { name: 'Lilly', exact: true })).toBeVisible()

      await page.getByRole('button', { name: 'Eltern-Einstellungen' }).tap()
      await page.getByLabel('PIN', { exact: true }).fill('4826')
      await page.setViewportSize({ width: viewport.width, height: 300 })
      await swipeParentPanelToBottom(page)
      const open = page.getByRole('button', { name: 'Öffnen' })
      await expect(open).toBeInViewport({ ratio: 1 })
      await open.tap()
      await expect(page.getByRole('heading', { name: 'Eltern-Einstellungen' })).toBeVisible()
      await page.getByLabel('Spielzeit').selectOption('5')
      await swipeParentPanelToBottom(page)
      await expect(save).toBeInViewport({ ratio: 1 })
      await save.tap()
      await page.setViewportSize(viewport)
      await expect(page.getByRole('heading', { name: 'Lilly', exact: true })).toBeVisible()
    })
  }
})

for (const { name, screen, viewport, touch, scale } of [
  { name: 'iPhone 14 portrait', screen: { width: 390, height: 844 }, viewport: { width: 390, height: 664 }, touch: true, scale: 390 / 834 },
  { name: 'iPhone 14 landscape', screen: { width: 844, height: 390 }, viewport: { width: 750, height: 340 }, touch: true, scale: 390 / 834 },
  { name: 'Android phone', screen: { width: 360, height: 800 }, viewport: { width: 360, height: 680 }, touch: true, scale: 360 / 834 },
  { name: 'Fire HD 8 landscape', screen: { width: 853, height: 533 }, viewport: { width: 853, height: 533 }, touch: true, scale: 533 / 834 },
  { name: 'Fire HD 8 portrait', screen: { width: 533, height: 853 }, viewport: { width: 533, height: 853 }, touch: true, scale: 533 / 834 },
  { name: 'Fire HD 8 2x density', screen: { width: 640, height: 400 }, viewport: { width: 640, height: 400 }, touch: true, scale: 400 / 834 },
  { name: 'iPad Pro 11', screen: { width: 1194, height: 834 }, viewport: { width: 1194, height: 834 }, touch: true, scale: 1 },
  { name: 'iPad split view', screen: { width: 768, height: 1024 }, viewport: { width: 390, height: 844 }, touch: true, scale: 1 },
  { name: 'narrow desktop window', screen: { width: 1440, height: 900 }, viewport: { width: 390, height: 844 }, touch: false, scale: 1 },
]) {
  test.describe(name, () => {
    test.use({
      contextOptions: { screen }, viewport, hasTouch: touch, isMobile: touch,
      deviceScaleFactor: name.includes('2x density') ? 2 : name.startsWith('Fire HD 8') ? 1.5 : 1,
      userAgent: name.startsWith('iPhone 14') ? devices['iPhone 14'].userAgent : undefined,
    })

    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('lillis-einhorn-state', JSON.stringify({
          parent: { pinSalt: '00', pinHash: '00', timerMinutes: 0 },
        }))
      })
    })

    async function startMeadow(page: Page): Promise<void> {
      await page.goto('/')
      await page.getByRole('button', { name: 'Abenteuer starten' }).click()
      await page.getByRole('button', { name: /^Wiese/ }).click()
      await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBeGreaterThan(0)
    }

    test('enlarges artwork by ten percent without changing pace or hitbox', async ({ page }) => {
      await startMeadow(page)
      await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBeCloseTo(145 * scale)
      const size = await page.evaluate(() => window.__LILLIS_TEST__!.playerSize())
      expect(size.width).toBeCloseTo(142 * scale * 1.1)
      expect(size.height).toBeCloseTo(141 * scale * 1.1)
      expect(size.hitboxWidth).toBeCloseTo(800 / 844 * 142 * scale)
      expect(size.hitboxHeight).toBeCloseTo(790 / 837 * 141 * scale)
      expect(size.hitboxCenterX).toBeCloseTo(0)
      expect(size.hitboxCenterY).toBeCloseTo(1.5 / 837 * 141 * scale)
      const collectible = await page.evaluate(() => window.__LILLIS_TEST__!.collectiblePosition())
      expect(collectible!.width).toBeGreaterThanOrEqual(64 * scale - 0.1)
      expect(collectible!.width).toBeLessThanOrEqual(64 * scale * 1.12 + 0.1)
    })

    if (name === 'Fire HD 8 landscape') {
      test('keeps scale, speed and controls after rotation', async ({ page }) => {
        await startMeadow(page)
        const before = await page.evaluate(() => window.__LILLIS_TEST__!.playerSize())
        for (const rotated of [{ width: 533, height: 853 }, viewport]) {
          await page.setViewportSize(rotated)
          await expect(page.locator('canvas')).toHaveJSProperty('width', rotated.width)
          await expect(page.locator('canvas')).toHaveJSProperty('height', rotated.height)
          const after = await page.evaluate(() => window.__LILLIS_TEST__!.playerSize())
          expect(after.width).toBeCloseTo(before.width)
          expect(after.height).toBeCloseTo(before.height)
          expect(after.hitboxWidth!).toBeCloseTo(before.hitboxWidth!)
          await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__!.playerSpeed())).toBeCloseTo(145 * scale)
          await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeInViewport({ ratio: 1 })
        }
        await page.getByRole('button', { name: 'Nach oben' }).tap()
        await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__!.playerVelocity())).toEqual({ x: 0, y: -145 * scale })
      })
    }

    if (name === 'iPhone 14 portrait') {
      const speed = 145 * scale
      for (const turn of [
        { arrow: 'Nach oben', velocity: { x: 0, y: -speed } },
        { arrow: 'Nach links', velocity: { x: -speed, y: 0 } },
        { arrow: 'Nach unten', velocity: { x: 0, y: speed } },
        { arrow: 'Nach rechts', velocity: { x: speed, y: 0 } },
      ]) {
        test(`coordinate taps steer ${turn.arrow} after portrait-landscape-portrait rotation`, async ({ page }) => {
          await startMeadow(page)
          const tapArrow = async (arrow: string) => {
            const box = await page.getByRole('button', { name: arrow }).boundingBox()
            expect(box).not.toBeNull()
            await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2)
          }
          const preparation = turn.velocity.x === 0
            ? { arrow: 'Nach rechts', velocity: { x: speed, y: 0 } }
            : { arrow: 'Nach unten', velocity: { x: 0, y: speed } }
          for (let rotation = 0; rotation < 3; rotation += 1) {
            await tapArrow(preparation.arrow)
            await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__!.playerVelocity())).toEqual(preparation.velocity)
            await page.setViewportSize({ width: 750, height: 340 })
            await expect(page.locator('canvas')).toHaveJSProperty('width', 750)
            await page.setViewportSize({ width: 390, height: 664 })
            await expect(page.locator('canvas')).toHaveJSProperty('width', 390)
            await tapArrow(turn.arrow)
            await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__!.playerVelocity()), {
              intervals: [16, 32, 50], timeout: 1_000,
              message: `${turn.arrow} after rotation ${rotation + 1}`,
            }).toEqual(turn.velocity)
          }
        })
      }

      for (const input of [
        { type: 'touchstart', staleTarget: 'canvas' },
        { type: 'pointerdown', staleTarget: '[data-direction="down"]' },
      ] as const) {
        test(`${input.type} uses the visible arrow coordinates despite a stale target after rotation`, async ({ page }) => {
          await startMeadow(page)
          await page.setViewportSize({ width: 750, height: 340 })
          await expect(page.locator('canvas')).toHaveJSProperty('width', 750)
          await page.setViewportSize({ width: 390, height: 664 })
          await expect(page.locator('canvas')).toHaveJSProperty('width', 390)
          const box = await page.getByRole('button', { name: 'Nach oben' }).boundingBox()
          expect(box).not.toBeNull()
          await page.evaluate(({ type, staleTarget, x, y }) => {
            const target = document.querySelector(staleTarget)!
            if (type === 'pointerdown') {
              target.dispatchEvent(new PointerEvent(type, {
                bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 7, button: 0,
                clientX: x, clientY: y,
              }))
            } else {
              const touch = { identifier: 7, target, clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY }
              target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
                touches: [touch], changedTouches: [touch], targetTouches: [touch],
              }))
            }
          }, { ...input, x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 })
          await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__!.playerVelocity()), {
            timeout: 1_000,
          }).toEqual({ x: 0, y: -145 * scale })
          await expect(page.getByRole('button', { name: 'Nach oben' })).toHaveClass(/is-pressed/)
          await expect(page.getByRole('button', { name: 'Nach unten' })).not.toHaveClass(/is-pressed/)
        })
      }

      for (const missingEvent of [null, 'pointerdown', 'touchstart'] as const) {
        test(`touch arrows keep steering after repeated rotation (${missingEvent ?? 'no event'} missing)`, async ({ page }) => {
          if (missingEvent) {
            await page.addInitScript((type) => {
              document.addEventListener(type, (event) => {
                if (event.target instanceof Element && event.target.closest('.control-button')) {
                  event.stopImmediatePropagation()
                }
              }, { capture: true })
            }, missingEvent)
          }
          await startMeadow(page)

          for (let rotation = 0; rotation < 3; rotation += 1) {
            for (const turn of [
              { viewport: { width: 750, height: 340 }, arrow: 'Nach oben', axis: 'y', direction: -1 },
              { viewport: { width: 390, height: 664 }, arrow: 'Nach rechts', axis: 'x', direction: 1 },
            ] as const) {
              await page.setViewportSize(turn.viewport)
              await expect(page.locator('canvas')).toHaveJSProperty('width', turn.viewport.width)
              await expect(page.locator('canvas')).toHaveJSProperty('height', turn.viewport.height)
              const before = await playerPosition(page)
              await page.getByRole('button', { name: turn.arrow }).tap()
              await expect.poll(async () => {
                const delta = turn.direction * ((await playerPosition(page))[turn.axis] - before[turn.axis])
                const span = turn.axis === 'x' ? turn.viewport.width : turn.viewport.height
                return delta < -span / 2 ? delta + span : delta > span / 2 ? delta - span : delta
              }, { timeout: 1_000, message: `${turn.arrow}, rotation ${rotation + 1}, starting at ${JSON.stringify(before)}` }).toBeGreaterThan(6)
            }
          }
        })
      }

      test('cancelled touch pointers release the arrow and allow another press after rotation', async ({ page }) => {
        await startMeadow(page)
        const up = page.getByRole('button', { name: 'Nach oben' })
        const pressUp = async (pointerId: number) => {
          const point = await up.evaluate((button) => {
            const rect = button.getBoundingClientRect()
            return { clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 }
          })
          await up.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId, button: 0, ...point })
          await expect(up).toHaveClass(/is-pressed/)
        }
        await pressUp(7)
        await page.setViewportSize({ width: 750, height: 340 })
        await expect(up).not.toHaveClass(/is-pressed/)
        await pressUp(8)
        await up.dispatchEvent('pointercancel', { pointerType: 'touch', pointerId: 8 })
        await expect(up).not.toHaveClass(/is-pressed/)
        await page.setViewportSize({ width: 390, height: 664 })
        const before = await playerPosition(page)
        await pressUp(9)
        await up.dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 9 })
        await expect(up).not.toHaveClass(/is-pressed/)
        await expect.poll(async () => (await playerPosition(page)).y, { timeout: 1_000 }).toBeLessThan(before.y - 6)
      })

      test('the unicorn stays visible while steering after a narrower rotation', async ({ page }) => {
        await page.addInitScript(() => { Math.random = () => 0.99 })
        await startMeadow(page)
        await page.setViewportSize({ width: 750, height: 340 })
        await expect.poll(async () => (await playerPosition(page)).x, { timeout: 8_000 }).toBeGreaterThan(410)
        await page.setViewportSize({ width: 390, height: 664 })
        await expect(page.locator('canvas')).toHaveJSProperty('width', 390)
        const before = await playerPosition(page)
        await page.getByRole('button', { name: 'Nach unten' }).tap()
        await expect.poll(async () => (await playerPosition(page)).y, { timeout: 1_000 }).toBeGreaterThan(before.y + 6)
        const position = await playerPosition(page)
        expect(position.x).toBeGreaterThan(250)
        expect(position.x).toBeLessThan(390)
        await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeVisible()
      })

      test('the game canvas follows its container on the first resized frame', async ({ page }) => {
        await startMeadow(page)
        const sizes = await page.locator('#game').evaluate((game) =>
          new Promise<number[]>((resolve) => {
            const canvas = game.querySelector('canvas')!
            const observer = new ResizeObserver(() => {
              const { width } = game.getBoundingClientRect()
              if (width !== 360) return
              observer.disconnect()
              resolve([canvas.width, width])
            })
            observer.observe(game)
            game.style.width = '360px'
          }),
        )
        expect(sizes).toEqual([360, 360])
      })
    }

    if (name === 'iPhone 14 portrait' || name === 'Fire HD 8 landscape' || name === 'iPad Pro 11') {
      test('scales the rainbow without reducing touch targets', async ({ page }) => {
        // Keep the first collectible away from the horizontal section of trail being measured.
        await page.addInitScript(() => { Math.random = () => 0.99 })
        await startMeadow(page)
        const start = await playerPosition(page)
        await expect.poll(() => page.evaluate(({ startX, distance }) => {
          if (window.__LILLIS_TEST__!.playerPosition().x < startX + distance) return false
          document.querySelector<HTMLButtonElement>('.pause-button')!.click()
          return true
        }, { startX: start.x, distance: 115 * scale / 0.75 })).toBe(true)
        const stoppedAt = await playerPosition(page)
        const thickness = await expectRainbowInRegion(page, {
          left: stoppedAt.x - 80 * scale / 0.75,
          right: stoppedAt.x - 60 * scale / 0.75,
          top: start.y - 20,
          bottom: start.y + 34,
        })
        expect(thickness).toBeGreaterThanOrEqual(Math.floor(26 * scale / 0.75) - 1)
        expect(thickness).toBeLessThanOrEqual(Math.ceil(30 * scale / 0.75) + 1)
        await page.getByRole('button', { name: 'Weiterspielen' }).click()
        await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeInViewport({ ratio: 1 })
        const touchSizes = await page.locator('.control-button').evaluateAll((buttons) => buttons.map((button) => {
          const { width, height } = button.getBoundingClientRect()
          return Math.min(width, height)
        }))
        expect(Math.min(...touchSizes)).toBeGreaterThanOrEqual(64)
      })
    }
  })
}

test('opposite directions are ignored while side turns remain available', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await configureFirstRun(page)
  await page.getByRole('button', { name: /^Wiese/ }).click()

  const start = await playerPosition(page)
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await playerPosition(page)).x).toBeGreaterThan(start.x + 45)
  const afterKeyboardReverse = await playerPosition(page)
  expect(Math.abs(afterKeyboardReverse.y - start.y)).toBeLessThan(4)

  await page.getByRole('button', { name: 'Nach links' }).click()
  await expect.poll(async () => (await playerPosition(page)).x).toBeGreaterThan(afterKeyboardReverse.x + 45)
  const afterTouchReverse = await playerPosition(page)
  expect(Math.abs(afterTouchReverse.y - start.y)).toBeLessThan(4)

  await page.keyboard.press('ArrowUp')
  await expect.poll(async () => (await playerPosition(page)).y).toBeLessThan(afterTouchReverse.y - 35)
  expect(Math.abs((await playerPosition(page)).x - afterTouchReverse.x)).toBeLessThan(8)
})

test('leaving the screen wraps the unicorn across both axes', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 640, height: 560 })
  await configureFirstRun(page)
  await page.getByRole('button', { name: /^Wiese/ }).click()

  await expect.poll(async () => (await playerPosition(page)).x, { timeout: 8_000, intervals: [20] }).toBeLessThan(70)
  const wrapped = await playerPosition(page)
  await expect.poll(async () => (await playerPosition(page)).x, { timeout: 3_000 }).toBeGreaterThan(wrapped.x + 35)
  await page.getByRole('button', { name: 'Nach unten' }).click()
  await expect.poll(async () => (await playerPosition(page)).y, { timeout: 6_000, intervals: [20] }).toBeLessThan(60)
  const wrappedVertically = await playerPosition(page)
  await expect.poll(async () => (await playerPosition(page)).y, { timeout: 3_000 }).toBeGreaterThan(wrappedVertically.y + 35)
  await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Oh, der Regenbogen!' })).toHaveCount(0)
})

test('crossing the rainbow ends the game and allows a retry', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1024, height: 768 })
  await configureFirstRun(page)
  await page.getByRole('button', { name: /^Wiese/ }).click()
  for (let index = 0; index < 6; index += 1) {
    await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.collect())).toBe(true)
  }

  const start = await playerPosition(page)
  await expect.poll(async () => (await playerPosition(page)).x, { intervals: [20] }).toBeGreaterThan(start.x + 100)
  await page.getByRole('button', { name: 'Nach oben' }).click()
  await expect.poll(async () => (await playerPosition(page)).y, { intervals: [20] }).toBeLessThan(start.y - 80)
  await page.getByRole('button', { name: 'Nach links' }).click()
  await expect.poll(async () => (await playerPosition(page)).x, { intervals: [20] }).toBeLessThan(start.x + 20)
  await page.getByRole('button', { name: 'Nach unten' }).click()

  await expect.poll(
    () => page.evaluate(() => Math.abs(window.__LILLIS_TEST__?.playerAngle() ?? 0)),
    { timeout: 8_000, intervals: [20] },
  ).toBeGreaterThan(2)
  await expect(page.getByRole('heading', { name: 'Oh, der Regenbogen!' })).toBeVisible({ timeout: 8_000 })
  await expect(page.getByText('Das Spiel ist vorbei.')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('rainbow-game-over.png'), fullPage: true })
  await page.getByRole('button', { name: 'Noch einmal' }).click()
  await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeVisible()
  await expect(page.locator('.progress-dot.is-filled')).toHaveCount(0)
})

test('four worlds unlock in order and cosmetics persist', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 768, height: 1024 })
  await configureFirstRun(page)
  const dressUp = page.getByRole('button', { name: 'Einhorn schmücken' })
  const tryReward = page.getByRole('button', { name: 'Anprobieren' })
  const back = page.getByRole('button', { name: 'Zurück' })
  const candyTrail = page.getByRole('button', { name: 'Zuckerstreifen' })
  const starTrail = page.getByRole('button', { name: 'Sternenfunkeln' })
  const rainbowTrail = page.getByRole('button', { name: 'Regenbogen', exact: true })
  const wings = page.getByRole('button', { name: 'Flügel', exact: true })
  const crown = page.getByRole('button', { name: 'Krone', exact: true })
  const companion = page.getByRole('button', { name: /Sternchen-Freund/ })

  await dressUp.click()
  await expect(candyTrail).toBeDisabled()
  await expect(starTrail).toBeDisabled()
  await expect(rainbowTrail).toHaveAttribute('aria-pressed', 'true')
  await expect(companion).toBeDisabled()
  await back.click()

  await expect(page.getByRole('button', { name: 'Sternenland, gesperrt' })).toBeDisabled()
  await page.getByRole('button', { name: /^Wiese/ }).click()
  await collectLevel(page)
  await expect(page.getByRole('heading', { name: 'Welt geschafft!' })).toBeVisible()
  await expect(page.getByText('Flügel freigeschaltet!')).toBeVisible()
  await tryReward.click()
  await expect(wings).toBeEnabled()
  await expect(crown).toHaveCount(0)
  await wings.click()
  await expect(wings).toHaveAttribute('aria-pressed', 'true')
  await back.click()
  await page.getByRole('button', { name: 'Nächste Welt' }).click()
  await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeVisible()
  await collectLevel(page)
  await expect(page.getByText('Krone freigeschaltet!')).toBeVisible()
  await tryReward.click()
  await expect(wings).toHaveCount(0)
  await crown.click()
  await expect(crown).toHaveAttribute('aria-pressed', 'true')
  await back.click()
  await page.getByRole('button', { name: 'Nächste Welt' }).click()
  await collectLevel(page)
  await expect(page.getByRole('heading', { name: 'Welt geschafft!' })).toBeVisible()
  await expect(page.getByText('Zauberspur freigeschaltet!')).toBeVisible()
  await tryReward.click()
  await expect(companion).toHaveCount(0)
  await expect(wings).toHaveCount(0)
  await expect(crown).toHaveCount(0)
  await candyTrail.click()
  await expect(candyTrail).toHaveAttribute('aria-pressed', 'true')
  await starTrail.click()
  await expect(starTrail).toHaveAttribute('aria-pressed', 'true')
  await expect(candyTrail).toHaveAttribute('aria-pressed', 'false')
  await back.click()
  await expect(page.getByRole('heading', { name: 'Welt geschafft!' })).toBeVisible()
  await page.getByRole('button', { name: 'Nächste Welt' }).click()
  await collectLevel(page)
  await expect(page.getByRole('heading', { name: 'Alles geschafft!' })).toBeVisible()
  await expect(page.getByText('Sternchen-Freund freigeschaltet!')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nächste Welt' })).toHaveCount(0)
  await tryReward.click()
  await expect(starTrail).toHaveCount(0)
  await companion.click()
  await expect(companion).toHaveAttribute('aria-pressed', 'true')
  await back.click()
  await page.getByRole('button', { name: 'Zum Menü' }).click()
  await expect(page.getByRole('button', { name: /Wiese, geschafft/ })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Wolkenland, geschafft', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: /Zuckerland, geschafft/ })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Sternenland, geschafft' })).toBeEnabled()

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lillis-einhorn-state') ?? '{}'))
  expect(saved.cosmetics).toEqual({ wings: true, crown: true })
  expect(saved.completedWorlds).toEqual(['meadow', 'clouds', 'candy', 'starlight'])
  expect(saved.totalCollected).toBe(40)

  await page.reload()
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()
  await dressUp.click()
  await expect(wings).toHaveAttribute('aria-pressed', 'true')
  await expect(crown).toHaveAttribute('aria-pressed', 'true')
  await expect(starTrail).toHaveAttribute('aria-pressed', 'true')
  await expect(companion).toHaveAttribute('aria-pressed', 'true')
  await back.click()
  await page.getByRole('button', { name: /^Zuckerland/ }).click()

  // The purple companion and blue star trail have distinct colors on the candy world canvas.
  await expect.poll(async () => {
    const { data } = PNG.sync.read(await page.locator('canvas').screenshot())
    let companionPixels = 0
    let trailPixels = 0
    for (let index = 0; index < data.length; index += 4) {
      const [red, green, blue] = [data[index], data[index + 1], data[index + 2]]
      if (red === 215 && green === 156 && blue === 255) companionPixels += 1
      if (Math.abs(red - 120) < 12 && Math.abs(green - 139) < 12 && Math.abs(blue - 228) < 12) trailPixels += 1
    }
    return companionPixels > 50 && trailPixels > 50
  }).toBe(true)

  await collectLevel(page)
  await expect(page.getByRole('heading', { name: 'Welt geschafft!' })).toBeVisible()
  await expect(page.getByText('Zauberspur freigeschaltet!')).toHaveCount(0)
  await expect(page.getByText('Zauberspur', { exact: true })).toBeVisible()
  await tryReward.click()
  await expect(starTrail).toHaveAttribute('aria-pressed', 'true')
  await candyTrail.click()
  await expect(candyTrail).toHaveAttribute('aria-pressed', 'true')
  await back.click()
  await expect(tryReward).toBeFocused()
})

test('parent PIN is masked by default and can be revealed without submitting', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()

  const pin = page.getByLabel('PIN', { exact: true })
  const showPin = page.getByRole('button', { name: 'PIN anzeigen' })
  const hidePin = page.getByRole('button', { name: 'PIN verbergen' })
  await expect(pin).toHaveAttribute('type', 'password')
  await pin.fill('0482')
  await showPin.press('Space')
  await expect(pin).toHaveAttribute('type', 'text')
  await expect(pin).toHaveValue('0482')
  await hidePin.click()
  await expect(pin).toHaveAttribute('type', 'password')
  await expect(pin).toHaveValue('0482')
  await page.getByRole('button', { name: 'Speichern' }).click()

  await page.getByRole('button', { name: 'Eltern-Einstellungen' }).click()
  await expect(pin).toHaveAttribute('type', 'password')
  await expect(pin).toBeEmpty()
  await pin.fill('0482')
  await showPin.click()
  await expect(pin).toHaveAttribute('type', 'text')
  await expect(pin).toHaveValue('0482')
  await page.getByRole('button', { name: 'Öffnen' }).click()
  await expect(page.getByRole('heading', { name: 'Eltern-Einstellungen' })).toBeVisible()
})

test('increasing speed persists and can be turned off in parent settings', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await configureFirstRun(page)

  const openSettings = async () => {
    await page.getByRole('button', { name: 'Eltern-Einstellungen' }).click()
    await page.getByLabel('PIN', { exact: true }).fill('4826')
    await page.getByRole('button', { name: 'Öffnen' }).click()
  }
  const speedOption = page.getByRole('checkbox', { name: 'Steigendes Tempo' })
  const expectSpeed = async (speed: number) => {
    await expect.poll(() => page.evaluate(() => window.__LILLIS_TEST__?.playerSpeed())).toBe(speed)
  }

  await openSettings()
  await expect(speedOption).not.toBeChecked()
  await speedOption.check()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()

  await page.getByRole('button', { name: /^Wiese/ }).click()
  await expectSpeed(145)
  for (const speed of [160, 175, 190]) {
    await collectLevel(page)
    await page.getByRole('button', { name: 'Nächste Welt' }).click()
    await expectSpeed(speed)
  }

  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Zum Menü' }).click()
  await openSettings()
  await expect(speedOption).toBeChecked()
  await speedOption.uncheck()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()
  await page.getByRole('button', { name: 'Sternenland', exact: true }).click()
  await expectSpeed(145)
})

test('expired timer waits for the next pickup and requires the parent PIN', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()
  await page.getByLabel('PIN', { exact: true }).fill('4826')
  await page.getByLabel('Spielzeit').selectOption('10')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByRole('button', { name: /^Wiese/ }).click()
  await page.evaluate(() => window.__LILLIS_TEST__?.expireTimer())
  await expect(page.getByRole('navigation', { name: 'Einhorn bewegen' })).toBeVisible()
  await page.evaluate(() => window.__LILLIS_TEST__?.collect())
  await expect(page.getByRole('heading', { name: 'Zeit für eine Pause' })).toBeVisible()
  await page.getByRole('button', { name: 'Elternbereich' }).click()
  await page.getByLabel('PIN', { exact: true }).fill('4826')
  await page.getByRole('button', { name: 'Öffnen' }).click()
  await expect(page.getByRole('heading', { name: 'Lilly', exact: true })).toBeVisible()
})

test('pink splash leads into an existing profile', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    localStorage.setItem('lillis-einhorn-state', JSON.stringify({
      version: 1,
      completedWorlds: [],
      totalCollected: 0,
      cosmetics: { wings: false, crown: false },
      equipped: { wings: false, crown: false },
      audio: { muted: true },
      parent: { pinSalt: '00', pinHash: '00', timerMinutes: 10 },
    }))
  })
  await page.goto('/')
  const splash = page.locator('.splash-screen')
  await expect(splash).toBeVisible()
  const portrait = page.getByRole('img', { name: /Lilly freut sich/ })
  await expect(portrait).toBeVisible()
  await expect.poll(() => portrait.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBe(1024)
  const desktopScreenshot = PNG.sync.read(await page.screenshot({ path: testInfo.outputPath('pink-splash-desktop.png'), fullPage: true }))
  const cornerOffset = (20 * desktopScreenshot.width + 20) * 4
  expect(desktopScreenshot.data[cornerOffset]).toBeGreaterThan(220)
  expect(desktopScreenshot.data[cornerOffset] - desktopScreenshot.data[cornerOffset + 1]).toBeGreaterThan(30)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('heading', { name: 'Lillys Einhorn Abenteuer' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('pink-splash-mobile.png'), fullPage: true })
  await page.getByRole('button', { name: 'Abenteuer starten' }).click()
  await expect(page.getByRole('heading', { name: 'Lilly', exact: true })).toBeVisible()
  await expect(page.getByText('Das Regenbogeneinhorn', { exact: true })).toBeVisible()
})