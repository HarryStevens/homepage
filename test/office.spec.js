import { test, expect } from '@playwright/test'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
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
  await expect(objects).toHaveCount(6)
  for (const object of await objects.all()) {
    await expect(object.locator('span')).toBeHidden()
    const outline = object.locator('svg')
    await expect(outline).toBeVisible()
    await expect(outline).toHaveCSS('filter', /drop-shadow/)
    expect(await outline.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.5)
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
  await expect(page.locator('#blocks .article')).toHaveCount(15)
  await page.locator('.return').click()
  await expect(page).toHaveTitle(/The Office/)
  expect(errors).toEqual([])
})
test('clock tracks local hours, minutes and seconds and crosses noon', async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: 'Asia/Kolkata', locale: 'en-US' })
  const page = await context.newPage()
  await page.clock.install({ time: new Date('2026-05-06T06:29:54Z') })
  await page.clock.pauseAt(new Date('2026-05-06T06:29:59Z'))
  await page.goto('/')
  const angle = (hand) =>
    page.locator('.clock .' + hand).evaluate((el) => parseFloat(el.getAttribute('transform').slice(7)))
  expect(await angle('hour')).toBeCloseTo(359.99167)
  expect(await angle('minute')).toBeCloseTo(359.9)
  expect(await angle('second')).toBe(354)
  await page.clock.fastForward(1000)
  for (const hand of ['hour', 'minute', 'second']) expect(await angle(hand)).toBe(0)
  await context.close()
})
test('desk lamp can light the desk in both room modes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  const lamp = page.locator('.lamp')
  await lamp.focus()
  await expect(lamp.locator('span')).toHaveText('Lamp')
  await expect(lamp.locator('span')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.lamp-falloff')).toHaveCSS('opacity', '1')
  const lights = page.locator('.switch')
  await expect(lights).toHaveAttribute('aria-pressed', 'true')
  await lights.click()
  await expect(lights).toHaveAttribute('aria-pressed', 'false')
  await expect(lights.locator('span')).toHaveText('Lights')
  await expect(lamp.locator('span')).toHaveText('Lamp')
  await lamp.click()
  await expect(lamp).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.lamplight')).toHaveCSS('opacity', '1')
  await expect(page.locator('#candle')).toBeVisible()
  await page.locator('.switch').click()
  await expect(lamp).toHaveAttribute('aria-pressed', 'false')
  await lamp.click()
  await expect(page.locator('.lamp-falloff')).toHaveCSS('opacity', '0')
})
test('the local rain recording loads on demand, loops, pauses and resumes', async ({ page }) => {
  const requests = []
  page.on('request', (request) => {
    if (request.resourceType() === 'media') requests.push(request.url())
  })
  await page.goto('/')
  const audio = page.locator('#rain')
  const sound = page.getByRole('button', { name: 'Rain sounds' })
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect(audio).toHaveJSProperty('loop', true)
  expect(requests).toHaveLength(0)
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  expect(requests[0]).toBe(new URL('/assets/rain.mp3', page.url()).href)
  expect(await audio.evaluate((el) => el.duration)).toBeGreaterThan(120)
  await expect.poll(() => audio.evaluate((el) => el.currentTime)).toBeGreaterThan(0)
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect(audio).toHaveJSProperty('paused', true)
  const pausedAt = await audio.evaluate((el) => el.currentTime)
  await sound.click()
  await expect.poll(() => audio.evaluate((el) => el.currentTime)).toBeGreaterThan(pausedAt)
})
test('moving candle changes the rendered WebGL scene and the switch restores it', async ({ page }) => {
  await page.setViewportSize({ width: 950, height: 600 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('#room')).toHaveClass(/lit/)
  await page.locator('.switch').click()
  await expect(page.locator('#candle')).toBeVisible()
  await page.mouse.move(280, 340)
  const a = await page.locator('canvas').screenshot()
  await page.mouse.move(650, 230)
  const b = await page.locator('canvas').screenshot()
  expect(a.equals(b)).toBe(false)
  await page.locator('.switch').click()
  await expect(page.locator('#candle')).toBeHidden()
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
