import { test, expect } from '@playwright/test'
import { existsSync, readFileSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import sharp from 'sharp'
const { articles, libraries, blog } = JSON.parse(readFileSync('dist/library.json', 'utf8'))
const archived = JSON.parse(readFileSync('classic/listings.json', 'utf8'))
test('office waits for the current painting and fonts across a resize', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const phone = Promise.withResolvers()
  const font = Promise.withResolvers()
  await page.route('**/assets/phone-study.webp*', async (route) => {
    await phone.promise
    await route.continue()
  })
  await page.route('**/assets/karla.woff2', async (route) => {
    await font.promise
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const bar = page.getByRole('progressbar')
  const stage = page.locator('#stage')
  const remaining = () => bar.evaluate((el) => el.max - el.value)
  await expect.poll(remaining).toBe(1)
  await expect(stage).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('#room')).toHaveAttribute('data-layout', 'phone')
  font.resolve()
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(remaining).toBe(1)
  await expect(stage).toBeHidden()
  phone.resolve()
  await expect(stage).toHaveCSS('opacity', '1')
  await expect(bar).toHaveCount(0)
  await expect(page.locator('.mini')).toContainText(articles[0].headline)
  await expect(page.locator('.mini small')).toContainText(articles[0].publication)
  if (articles[0].img) await expect(page.locator('.mini img')).toBeVisible()
  else await expect(page.locator('.mini img')).toHaveCount(0)
})

test('the office stays painted during the secret room handoff', async ({ page }) => {
  const checkPanorama = async (selector) => {
    const [right, left] = await page.locator(selector).evaluate((el) =>
      ['::before', '::after'].map((side) => getComputedStyle(el, side).backgroundImage),
    )
    expect(right).toContain('/assets/bookcase-end.webp')
    expect(left).toContain('/assets/stacks.webp')
  }
  const pixels = async () =>
    sharp(await page.screenshot())
      .resize(48, 32, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer()
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [1800, 760],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto('about:blank')
    // Hold the interactive office back to inspect what the browser paints first.
    const ready = Promise.withResolvers()
    await page.route(
      '**/app.js*',
      async (route) => {
        await ready.promise
        await route.continue()
      },
      { times: 1 },
    )
    let first
    try {
      await page.goto('/#office', { waitUntil: 'commit' })
      await expect(page.locator('#arrival')).toBeVisible()
      await expect(page.locator('#arrival progress')).toBeHidden()
      await expect(page.locator('#stage')).toBeHidden()
      if (width === 1800) await checkPanorama('#arrival')
      first = await pixels()
    } finally {
      ready.resolve()
    }
    await expect(page.locator('#arrival')).toHaveCount(0)
    await expect(page.locator('#stage')).toBeVisible()
    if (width === 1800) await checkPanorama('.wings')
    await expect(page).toHaveURL('/')
    const live = await pixels()
    const difference = live.reduce((sum, value, i) => sum + Math.abs(value - first[i]), 0)
    expect(difference / live.length).toBeLessThan(12)
  }
})

test('office offers the classic site if the painting fails', async ({ page }) => {
  await page.route('**/assets/*study.webp*', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('#arrival a')).toBeVisible()
  await expect(page.locator('#stage')).toBeHidden()
  await expect(page.locator('#arrival progress')).toBeHidden()
})

test('desk zoom, links, cabinet browsing, laptop, archive and return controls', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('https://**/*', (route) => route.abort())
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  await expect(page.locator('#menu, #index, .hint')).toHaveCount(0)
  const hint = page.getByText(/objects to explore/).and(page.locator(':not(.mini, .mini *)'))
  await expect(hint).toHaveCount(0)
  const objects = page.locator('.object')
  await expect(objects).toHaveCount(20)
  await expect(page).toHaveTitle('Harry Stevens')
  for (const object of await page.locator('.desk, .laptop, .cabinet, .frame').all()) {
    const outline = object.locator('svg')
    const label = object.locator('span')
    await expect(outline).toHaveCSS('opacity', '0')
    await expect(label).toBeVisible()
    const before = await label.boundingBox()
    await object.hover()
    await expect(outline).toHaveCSS('opacity', '1')
    await expect(outline).toHaveCSS('filter', /drop-shadow/)
    expect(await label.boundingBox()).toEqual(before)
    await page.mouse.move(600, 70)
    await expect(outline).toHaveCSS('opacity', '0')
  }
  await expect(page.locator('.lamp span, .switch span, .discovery span, .sound, audio')).toHaveCount(0)
  for (const control of ['.lamp', '.switch']) {
    const button = page.locator(control)
    const outline = button.locator('svg')
    await expect(outline).toHaveCSS('opacity', '0')
    await button.hover()
    await expect(outline).toHaveCSS('opacity', '1')
    await expect(outline).toHaveCSS('filter', /drop-shadow/)
    await page.mouse.move(600, 70)
    await expect(outline).toHaveCSS('opacity', '0')
  }
  const discoveries = ['.window', '.plant', '.timepiece', '.julian', '.globe', '.boxes', '.mantel-books']
  for (const control of discoveries) {
    const outline = page.locator(control + ' svg')
    await expect(outline).toHaveCSS('opacity', '0')
    await page.locator(control).hover()
    await expect(outline).toHaveCSS('opacity', '1')
    await expect(outline).toHaveCSS('filter', /drop-shadow/)
  }
  await expect(page.locator('.frame')).toHaveAccessibleName('Old site')
  await expect(page.locator('.frame span')).toHaveText('Old site')
  const room = await page.locator('#room').boundingBox()
  const target = (x, y) =>
    page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y).closest('.object')?.getAttribute('href') ?? null,
      [room.x + (room.width * x) / 1672, room.y + (room.height * y) / 941],
    )
  expect(await target(998, 748)).toBe('#articles')
  expect(await target(1192, 753)).toBe('#articles')
  expect(await target(948, 729)).toBeNull()
  expect(await target(1025, 766)).toBe('#articles')
  expect(await target(1274, 535)).toBe('#libraries')
  expect(await target(1310, 768)).toBeNull()
  expect(await target(1615, 510)).toBeNull()
  expect(await target(532, 445)).toBe('https://www.goodreads.com/user/show/170988382-harry-stevens')
  expect(await target(510, 445)).toBeNull()
  await page.mouse.click(room.x + room.width * 0.39, room.y + room.height * 0.83)
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.desk span').click()
  await expect(page.locator('.articles h1')).toHaveText('Selected clips')
  await expect(page.locator('.clip')).toHaveCount(articles.length)
  expect(
    await page.locator('.clip').evaluateAll((clips) =>
      clips.map((clip) => [clip.getAttribute('href'), clip.querySelector('img')?.getAttribute('src')]),
    ),
  ).toEqual(articles.map(({ url, img }) => [url, img ? '/' + img : undefined]))
  await page.locator('.back').click()
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.cabinet').click()
  await expect(page.locator('.folder')).toHaveCount(libraries.length)
  await expect(page.locator('.filetab')).toHaveText(libraries.map((l) => l.name))
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.filetab').last()).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.filetab').first()).toHaveAttribute('aria-expanded', 'true')
  const drawer = page.locator('.drawer')
  const drawerTop = await drawer.evaluate((el) => el.offsetTop)
  // Exercise a full set of staggered tabs and the end of even a large catalog.
  for (const index of new Set([...libraries.slice(0, 5).keys(), libraries.length - 1])) {
    const library = libraries[index]
    const folder = page.locator('.folder').nth(index)
    await folder.locator('button').click()
    await expect(page.locator('.contents:visible')).toHaveCount(1)
    await expect(folder.locator('.contents')).toBeVisible()
    await expect(folder.locator('.contents p')).toHaveText(library.summary)
    expect(await drawer.evaluate((el) => el.offsetTop)).toBe(drawerTop)
    for (const [i, [title, url]] of Object.entries(library.links).entries()) {
      const link = folder.getByRole('link').nth(i)
      await expect(link).toHaveAccessibleName(library.name + ' — ' + title + ' (opens in a new tab)')
      await expect(link).toHaveAttribute('href', url)
      await expect(link).toHaveAttribute('target', '_blank')
      expect(await link.evaluate((el) => getComputedStyle(el, '::before').content)).toBe('none')
    }
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.laptop').click()
  await expect(page.locator('.entry')).toHaveCount(blog.length)
  await expect(page.locator('.entry a')).toHaveText(blog.map((link) => link.headline))
  await page.goBack()
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.frame').click()
  await expect(page).toHaveTitle('Harry Stevens – Old website')
  for (const [section, entries] of Object.entries(archived)) {
    const cards = page.locator('#' + section + ' a')
    await expect(cards.locator('.headline')).toHaveText(entries.map((item) => item.headline))
    await expect(cards.locator('.dateline')).toHaveText(
      entries.map(({ publication, date }) => (publication ? publication + ' | ' : '') + date),
    )
    expect(await cards.evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(
      entries.map((item) => item.url),
    )
  }
  const catalog = JSON.parse(readFileSync('data/blocks.json', 'utf8'))
  await expect(page.locator('#blocks .article')).toHaveCount(catalog.length)
  for (const width of [1280, 661, 660, 600, 411, 390, 320]) {
    await page.setViewportSize({ width, height: 750 })
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    const bar = page.locator('nav')
    await expect(bar).toHaveCSS('box-shadow', 'none')
    const back = bar.getByRole('link', { name: 'Back to office' })
    await expect(back).toHaveText('← Back to office')
    await expect(back.locator('span')).toBeVisible({ visible: width >= 661 })
    const close = await back.boundingBox()
    const tabs = page.locator('.nav-link-cat a')
    await expect(tabs).toHaveCount(3)
    const first = await tabs.first().boundingBox()
    const last = await tabs.last().boundingBox()
    expect((first.x + last.x + last.width) / 2).toBeCloseTo(width / 2, 1)
    const header = await page.locator('.header').boundingBox()
    expect(first.y).toBeGreaterThan(header.y + header.height)
    await expect(back).toHaveCSS('border-radius', '0px')
    expect(close.x).toBeLessThanOrEqual(16)
    expect(close.y).toBeLessThanOrEqual(16)
    expect((await bar.boundingBox()).y).toBeGreaterThan(close.y + close.height)
    await page.evaluate(() => window.scrollTo({ top: 540, behavior: 'instant' }))
    await expect(bar).not.toHaveCSS('box-shadow', 'none')
    expect(await page.locator('.return').boundingBox()).toEqual(close)
    for (const tab of await page.locator('.nav-link-cat a').all()) {
      for (const prop of ['font-family', 'font-size', 'font-weight']) {
        await expect(back).toHaveCSS(
          prop,
          await tab.evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), prop),
        )
      }
      const box = await tab.boundingBox()
      expect(box.x).toBeGreaterThan(close.x + close.width)
      expect(box.y).toBeCloseTo(close.y, 1)
      expect(box.height).toBeCloseTo(close.height, 1)
    }
  }
  await page.locator('.return').click()
  await expect(page).toHaveTitle('Harry Stevens')
  expect(errors).toEqual([])
})
test('clock face follows the wall switch without an extra fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const filters = await page.locator('.clock').evaluate((face) => {
    const lights = document.querySelector('.switch')
    const filter = () => [getComputedStyle(face).filter, face.getAnimations().length]
    const day = filter()
    lights.click()
    const night = filter()
    lights.click()
    return [day, night, filter()]
  })
  expect(filters).toEqual([
    ['none', 0],
    [expect.stringMatching(/^brightness/), 0],
    ['none', 0],
  ])
})
test('the art cup lets visitors paint, erase the room, repaint and return', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  const cup = page.getByRole('button', { name: 'Paint', exact: true })
  await cup.hover()
  await expect(cup.locator('span')).toHaveCount(0)
  await expect(cup.locator('svg')).toHaveCSS('opacity', '1')
  const paint = page.getByRole('dialog', { name: 'Paint' })
  const tool = (name) => paint.getByRole('button', { name, exact: true })
  const undo = tool('Undo')
  const drag = async (x, y, endX, endY) => {
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(endX, endY, { steps: 4 })
    await page.mouse.up()
  }
  // Sample the actual laptop display so a transparent ink layer alone
  // cannot pass the eraser check.
  const screen = async () => {
    const image = await page.screenshot({ clip: { x: 700, y: 560, width: 120, height: 80 } })
    return sharp(image).removeAlpha().raw().toBuffer()
  }
  const before = await screen()
  await cup.click()
  await expect(undo).toBeDisabled()
  await expect(tool('Pencil')).toHaveAttribute('aria-pressed', 'true')
  await drag(705, 575, 810, 575)
  const pencil = await screen()
  await tool('Paintbrush').click()
  await tool('Cyan').click()
  await drag(705, 600, 810, 600)
  const both = await screen()
  await tool('Eraser').click()
  await drag(760, 570, 760, 630)
  await expect(page.locator('#inside')).toBeHidden()
  const painted = await screen()
  const rgb = (x, y, pixels = painted) => {
    const i = ((y - 560) * 120 + x - 700) * 3
    return [...pixels.subarray(i, i + 3)]
  }
  expect(rgb(720, 575)).toEqual([255, 57, 57])
  expect(rgb(720, 580)).not.toEqual([255, 57, 57])
  expect(rgb(720, 605)).toEqual([0, 234, 255])
  for (const y of [575, 600, 625]) {
    expect([rgb(755, y), rgb(763, y)]).toEqual(
      expect.arrayContaining([
        [221, 221, 221],
        [255, 255, 255],
      ]),
    )
  }
  await paint.getByLabel('Choose a color').fill('#fe470b')
  await expect(tool('Paintbrush')).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.click(760, 600)
  expect(rgb(760, 600, await screen())).toEqual([254, 71, 11])
  await page.keyboard.press('Meta+z')
  expect(await screen()).toEqual(painted)
  await page.keyboard.press('Control+Shift+z')
  expect(await screen()).toEqual(painted)
  // Undoing a second, overlapping erasure should preserve the first one.
  await tool('Eraser').click()
  await drag(720, 600, 795, 600)
  await undo.click()
  expect(await screen()).toEqual(painted)
  await page.keyboard.press('Control+z')
  expect(await screen()).toEqual(both)
  await expect(tool('Eraser')).toHaveAttribute('aria-pressed', 'true')
  await undo.click()
  expect(await screen()).toEqual(pencil)
  await page.keyboard.press('Meta+z')
  await expect(undo).toBeDisabled()
  expect(await screen()).toEqual(before)
  await page.mouse.click(760, 600)
  await expect(undo).toBeEnabled()
  await tool('Back to office').click()
  await expect(paint).toBeHidden()
  await expect(cup).toBeFocused()
  expect(await screen()).toEqual(before)
  await page.keyboard.press('Enter')
  await expect(paint).toBeVisible()
  await expect(undo).toBeDisabled()
  expect(await screen()).toEqual(before)
  await page.keyboard.press('Escape')
  expect(
    await page.evaluate(() =>
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, cancelable: true }),
      ),
    ),
  ).toBe(true)
  await page.locator('.laptop').click()
  await expect(page.locator('.entry').first()).toBeVisible()
  expect(errors).toEqual([])
})
test('Paint covers the panorama without exposing the checkerboard behind the shelves', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1720, height: 560 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#stage')).toBeVisible()
  const sample = async (x) => {
    const image = await page.screenshot({ clip: { x, y: 280, width: 16, height: 16 } })
    return (await sharp(image).stats()).channels[0].mean
  }
  const shelf = await sample(260)
  await page.locator('.art-cup').click()
  expect(await sample(260)).toBeCloseTo(shelf, 0)
  await page.getByRole('button', { name: 'Eraser' }).click()
  for (const x of [260, 1650]) {
    await page.mouse.click(x + 8, 288)
    expect(await sample(x)).toBe(238)
  }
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
  await expect(page.locator('.big-ben .hour')).toHaveAttribute('transform', 'rotate(0)')
  await expect(page.locator('.big-ben .minute')).toHaveAttribute('transform', 'rotate(0)')
  await expect(page.locator('.clock .half')).toHaveText('PM')
  await page.clock.fastForward(90 * 60 * 1000)
  expect(await angle()).toBe(-45)
  await expect(page.locator('.big-ben .hour')).toHaveAttribute('transform', 'rotate(45)')
  await expect(page.locator('.big-ben .minute')).toHaveAttribute('transform', 'rotate(180)')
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
  await expect(lamp.locator('svg')).toHaveCSS('opacity', '0')
  await page.keyboard.press('Space')
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(brightness).toBeLessThan(on * 0.4)
  const lights = page.locator('.switch')
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.lever')).toHaveCSS('transform', 'matrix(1, 0, 0, -1, 0, 0)')
  await lights.click()
  await expect(page.locator('.lever')).toBeHidden()
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
  await expect(lights).toHaveAccessibleName('Lights')
  await expect(lights.locator('svg')).toHaveCSS('opacity', '1')
  await page.mouse.move(620, 210)
  await expect(lights.locator('svg')).toHaveCSS('opacity', '0')
  await expect.poll(brightness).toBeLessThan(on * 0.23)
  for (const selector of ['.desk', '.laptop', '.cabinet', '.frame']) {
    const object = page.locator(selector)
    await expect(object.locator('svg')).toHaveCSS('opacity', '0')
    await object.hover()
    await expect(object.locator('svg')).toHaveCSS('opacity', '1')
  }
  await page.mouse.move(600, 70)
  await page.locator('.desk').focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.laptop svg')).toHaveCSS('opacity', '1')
  await expect(page.locator('.desk svg')).toHaveCSS('opacity', '0')
  await lamp.click()
  await expect(lamp.locator('svg')).toHaveCSS('opacity', '1')
  await page.mouse.move(620, 210)
  await expect(lamp.locator('svg')).toHaveCSS('opacity', '0')
  await expect(lamp).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(brightness).toBeGreaterThan(on * 0.55)
  await expect(page.locator('#orb')).toBeVisible()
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
    [678, 421, base + '32966d31139ae61534d8d267e74f19f6'],
    [112, 508, base + '4efcfa44173b35ca984d7649a5d16be3'],
    [1363, 189, base + '57c0fd41825c1cd1f79b6d07b6a32223'],
    [1484, 245, 'https://harryjstevens.com/boxes/'],
    [256, 560, base + 'a15fac8f9954e94fa32d243c596ab9a7'],
    [561, 446, 'https://www.goodreads.com/user/show/170988382-harry-stevens'],
    [488, 169, base + '14346a5a472066401c6b6e7ab7a9f89b'],
    [507, 331, base + '838d1b9962ea424c63188321014bcad2'],
    [690, 173, base + '205a29adfb3c0569af2acba4de5f4cee'],
    [691, 315, base + '6fb5a3c76246f542fecede554325cadf'],
    [948, 166, base + '606665118b6aca3b8a3e306b3c65f52c'],
    [952, 311, base + '6cd06b3bdffb542cd730120261aca1cf'],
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
test('the cabinet handle and raised Boxes squares cast shadows away from the orb', async ({ page }) => {
  const failures = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') failures.push(msg.text())
  })
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  await page.locator('.switch').click()
  await expect(page.locator('#orb')).toBeVisible()
  // Compare strips on either side of the relief, clear of the orb and hover glow.
  const contrast = async (x, y, width, height, offset, channel) => {
    const pixels = await page.screenshot({ clip: { x, y, width: offset + width, height } })
    const mean = async (left) => {
      const region = await sharp(pixels)
        .extract({ left, top: 0, width, height })
        .extractChannel(channel)
        .raw()
        .toBuffer()
      return region.reduce((a, b) => a + b, 0) / region.length
    }
    return (await mean(0)) / (await mean(offset))
  }
  const handle = () => contrast(1370, 378, 6, 7, 75, 'red')
  await page.mouse.move(1304, 468)
  await expect.poll(handle).toBeGreaterThan(2)
  await page.mouse.move(1518, 468)
  await expect.poll(handle).toBeLessThan(0.6)
  // The raised yellow square shades the green glass underneath.
  const boxes = () => contrast(1470, 237, 2, 17, 27, 'green')
  await page.mouse.move(1370, 260)
  await expect.poll(boxes).toBeGreaterThan(1.4)
  await page.mouse.move(1597, 270)
  await expect.poll(boxes).toBeLessThan(0.7)
  await page.locator('.switch').click()
  await expect(page.locator('#orb')).toBeHidden()
  expect(failures).toEqual([])
})
test('night orb follows touch drags and preserves taps across responsive layouts', async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await page.goto('/')
  const orb = page.locator('#orb')
  const articlesLink = page.locator('.desk')
  const light = page.locator('.switch')
  await light.tap()
  await expect(orb).toBeVisible()
  const at = (x, y) => expect(orb).toHaveAttribute('style', `transform: translate(${x}px, ${y}px);`)
  const session = await page.context().newCDPSession(page)
  const touch = (type, x, y) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    })

  for (const [width, height, layout] of [
    [390, 844, 'phone'],
    [844, 390, 'panorama'],
    [768, 1024, 'portrait'],
    [900, 900, 'square'],
    [1024, 768, 'landscape'],
    [1440, 900, 'study'],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('#room')).toHaveAttribute('data-layout', layout)
    const x = width / 2,
      y = height / 2
    await page.touchscreen.tap(x, 20)
    await at(x, 20)
    await touch('touchStart', x, 20)
    await touch('touchMove', x + 90, 20)
    await touch('touchMove', x - 90, 20)
    await touch('touchEnd')
    await at(x - 90, 20)

    // Begin on the painted newspaper, allowing a small wobble before dragging.
    const link = await articlesLink.boundingBox()
    const left = Math.round(link.x + link.width / 2)
    const top = Math.round(link.y + link.height / 2)
    await touch('touchStart', left, top)
    await touch('touchMove', left + 3, top + 2)
    await at(x - 90, 20)
    await touch('touchMove', x, y)
    await at(x, y)
    await touch('touchMove', 60, y)
    await touch('touchEnd')
    await at(60, y)
    await expect(page.locator('#inside')).toBeHidden()
    await expect(page.locator('#stage')).toHaveJSProperty('scrollLeft', 0)
    await articlesLink.tap()
    await expect(page.locator('#view.articles')).toBeVisible()
    await at(60, y)
    await page.locator('.back').tap()
    await expect(page.locator('#inside')).toBeHidden()
  }
  await light.tap()
  await expect(orb).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('#room')).toHaveAttribute('data-layout', 'phone')
  await page.locator('.frame .plaque').tap()
  await expect(page).toHaveURL('/classic/')
  await page.close()
})
test('extra folders and custom project links fit the drawer on desktop and phone', async ({ page }) => {
  const links = Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => ['Documentation ' + i, 'https://example.com/' + i]),
  )
  const projects = Array.from({ length: 7 }, (_, i) => ({
    name: 'A project with a long name ' + i,
    summary: 'Project description',
    links,
  }))
  await page.route('**/library.json', (route) => route.fulfill({ json: { libraries: projects } }))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [1200, 320]) {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/#blocks')
    await expect(page).toHaveURL('/#libraries')
    const last = page.locator('.filetab').last()
    await last.click()
    await expect(last).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.slip:visible')).toHaveCount(8)
    const view = page.locator('#view')
    expect(await view.evaluate((el) => el.scrollWidth)).toBe(await view.evaluate((el) => el.clientWidth))
    const card = page.locator('.slip').last()
    await card.scrollIntoViewIfNeeded()
    await expect(card).toBeInViewport({ ratio: 1 })
    await expect(card).toHaveAttribute('href', 'https://example.com/7')
    await expect(card.locator('.ink')).not.toBeEmpty()
  }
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
  const cup = page.locator('.art-cup')
  await expect(cup).toBeInViewport({ ratio: 1 })
  await cup.tap()
  await page.getByRole('button', { name: 'Paintbrush' }).tap()
  await page.touchscreen.tap(200, 330)
  const dot = await page.screenshot({ clip: { x: 198, y: 328, width: 4, height: 4 } })
  expect((await sharp(dot).stats()).channels.slice(0, 3).map((c) => c.mean)).toEqual([255, 57, 57])
  await page.getByRole('button', { name: 'Eraser' }).tap()
  await page.touchscreen.tap(200, 330)
  await page.getByRole('button', { name: 'Undo' }).tap()
  expect(await page.screenshot({ clip: { x: 198, y: 328, width: 4, height: 4 } })).toEqual(dot)
  await page.getByRole('button', { name: 'Back to office' }).tap()
  await page.touchscreen.tap(190, 700)
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.desk').tap()
  await expect(page.locator('.clip').first()).toBeVisible()
  await page.locator('.back').tap()
  await expect(page.locator('#inside')).toBeHidden()
  await page.locator('.switch').tap()
  await expect(page.locator('#orb')).toBeVisible()
  await cup.tap()
  await page.keyboard.press('Escape')
  await expect(page.locator('#paint')).toBeHidden()
  await expect(page.locator('#orb')).toBeVisible()
  await page.locator('.cabinet').tap()
  await expect(page.locator('.contents:visible')).toBeInViewport()
  await page.locator('.filetab').last().tap()
  await expect(page.locator('.folder').last().locator('.slip')).toHaveCount(
    Object.keys(libraries.at(-1).links).length,
  )
  await expect(page.locator('.folder').last().locator('.slip').first()).toBeVisible()
  await page.locator('.back').tap()
  await expect(page.locator('#inside')).toBeHidden()
  await expect(page.locator('.mobile')).toHaveCount(0)
  await page.locator('.laptop').tap()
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

