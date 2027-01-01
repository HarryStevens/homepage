// Exercise a disposable installation without reading real drafts or calling GitHub.
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, copyFileSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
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
const mock = `function github(string $path, ?array $body=null, bool $raw=false): array|string {
    if ($path === '') return [];
    if ($path !== '/example.json' || !$body || $body['branch'] !== 'main') fail('Unexpected request');
    if (file_exists(STORE.'commit') && ($body['sha'] ?? '') !== str_repeat('a',40)) fail('Missing version');
    file_put_contents(STORE.'commit',base64_decode($body['content']));
    return ['content'=>['sha'=>str_repeat('a',40)], 'commit'=>['sha'=>str_repeat('b',40)]];
}
`
writeFileSync(
  root,
  source.slice(0, source.indexOf('function github(')) +
    mock +
    source.slice(source.indexOf("if ($action === 'list')")),
)
execFileSync(
  php,
  [
    '-r',
    `mkdir('private');rename('editor.html','private/editor.html');file_put_contents('private/config.json',json_encode(['hash'=>password_hash('example password',PASSWORD_DEFAULT),'token'=>'test']));`,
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
  for (let i = 0; i < 2; i++) {
    await page.click('#review')
    await page.getByText('Check deployment', { exact: false }).waitFor()
    await page.waitForSelector('#review:enabled')
  }
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(dir + '/private/commit'))).sort(), [
    'date',
    'html',
    'slug',
    'title',
  ])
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
