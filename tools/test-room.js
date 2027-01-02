// Exercise a disposable installation without reading real drafts or calling GitHub.
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import {
  existsSync,
  readdirSync,
  mkdtempSync,
  copyFileSync,
  cpSync,
  readFileSync,
  writeFileSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { roomAssets } from './room-assets.js'
import { createHash } from 'node:crypto'
import { legacySlugs } from '../room/collections.js'
import sharp from 'sharp'
const dir = mkdtempSync(join(tmpdir(), 'desk-'))
const php = process.env.PHP || 'php'
cpSync('.room/public', dir + '/public', { recursive: true })

const root = dir + '/public/index.php'
const source = readFileSync(root, 'utf8')
// Exercise additions without depending on the contents or size of the live directories.
const fixture = { posts: [], img: [{ type: 'file', path: 'img/photo.jpg' }] }
const sample = {
  headline: 'Original story',
  publication: 'Example',
  date: '1 May, 2025',
  url: 'https://example.org/',
}
for (const [key, rows] of Object.entries({
  blog: legacySlugs.map((slug) => ({ ...sample, category: 'Blog', internal: false, slug })),
  published: [{ ...sample, category: 'Published', slug: 'original', img: '', hide: '' }],
  libraries: [{ name: 'Example', summary: 'A project.', links: { Website: sample.url } }],
})) {
  const path = 'data/' + key + '.json'
  const bytes = Buffer.from(JSON.stringify(rows))
  fixture[path] = {
    content: bytes.toString('base64'),
    sha: createHash('sha1')
      .update('blob ' + bytes.length + '\0')
      .update(bytes)
      .digest('hex'),
  }
}
writeFileSync(dir + '/fixture.json', JSON.stringify(fixture))
const mock = `function github(string $path, bool $raw=false): array {
    return readData(__DIR__.'/../fixture.json')[$path];
}
`
writeFileSync(
  root,
  source.slice(0, source.indexOf('function github(')) +
    mock +
    source.slice(source.indexOf('// Only an explicitly confirmed')),
)
execFileSync(
  php,
  [
    '-r',
    `mkdir('private');mkdir('private/outbox');file_put_contents('private/config.json',json_encode(['hash'=>password_hash('example password7',PASSWORD_DEFAULT)]));`,
  ],
  { cwd: dir },
)
for (const path of ['private/editor.html', ...Object.keys(roomAssets)]) {
  if (path.startsWith('private/')) copyFileSync('.room/' + path, dir + '/' + path)
}
const server = spawn(php, ['-S', '127.0.0.1:4186', '-t', 'public'], { cwd: dir })
let browser
try {
  await once(server.stderr, 'data')
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync),
  })
  const page = await browser.newPage({
    viewport: { width: 1080, height: 760 },
    reducedMotion: 'no-preference',
  })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const url = 'http://127.0.0.1:4186'
  const upload = {
    name: 'new thumbnail.png',
    mimeType: 'image/png',
    buffer: await sharp({ create: { width: 180, height: 120, channels: 3, background: '#207c84' } })
      .png()
      .toBuffer(),
  }
  const uploadedPath = 'img/clip-' + createHash('sha256').update(upload.buffer).digest('hex') + '.webp'
  const admin = (action, data = {}, origin = url) =>
    page.request.post(url + '/?action=' + action, { headers: { Origin: origin }, data })
  await page.goto(url)
  assert.equal((await page.request.get(url + '/config.json')).status(), 404)
  const request = async (origin = url) =>
    (await page.request.post(url + '/?action=list', { headers: { Origin: origin }, data: {} })).status()
  assert.equal(await request(), 401)
  for (const action of ['collections', 'collectionStatus', 'publishCollections'])
    assert.equal((await admin(action)).status(), 401)
  for (const path of ['?admin', '?desktop']) {
    await page.goto(url + '/' + path)
    assert.ok(await page.locator('#password').isVisible())
    assert.equal(await page.locator('.icons, #workspace').count(), 0)
  }
  assert.equal(await page.locator('#editor, #laptop').count(), 0)
  assert.equal((await page.request.get(url + '/?scene=wide')).status(), 401)
  assert.equal((await page.request.get(url + '/wide.webp')).status(), 404)
  await page.goto(url + '/?editor')
  assert.equal(await page.locator('#editor, #laptop').count(), 0)
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/lock.png' })

  const key = (name) => page.getByRole('button', { name, exact: true })
  await key('1').click()
  await key('0').click()
  await key('Backspace').click()
  assert.equal(await page.inputValue('#password'), '1')
  await key('Clear password').click()
  assert.equal(await page.inputValue('#password'), '')
  assert.equal(await page.locator('#password').evaluate((field) => field.required), true)
  const empty = await page.request.post(url, { headers: { Origin: url }, form: { password: '' } })
  assert.match(await empty.text(), /Incorrect password/)
  assert.equal(await request(), 401)
  await page.fill('#password', 'incorrect')
  await page.press('#password', 'Enter')
  await page.getByText('Incorrect password.').waitFor()
  assert.equal(await page.locator('#laptop').count(), 0)

  // Hold the authenticated painting back until we have inspected the first frame.
  async function enterRoom(tab, trigger, scene) {
    const held = Promise.withResolvers()
    await tab.route(/\/\?scene=/, (route) => held.resolve(route), { times: 1 })
    const laptop = tab.locator('#laptop')
    const navigation = trigger()
    await laptop.waitFor({ state: 'attached' })
    const painting = await held.promise
    try {
      const requested = painting.request().url()
      assert.ok(requested.endsWith('?scene=' + scene))
      assert.equal(await laptop.isVisible(), false, 'Laptop must wait for the room artwork')
      assert.equal((await laptop.textContent()).trim(), '')
      assert.equal(await laptop.getAttribute('aria-label'), 'Open laptop')
      assert.ok(await tab.locator('#exit').isVisible())
    } finally {
      await painting.continue()
    }
    await navigation
    await laptop.waitFor({ state: 'visible' })
  }

  await page.fill('#password', 'example password')
  await key('7').click()
  await enterRoom(page, () => page.click('button[type=submit]'), 'wide')
  assert.equal(await page.locator('#editor, .ql-editor').count(), 0)
  await page.waitForFunction(() => getComputedStyle(document.body, '::after').visibility === 'hidden')
  assert.equal((await page.request.get(url + '/?scene=config')).status(), 404)
  for (const name of ['wide', 'square', 'phone']) {
    const response = await page.request.get(url + '/?scene=' + name)
    assert.equal(response.headers()['content-type'], 'image/webp')
    assert.ok((await response.body()).equals(readFileSync('room/' + name + '.webp')))
  }
  for (const [width, height, scene] of [
    [320, 568, 'phone'],
    [390, 844, 'phone'],
    [844, 390, 'wide'],
    [768, 1024, 'square'],
    [900, 900, 'square'],
    [1024, 768, 'wide'],
    [2560, 1080, 'wide'],
    [1080, 760, 'wide'],
  ]) {
    await page.setViewportSize({ width, height })
    assert.ok(
      await page
        .locator('.scene')
        .evaluate(
          (node, name) => getComputedStyle(node).backgroundImage.includes('?scene=' + name),
          scene,
        ),
    )
    for (const selector of ['#laptop', '#exit']) {
      const box = await page.locator(selector).boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height)
      await page.locator(selector).click({ trial: true })
    }
  }
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/room.png' })
  await page.focus('#laptop')
  await page.keyboard.press('Enter')
  const writer = '.icons a[href="/?editor"]'
  const site = '.icons a[href="/?admin"]'
  const room = '.icons a[href="/"]'
  await page.waitForSelector(writer)
  assert.equal(await page.locator('.ql-editor').count(), 0)
  await page.focus('#start')
  await page.keyboard.press('ArrowDown')
  assert.ok(await page.locator('#programs').isVisible())
  await page.keyboard.press('Escape')
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/desktop.png' })
  await page.click(writer)
  await page.waitForSelector('.ql-editor')
  assert.equal(await request('https://elsewhere.invalid'), 403)
  await page.fill('#title', 'Example')
  await page.locator('.ql-editor').fill('A winter evening.')
  // Returning to the desktop flushes edits made inside the autosave delay.
  await page.click('#back-to-desktop')
  await page.click(writer)
  await page.waitForSelector('#library option[value^="drafts/"]', { state: 'attached' })
  await page.selectOption('#library', { label: 'Example' })
  await page.getByText('Draft opened').waitFor()
  assert.equal(await page.inputValue('#title'), 'Example')
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/desk.png' })
  await page.click('#preview')
  await page.frameLocator('iframe').getByText('A winter evening.').waitFor()
  await page.click('dialog button')
  page.on('dialog', (d) => d.accept())
  const outbox = dir + '/private/outbox/'
  assert.deepEqual(readdirSync(outbox), [])
  await page.click('#review')
  await page.getByText('Queued for GitHub', { exact: false }).waitFor()
  const file = outbox + readdirSync(outbox)[0]
  const snapshot = JSON.parse(readFileSync(file))
  assert.equal(snapshot.version, null)
  assert.deepEqual(Object.keys(snapshot.post).sort(), ['date', 'html', 'slug', 'title'])
  await page.locator('.ql-editor').fill('A later edit.')
  await page.getByText('Private draft saved').waitFor()
  assert.deepEqual(JSON.parse(readFileSync(file)), snapshot)
  writeFileSync(
    file,
    JSON.stringify({
      status: 'submitted',
      slug: 'example',
      version: 'a'.repeat(40),
      commit: 'b'.repeat(40),
    }),
  )
  await page.reload()
  await page.waitForSelector('#library option[value^="drafts/"]', { state: 'attached' })
  await page.selectOption('#library', { label: 'Example' })
  await page.getByText('View last submission', { exact: false }).waitFor()
  await page.click('#review')
  await page.getByText('Queued for GitHub', { exact: false }).waitFor()
  assert.equal(JSON.parse(readFileSync(file)).version, 'a'.repeat(40))
  await page.click('#back-to-desktop')
  await page.click(site)
  await page.waitForSelector('#items button')
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/admin.png' })
  assert.equal((await admin('collections', {}, 'https://elsewhere.invalid')).status(), 403)
  assert.equal((await admin('publishCollections')).status(), 400)
  assert.equal(
    (
      await admin('publishCollections', {
        confirm: true,
        collections: { other: [{}] },
        versions: { other: 'a'.repeat(40) },
      })
    ).status(),
    400,
  )
  await page.click('#new')
  await page.fill('#headline', 'A new blog link')
  await page.fill('#publication', 'Example')
  await page.fill('#url', 'https://example.org/blog')
  await page.click('[data-key=published]')
  await page.click('#new')
  await page.fill('#headline', 'An illustrated story')
  await page.fill('#publication', 'Example')
  await page.fill('#url', 'https://example.org/clip')
  await page.route('https://www.harryjstevens.com/img/photo.jpg', (route) => route.abort())
  await page.route(
    'https://raw.githubusercontent.com/HarryStevens/homepage/main/img/photo.jpg',
    (route) => route.fulfill({ contentType: upload.mimeType, body: upload.buffer }),
  )
  await page.selectOption('#img', { index: 1 })
  await page.waitForFunction(() => document.querySelector('#image-preview')?.naturalWidth === 180)
  await page.setInputFiles('#upload', { ...upload, buffer: Buffer.from('invalid') })
  await page.waitForSelector('#image-error:not(:empty)')
  assert.equal(await page.inputValue('#img'), 'img/photo.jpg')
  const chooser = page.waitForEvent('filechooser')
  await page.click('#choose-image')
  await (await chooser).setFiles(upload)
  await page.waitForFunction((path) => document.querySelector('#img').value === path, uploadedPath)
  await page.waitForFunction(() => {
    const image = document.querySelector('#image-preview')
    return image?.src.startsWith('data:image/png;') && image.naturalWidth === 180
  })
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/clip-upload.png' })
  await page.click('[data-key=libraries]')
  await page.fill('#summary', 'An updated project.')
  await page.click('#review')
  await page.waitForSelector('dialog[open]')
  assert.ok((await page.textContent('#summary-list')).includes(upload.name))
  assert.equal((await (await admin('collectionStatus')).json()).status, 'draft')
  const invalidUpload = await admin('publishCollections', {
    confirm: true,
    collections: { published: [{ img: 'img/photo.jpg' }] },
    versions: { published: fixture['data/published.json'].sha },
    uploads: { 'img/photo.jpg': 'data:image/png;base64,' + upload.buffer.toString('base64') },
  })
  assert.equal(invalidUpload.status(), 400)
  await page.click('#publish')
  await page.getByText('Queued for GitHub', { exact: false }).waitFor()
  const batch = JSON.parse(readFileSync(outbox + 'collections.json'))
  assert.equal(batch.status, 'queued')
  assert.equal(batch.collections.blog[0].slug, 'a-new-blog-link')
  assert.equal(batch.collections.published[0].headline, 'An illustrated story')
  assert.equal(batch.collections.published[0].img, uploadedPath)
  assert.deepEqual(batch.uploads, {
    [uploadedPath]: 'data:image/png;base64,' + upload.buffer.toString('base64'),
  })
  assert.equal(batch.collections.libraries[0].summary, 'An updated project.')
  assert.ok(batch.collections.libraries[0].links)
  for (const key of ['blog', 'published', 'libraries'])
    assert.equal(batch.versions[key], fixture['data/' + key + '.json'].sha)
  assert.equal((await admin('publishCollections', { ...batch, confirm: true })).status(), 409)
  assert.deepEqual(await (await admin('collectionStatus')).json(), { status: 'queued' })
  writeFileSync(outbox + 'collections.json', JSON.stringify({ ...batch, status: 'conflict' }))
  assert.deepEqual((await (await admin('collections')).json()).rejected, {
    collections: batch.collections,
    versions: batch.versions,
    uploads: batch.uploads,
  })
  writeFileSync(
    outbox + 'collections.json',
    JSON.stringify({ status: 'submitted', commit: 'b'.repeat(40) }),
  )
  await page.reload()
  await page.waitForSelector('a[href*="/commit/"]')
  await page.click('a[href="/?desktop"]')
  await page.click(writer)
  await page.route('https://**/*', (route) => route.fulfill({ body: 'Office' }))
  await page.click('#logout')
  await page.waitForURL('https://www.harryjstevens.com/')
  assert.equal(await request(), 401)

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  phone.on('pageerror', (err) => errors.push(err.message))
  await phone.route('https://**/*', (route) => route.fulfill({ body: 'Office' }))
  await phone.goto(url)
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ]) {
    await phone.setViewportSize({ width, height })
    assert.ok(
      await phone.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    )
  }
  await phone.fill('#password', 'example password')
  await phone.getByRole('button', { name: '7', exact: true }).tap()
  await enterRoom(phone, () => phone.tap('button[type=submit]'), 'phone')
  assert.equal(await phone.evaluate(() => getComputedStyle(document.body, '::after').content), 'none')
  await phone.tap('#laptop')
  await phone.tap(site)
  await phone.waitForSelector('#items button')
  await phone.tap('[data-key=published]')
  await phone.locator('#items button').first().tap()
  await phone.setInputFiles('#upload', upload)
  await phone.waitForFunction((path) => document.querySelector('#img').value === path, uploadedPath)
  await phone.tap('#clear-image')
  assert.equal(await phone.inputValue('#img'), '')
  assert.ok(await phone.isDisabled('#review'))
  await phone.tap('[data-key=libraries]')
  await phone.locator('#items button').first().tap()
  await phone.waitForSelector('#name')
  if (process.env.SHOTS) await phone.screenshot({ path: '/tmp/admin-phone.png' })
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await phone.tap('a[href="/?desktop"]')
  await phone.tap(writer)
  await phone.waitForSelector('.ql-editor')
  await phone.tap('#back-to-desktop')
  await enterRoom(phone, () => phone.tap(room), 'phone')
  // Failed artwork must not lock the visitor out of the editor or exit.
  await phone.route(/\/\?scene=phone$/, (route) => route.abort(), { times: 1 })
  await phone.reload()
  await phone.waitForSelector('#laptop')
  await phone.tap('#exit')
  await phone.waitForURL('https://www.harryjstevens.com/')
  assert.equal((await phone.request.get(url + '/?scene=phone')).status(), 401)
  assert.deepEqual(errors, [])
  for (let i = 0; i < 9; i++) {
    const r = await page.request.post(url, { headers: { Origin: url }, form: { password: 'wrong' } })
    assert.equal(r.status(), i === 8 ? 429 : 200)
  }
  console.log('Writing room checks passed')
} finally {
  await browser?.close()
  server.kill()
  rmSync(dir, { recursive: true, force: true })
}