test('dev bookcase opens the local desktop, admin and writer without a hosted login', async ({ page }) => {
  // Isolate the dev build from the static test server, drafts and repository posts.
  const folder = mkdtempSync(resolve(tmpdir(), 'dev-office-'))
  for (const path of [
    'index.html',
    'tools',
    'office',
    'room',
    'writer',
    'node_modules',
    'blog',
    'css',
    'classic',
    'data',
    'img',
    'js',
    'lib',
  ])
    symlinkSync(resolve(path), resolve(folder, path))
  const dev = spawn(process.execPath, [resolve('tools/dev.js')], {
    cwd: folder,
    env: { ...process.env, DEV_PORT: '3132', WRITING_ROOM_ENABLED: 'true', BROWSER: 'none' },
  })
  dev.stdout.resume()
  dev.stderr.resume()
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.route('https://**/*', (route) => route.abort())
    const office = 'http://localhost:3132/'
    await expect
      .poll(
        async () => {
          if (dev.exitCode !== null) throw Error('Development server exited during startup')
          return fetch(office).then(
            (r) => r.ok,
            () => false,
          )
        },
        { timeout: 50000 },
      )
      .toBe(true)
    await page.goto(office)
    await page.locator('.bookcase').click()
    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/$/)
    const room = page.url()
    const drafts = () =>
      page.request.post(room + 'list', { headers: { Origin: new URL(room).origin }, data: {} })
    expect((await drafts()).status()).toBe(401)
    expect((await page.request.get(room + '?scene=phone')).status()).toBe(401)
    await expect(page.getByRole('group', { name: 'Keypad' })).toBeVisible()
    await page.fill('#password', 'anything goes!')
    await page.getByRole('button', { name: '7', exact: true }).click()
    await page.click('button[type=submit]')
    await expect(page.locator('#laptop')).toBeVisible()
    await expect(page.locator('#editor')).toHaveCount(0)
    await page.click('#laptop')
    await expect(page).toHaveURL(room + '?desktop')
    await page.click('.icons a[href="/?admin"]')
    await expect(page.locator('#items button').first()).toBeVisible()
    await page.fill('#headline', (await page.inputValue('#headline')) === 'Example' ? 'Another' : 'Example')
    await page.click('#review')
    await expect(page.locator('#publish')).toBeDisabled()
    await page.click('#cancel')
    page.once('dialog', (dialog) => dialog.accept())
    await page.click('#discard')
    await page.click('a[href="/?desktop"]')
    await page.click('.icons a[href="/?editor"]')
    await page.fill('#title', 'Local draft')
    await page.locator('.ql-editor').fill('Saved locally')
    await expect(page.locator('#review, #export')).toHaveCount(0)
    await expect(page.locator('footer')).toContainText('Publishing is disabled')
    await page.click('#preview')
    await expect(page.frameLocator('iframe').locator('article')).toContainText('Saved locally')
    await page.click('dialog button')
    for (const action of ['export', 'review', 'publish', '?action=publish', '?action=publishCollections']) {
      const response = await page.request.post(room + action, {
        headers: { Origin: new URL(room).origin },
        data: { confirm: true },
      })
      expect(response.status()).toBe(403)
    }
    await page.click('#back-to-desktop')
    await page.click('.icons a[href="/"]')
    await expect(page.locator('#laptop')).toBeVisible()
    expect((await (await drafts()).json()).drafts[0].title).toBe('Local draft')
    await page.click('#exit')
    await expect(page).toHaveURL(office)
    expect((await drafts()).status()).toBe(401)
    await page.goto(room + '?editor')
    await expect(page.locator('#password')).toBeVisible()
    await expect(page.locator('.ql-editor')).toHaveCount(0)
    // Empty unlock is dev-only. Exercise the animated return as well as
    // the reduced-motion exit above.
    await expect(page.locator('#password')).toHaveValue('')
    await page.click('button[type=submit]')
    await expect(page.locator('#laptop')).toBeVisible()
    await expect(page.locator('.routes')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.route(room + '?action=logout', (route) => route.fulfill({ status: 503 }), { times: 1 })
    await page.click('#exit')
    await expect(page.getByRole('alert')).toContainText('Could not lock')
    await expect(page.locator('#exit')).toBeEnabled()
    await page.click('#exit')
    await expect(page.locator('.leaving .scene')).toHaveCSS('animation-name', 'retreat')
    await page.waitForFunction(() => {
      const room = document.querySelector('.leaving main')
      return room && Number(getComputedStyle(room).opacity) < 1
    })
    await expect(page).toHaveURL(office)
    await expect(page.locator('.bookcase')).toBeVisible()
    expect((await drafts()).status()).toBe(401)
  } finally {
    if (dev.exitCode === null) {
      dev.kill()
      await once(dev, 'exit')
    }
    rmSync(folder, { recursive: true, force: true })
  }
})

