import { test, expect } from '@playwright/test'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import sharp from 'sharp'
const { articles, blocks, blog } = JSON.parse(readFileSync('dist/library.json', 'utf8'))
test('desk zoom, links, cabinet browsing, laptop, archive and return controls', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('https://**/*', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  await expect(page.locator('#menu, #index, .hint')).toHaveCount(0)
  await expect(page.getByText(/objects to explore/)).toHaveCount(0)
  const objects = page.locator('.object')
  await expect(objects).toHaveCount(9)
  await expect(page).toHaveTitle('Harry Stevens')
  for (const object of await page.locator('a.object:not(.discovery)').all()) {
    await expect(object.locator('span')).toBeHidden()
    const outline = object.locator('svg')
    await expect(outline).toBeVisible()
    await expect(outline).toHaveCSS('filter', /drop-shadow/)
    const opacity = await outline.evaluate((el) => Number(getComputedStyle(el).opacity))
    expect(opacity).toBeGreaterThan(0)
    expect(opacity).toBeLessThan(0.6)
  }
  await expect(page.locator('.lamp span, .switch span, .discovery span, .sound, audio')).toHaveCount(0)
  for (const control of ['.lamp', '.switch', '.window', '.plant', '.timepiece']) {
    const outline = page.locator(control + ' svg')
    await expect(outline).toHaveCSS('opacity', '0')
    await page.locator(control).hover()
    await expect(outline).toHaveCSS('opacity', '1')
  }
  const frame = page.locator('.frame svg')
  const restingGlow = await frame.evaluate((el) => getComputedStyle(el).filter)
  await page.locator('.frame').hover()
  const label = page.locator('.frame span')
  await expect(label).toBeVisible()
  await expect(frame).toHaveCSS('opacity', '1')
  await expect(frame).not.toHaveCSS('filter', restingGlow)
  await expect(label).toHaveCSS('color', await frame.evaluate((el) => getComputedStyle(el).stroke))
  await expect(label).toHaveCSS('font-family', /Study/)
  await expect(label).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const box = await label.boundingBox()
  expect(box.y + box.height).toBeLessThan((await page.locator('.frame').boundingBox()).y)
  const room = await page.locator('#room').boundingBox()
  const target = (x, y) =>
    page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y).closest('.object')?.getAttribute('href') ?? null,
      [room.x + (room.width * x) / 1672, room.y + (room.height * y) / 941],
    )
  expect(await target(998, 748)).toBe('#articles')
  expect(await target(1192, 753)).toBe('#articles')
  expect(await target(948, 729)).toBeNull()
  expect(await target(1025, 766)).toBeNull()
  expect(await target(1274, 535)).toBe('#blocks')
  expect(await target(1310, 768)).toBeNull()
  await page.mouse.click(room.x + room.width * 0.39, room.y + room.height * 0.83)
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.desk').click()
  await expect(page.locator('.clip')).toHaveCount(articles.length)
  await expect(page.locator('.clip').first()).toHaveAttribute('href', articles[0].url)
  for (const [i, article] of articles.entries()) {
    if (article.img)
      await expect(page.locator('.clip').nth(i).locator('img')).toHaveAttribute('src', '/' + article.img)
  }
  await page.locator('.back').click()
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.cabinet').click()
  await expect(page.locator('.tabs button')).toHaveCount(15)
  await page.getByLabel('Previous block').click()
  await expect(page.locator('.file')).toHaveAttribute('href', blocks.at(-1).url)
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.file')).toHaveAttribute('href', blocks[0].url)
  for (let i = 0; i < 15; i++) {
    await page.locator('.tabs button').nth(i).click()
    await expect(page.locator('.file')).toHaveAttribute('href', blocks[i].url)
    await expect(page.locator('.file time')).toHaveText(blocks[i].date)
    await expect(page.locator('.file')).not.toContainText('Nº')
    await expect(page.locator('.file img')).toHaveAttribute('src', blocks[i].img)
    await expect(page.locator('.file canvas')).toHaveCount(0)
    await expect(page.locator('.file img')).toHaveJSProperty('naturalWidth', 960)
    await expect(page.locator('.file img')).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.laptop').click()
  await expect(page.locator('.entry')).toHaveCount(blog.length)
  await page.goBack()
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.frame').click()
  await expect(page).toHaveTitle('Harry Stevens – Old website')
  const catalog = JSON.parse(readFileSync('data/blocks.json', 'utf8'))
  await expect(page.locator('#blocks .article')).toHaveCount(catalog.length)
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 750 })
    const close = await page.locator('.return').boundingBox()
    const cross = await page.locator('.return svg').boundingBox()
    expect(cross.width).toBeCloseTo(cross.height, 1)
    expect(close.width).toBeCloseTo(close.height, 1)
    for (const tab of await page.locator('.nav-link-cat a').all()) {
      const box = await tab.boundingBox()
      expect(box.y).toBeCloseTo(close.y, 1)
      expect(box.height).toBeCloseTo(close.height, 1)
    }
  }
  await page.locator('.return').click()
  await expect(page).toHaveTitle('Harry Stevens')
  expect(errors).toEqual([])
})
test('clock tracks local hours, minutes and seconds and crosses noon', async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-US' })
  const page = await context.newPage()
  await page.clock.install({ time: new Date('2026-05-06T06:29:54Z') })
  await page.clock.pauseAt(new Date('2026-05-06T06:29:59Z'))
  await page.goto('/')
  const dial = page.locator('.clock .dial')
  const angle = () => dial.evaluate((el) => parseFloat(el.getAttribute('transform').slice(7)))
  await expect(dial.locator('path')).toHaveCount(144)
  await expect(dial.locator('text')).toHaveCount(12)
  expect(await angle()).toBeCloseTo(-359.99167, 5)
  await expect(page.locator('.clock .half')).toHaveText('AM')
  await page.clock.fastForward(1000)
  expect(await angle()).toBe(0)
  await expect(page.locator('.clock .half')).toHaveText('PM')
  await page.clock.fastForward(90 * 60 * 1000)
  expect(await angle()).toBe(-45)
  for (const text of await dial.locator('text').all()) {
    expect(await text.evaluate((el) => el.getScreenCTM().b)).toBeCloseTo(0)
  }
  await context.close()
})
test('desk lamp can light the desk in both room modes', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 600 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  const lamp = page.locator('.lamp')
  const room = await page.locator('#room').boundingBox()
  const leather = {
    x: Math.round(room.x + (room.width * 419) / 1672),
    y: Math.round(room.y + (room.height * 750) / 941),
    width: 24,
    height: 17,
  }
  const brightness = async () => {
    const image = await page.screenshot({ clip: leather })
    return (await sharp(image).stats()).channels[0].mean
  }
  const on = await brightness()
  await lamp.focus()
  await expect(lamp).toHaveAccessibleName('Lamp')
  await expect(lamp.locator('svg')).toHaveCSS('opacity', '1')
  await page.keyboard.press('Space')
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(brightness).toBeLessThan(on * 0.4)
  const lights = page.locator('.switch')
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await lights.click()
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
  await expect(lights).toHaveAccessibleName('Lights')
  await page.mouse.move(620, 210)
  await expect.poll(brightness).toBeLessThan(on * 0.23)
  await lamp.click()
  await page.mouse.move(620, 210)
  await expect(lamp).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(brightness).toBeGreaterThan(on * 0.55)
  await expect(page.locator('#candle')).toBeVisible()
  await page.locator('.switch').click()
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')
  await lamp.click()
  await expect.poll(brightness).toBeGreaterThan(on * 0.95)
})
test('steam and snow move, respect reduced motion, and the decorative links open the right pages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  const capture = (selector) => page.locator(selector).evaluate((el) => el.toDataURL())
  for (const selector of ['.steam', '.snow']) {
    const before = await capture(selector)
    await expect.poll(() => capture(selector)).not.toBe(before)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  const frozen = await capture('.snow')
  await page.waitForTimeout(125)
  expect(await capture('.snow')).toBe(frozen)
  const base = 'https://blocks.roadtolarissa.com/HarryStevens/'
  const links = [
    [242, 295, base + '9b1b42718358717b3aa70a483f9f8263'],
    [678, 421, base + 'raw/32966d31139ae61534d8d267e74f19f6/index.html'],
    [112, 508, base + 'raw/4efcfa44173b35ca984d7649a5d16be3/index.html'],
    [938, 464, 'https://twitter.com/harry_stevens/'],
    [1020, 464, 'https://github.com/harryStevens'],
  ]
  // Exercise the real click targets without sending CI traffic to third parties.
  await page
    .context()
    .route('https://**/*', (route) => route.fulfill({ body: '', contentType: 'text/html' }))
  for (const [x, y, url] of links) {
    const tab = page.waitForEvent('popup')
    await page.mouse.click(x, y)
    const popup = await tab
    await expect(popup).toHaveURL(url)
    expect(await popup.evaluate(() => window.opener)).toBeNull()
    await popup.close()
  }
})
test('the cabinet handle casts its shadow away from the candle', async ({ page }) => {
  const failures = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') failures.push(msg.text())
  })
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  await page.locator('.switch').click()
  await expect(page.locator('#candle')).toBeVisible()
  // Compare the metal on opposite sides of the top handle, away from
  // both the visible candle cursor and the glowing edges of the cabinet.
  const contrast = async () => {
    const pixels = await page.screenshot({ clip: { x: 1370, y: 378, width: 90, height: 7 } })
    const red = async (left) => {
      const region = await sharp(pixels)
        .extract({ left, top: 0, width: 6, height: 7 })
        .extractChannel(0)
        .raw()
        .toBuffer()
      return region.reduce((a, b) => a + b, 0) / region.length
    }
    return (await red(0)) / (await red(75))
  }
  await page.mouse.move(1304, 468)
  await expect.poll(contrast).toBeGreaterThan(2)
  await page.mouse.move(1518, 468)
  await expect.poll(contrast).toBeLessThan(0.6)
  await page.locator('.switch').click()
  await expect(page.locator('#candle')).toBeHidden()
  expect(failures).toEqual([])
})
test('phone navigation works without WebGL', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await page.goto('http://127.0.0.1:3131/')
  await expect(page.locator('.nameplate h1')).toBeInViewport({ ratio: 1 })
  await page.touchscreen.tap(190, 700)
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.desk').tap()
  await expect(page.locator('.clip').first()).toBeVisible()
  await page.locator('.back').tap()
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.mobile .light').tap()
  await expect(page.locator('#candle')).toBeVisible()
  await page.locator('.mobile a[href="#blocks"]').tap()
  await expect(page.locator('.file')).toBeInViewport()
  await page.locator('.back').tap()
  await expect(page.locator('#inside')).toBeHidden()
  await expect(page.locator('.mobile')).toHaveCount(1)
  await page.locator('.mobile a[href="#blog"]').tap()
  await expect(page.locator('.entry').first()).toBeInViewport()
  await page.close()
})
test('local editor saves a draft, restores rich text and previews and exports the same post', async ({
  page,
}) => {
  const folder = mkdtempSync(resolve(tmpdir(), 'writing-test-'))
  const server = spawn(process.execPath, [resolve('tools/write.js')], {
    cwd: folder,
    env: { ...process.env, WRITER_PORT: '4175' },
  })
  try {
    await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => {
        throw Error('Editor failed to start')
      }),
    ])
    const url = 'http://127.0.0.1:4175'
    const forbidden = await page.request.post(url + '/list', {
      data: {},
      headers: { Origin: 'https://other.example' },
    })
    expect(forbidden.status()).toBe(403)
    await page.goto(url)
    await page.fill('#title', 'An evening in London')
    await page.locator('.ql-editor').click()
    await page.keyboard.type('A little ')
    await page.keyboard.press('Control+b')
    await page.keyboard.type('rain')
    await expect(page.locator('output')).toContainText('Draft saved')
    await expect(page.locator('#library')).toHaveValue(/^drafts\//)
    const doc = await page.inputValue('#library')
    await page.click('#new')
    await page.selectOption('#library', doc)
    await expect(page.locator('.ql-editor strong')).toHaveText('rain')
    await page.click('#preview')
    await expect(page.frameLocator('iframe').locator('article strong')).toHaveText('rain')
    await page.click('dialog button')
    await page.click('#export')
    await expect(page.locator('output')).toContainText('Saved posts/')
    const saved = JSON.parse(readFileSync(resolve(folder, 'posts/an-evening-in-london.json'), 'utf8'))
    expect(saved.html).toContain('<strong>rain</strong>')
  } finally {
    server.kill()
    rmSync(folder, { recursive: true, force: true })
  }
})
