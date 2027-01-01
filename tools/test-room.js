// Exercise a disposable installation without reading real drafts or calling GitHub.
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import {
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
import { existsSync } from 'node:fs'
const dir = mkdtempSync(join(tmpdir(), 'desk-'))
const php = process.env.PHP || 'php'
cpSync('.room/public', dir + '/public', { recursive: true })
copyFileSync('.room/private/editor.html', dir + '/editor.html')
const root = dir + '/public/index.php'
const source = readFileSync(root, 'utf8')
const mock = 'function github(string $path, bool $raw=false): array {return [];}\n'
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
    `mkdir('private');mkdir('private/outbox');rename('editor.html','private/editor.html');file_put_contents('private/config.json',json_encode(['hash'=>password_hash('example password',PASSWORD_DEFAULT)]));`,
  ],
  { cwd: dir },
)
const server = spawn(php, ['-S', '127.0.0.1:4186', '-t', 'public'], { cwd: dir })
let browser
try {
  await once(server.stderr, 'data')
  browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync),
  })
  const page = await browser.newPage({ viewport: { width: 1080, height: 760 } })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (err) => console.error(err.message))
  const url = 'http://127.0.0.1:4186'
  await page.goto(url)
  assert.equal((await page.request.get(url + '/config.json')).status(), 404)
  const request = async (origin = url) =>
    (await page.request.post(url + '/?action=list', { headers: { Origin: origin }, data: {} })).status()
  assert.equal(await request(), 401)
  assert.equal(await page.locator('#editor').count(), 0)
  if (process.env.SHOTS) await page.screenshot({ path: '/tmp/lock.png' })
  await page.fill('#password', 'example password')
  await page.click('button')
  await page.waitForSelector('.ql-editor')
  assert.equal(await request('https://elsewhere.invalid'), 403)
  await page.fill('#title', 'Example')
  await page.locator('.ql-editor').fill('A winter evening.')
  await page.getByText('Private draft saved').waitFor()
  await page.reload()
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
  await page.route('https://**/*', (route) => route.fulfill({ body: 'Office' }))
  await page.click('#logout')
  assert.equal(await request(), 401)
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