test('the secret door opens only in an enabled build and resets on return', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.route('https://write.harryjstevens.com/**', (route) =>
    route.fulfill({ body: 'Writing room', contentType: 'text/html' }),
  )
  await page.goto('/')
  const door = page.locator('.bookcase')
  if (!readFileSync('dist/index.html', 'utf8').includes('class="bookcase"')) {
    await expect(door).toHaveCount(0)
    return
  }
  for (const [width, height] of [
    [1672, 941],
    [390, 844],
    [768, 1024],
    [900, 900],
    [1024, 768],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(door).toBeVisible()
    if (width === 390 || width === 768) {
      const shelf = await door.boundingBox()
      const laptop = await page.locator('.laptop').boundingBox()
      // The bottom row beside the laptop should open the door, while the
      // overlapping part of the screen still belongs to the blog.
      const y = laptop.y + laptop.height * 0.35
      expect(shelf.y + shelf.height).toBeGreaterThan(y)
      const screen = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('a')?.getAttribute('href'),
        [shelf.x + 3, y],
      )
      expect(screen).toBe('#blog')
      await page.mouse.click(shelf.x + shelf.width * 0.85, y)
    } else if (width === 1672) await page.mouse.click(1615, 510)
    else await door.click()
    await expect(door).toHaveClass(/opening/)
    await expect(page).toHaveURL('https://write.harryjstevens.com/')
    await page.goBack()
    await expect(door).not.toHaveClass(/opening/)
  }
})

test('rotation and layout boundaries keep the painted links on screen and clickable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#stage')).toBeVisible()
  const enabled = await page.locator('.bookcase').count()
  const sizes = [
    [320, 568],
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
    [430, 932],
    [280, 653],
    [360, 601],
    [540, 720],
    [768, 1024],
    [820, 1180],
    [1024, 1366],
    [720, 720],
    [1024, 768],
    [1280, 1024],
    [1366, 768],
    [1440, 900],
    [1536, 864],
    [1920, 1080],
    [2560, 1080],
    [3440, 1440],
    [3840, 1080],
    [568, 320],
    [667, 375],
    [844, 390],
    [915, 412],
    [812, 320],
    ...[590, 850, 1160, 1580, 1860].flatMap((w) => [
      [w - 1, 1000],
      [w, 1000],
    ]),
  ]
  const layouts = new Set()
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(async (enabled) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const room = document.querySelector('#room')
      const stage = document.querySelector('#stage')
      const problems = []
      const areas = ['.desk', '.laptop', '.cabinet', '.boxes', '.lamp', '.art-cup', '.switch', '.frame']
      if (enabled) areas.push('.bookcase')
      for (const selector of areas) {
        const el = room.querySelector(selector)
        const box = el.getBoundingClientRect()
        if (['.desk', '.laptop', '.cabinet', '.frame'].includes(selector)) {
          const label = el.querySelector('span').getBoundingClientRect()
          if (
            selector === '.desk' &&
            label.top < (room.querySelector('.mini img')?.getBoundingClientRect().bottom ?? 0)
          )
            problems.push('Articles label covers the front page image')
          let bounds = box
          if (selector === '.frame') {
            const frame = el.querySelector('path').getBoundingClientRect()
            bounds = el.querySelector('.plaque').getBoundingClientRect()
            if (bounds.top <= frame.bottom || bounds.bottom > innerHeight)
              problems.push('Old site plaque not below the frame or clipped')
            for (const fraction of [0.1, 0.5, 0.9]) {
              const hit = document.elementFromPoint(
                bounds.left + fraction * bounds.width,
                bounds.top + bounds.height / 2,
              )
              if (!el.contains(hit)) problems.push('Old site plaque blocked at ' + fraction)
            }
          }
          if (
            !label.width ||
            label.left < bounds.left ||
            label.right > bounds.right ||
            label.top < bounds.top ||
            label.bottom > bounds.bottom
          )
            problems.push(selector + ' label missing or outside object')
        }
        const left = Math.max(0, box.left),
          top = Math.max(0, box.top)
        const w = Math.min(innerWidth, box.right) - left
        const h = Math.min(innerHeight, box.bottom) - top
        const hit = document.elementFromPoint(
          left + w / 2,
          top + h * (selector === '.cabinet' ? 0.22 : 0.5),
        )
        if (!el.contains(hit)) problems.push(selector + ' is blocked by ' + hit?.outerHTML.slice(0, 75))
        if (selector !== '.bookcase' && (w < box.width - 1 || h < box.height - 1))
          problems.push(selector + ' partially hidden')
        if (selector === '.bookcase' && w < 30) problems.push('door too narrow')
      }
      const plate = room.querySelector('h1').getBoundingClientRect()
      if (plate.left < 0 || plate.right > innerWidth || plate.top < 0 || plate.bottom > innerHeight)
        problems.push('clipped nameplate')
      const root = document.scrollingElement
      stage.scrollTo(100, 100)
      if (
        root.scrollWidth > innerWidth ||
        root.scrollHeight > innerHeight ||
        stage.scrollLeft ||
        stage.scrollTop
      )
        problems.push('scrollable')
      const clock = room.querySelector('.clock').getBoundingClientRect()
      if (Math.abs(clock.width - clock.height) > 0.1) problems.push('distorted clock')
      // Probe the base in painting coordinates, including the two foreground overlaps.
      const path = room.querySelector('.timepiece path')
      const layout = room.dataset.layout
      const wide = layout === 'study' || layout === 'panorama'
      for (const [x, target] of [
        [616, layout === 'landscape' ? '.lamp' : '.timepiece'],
        [630, '.timepiece'],
        [680, wide ? '.laptop' : '.timepiece'],
        [744, wide ? '.laptop' : '.timepiece'],
      ]) {
        const point = new DOMPoint(x, 488)
        if (path.isPointInFill(point) !== (target === '.timepiece'))
          problems.push('incorrect clock outline at ' + x)
        const screen = point.matrixTransform(path.getScreenCTM())
        if (!document.elementFromPoint(screen.x, screen.y)?.closest(target))
          problems.push('expected ' + target + ' at clock base ' + x)
      }
      return { layout: room.dataset.layout, problems }
    }, enabled)
    layouts.add(result.layout)
    expect.soft(result.problems, width + ' × ' + height + ' ' + result.layout).toEqual([])
  }
  expect(layouts.size).toBe(6)
})

test('review opens the real room, rotates it and accepts a custom size', async ({ page }) => {
  await page.goto('/review/')
  await expect(page.locator('.card')).toHaveCount(6)
  await page.getByRole('button', { name: /Phone/ }).click()
  const office = page.frameLocator('#preview iframe')
  await expect(office.locator('#room')).toHaveAttribute('data-layout', 'phone')
  await office.locator('.laptop').click()
  await expect(office.locator('.entry').first()).toBeVisible()
  await office.locator('.back').click()
  await office.locator('.lamp').click()
  await page.getByRole('button', { name: 'Rotate' }).click()
  await expect(office.locator('#room')).toHaveAttribute('data-layout', 'panorama')
  await expect(office.locator('.lamp')).toHaveAttribute('aria-pressed', 'false')
  await expect(office.locator('.laptop')).toBeInViewport()
  await office.locator('.desk').click()
  await expect(office.locator('.clip').first()).toBeVisible()
  await office.locator('.back').click()
  await page.getByLabel('Width').fill('768')
  await page.getByLabel('Height').fill('1024')
  await page.getByRole('button', { name: 'Resize' }).click()
  await expect(office.locator('#room')).toHaveAttribute('data-layout', 'portrait')
  await expect(office.locator('.desk')).toBeInViewport()
  await page.getByRole('button', { name: 'All rooms' }).click()
  await expect(page.locator('.card').first()).toBeVisible()
})

test('turning a phone in orb mode keeps the lamp, links and return controls working', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  await page.locator('.switch').click()
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [768, 1024],
    [820, 820],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('#room')).toHaveClass(/lit/)
    await expect(page.locator('#orb')).toBeVisible()
    await page.locator('.lamp').click()
    await expect(page.locator('.lamp')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('.lamp').click()
    for (const selector of ['.laptop', '.desk', '.cabinet']) {
      await page.locator(selector).click({ timeout: 4000 })
      await expect(page.locator('#view h1')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('#inside')).toBeHidden()
    }
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('#orb')).toBeHidden()
})

test('local posts follow the weblog and classic index styles', async ({ page, context }) => {
  await context.route('https://**/*', (route) => route.abort())
  const posts = blog.filter(
    (item) => item.url.startsWith('/blog/') && existsSync('.' + item.url + 'index.html'),
  )
  expect(posts.length).toBeGreaterThan(0)
  for (const post of posts) {
    await page.goto('/#blog')
    await page.locator(`.entry a[href="${post.url}"]`).click()
    await expect(page.locator('.web article h1')).toHaveText(post.headline)
    for (const width of [1200, 375]) {
      await page.setViewportSize({ width, height: 820 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await expect(page.locator('article pre + pre')).toHaveCount(0)
    }
    for (const selector of ['nav a:first-child', 'footer a:first-child', '.blog-name']) {
      await page.locator(selector).click()
      await expect(page).toHaveURL('/blog/')
      await expect(page.locator('.blog .entry')).toHaveCount(blog.length)
      await expect(page.locator('#office, #room')).toHaveCount(0)
      await page.locator(`.entry a[href="${post.url}"]`).click()
    }
    await page.goto('/classic/#blog')
    const opened = page.waitForEvent('popup')
    await page.locator(`#blog a[href="/classic${post.url}"]`).click()
    const classic = await opened
    await expect(classic.locator('.header h1')).toHaveText('Harry Stevens')
    const original = archived.blog.find((item) => item.url === '/classic' + post.url)
    await expect(classic.locator('.blog-wrapper h1')).toHaveText(original.headline)
    await expect(classic.locator('.blog-wrapper pre code').first()).toBeVisible()
    await classic.close()
  }
})
