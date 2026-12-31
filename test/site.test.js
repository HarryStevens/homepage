import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import sharp from 'sharp'
import { validatePost, renderPost } from '../tools/posts.js'
import { requestReview } from '../tools/review.js'
import { transferPlan } from '../tools/transfer.js'

const read = (path) => readFileSync(path, 'utf8')
const library = JSON.parse(read('dist/library.json'))
const post = {
  title: 'Notes & links',
  date: '2026-01-15',
  slug: 'notes-links',
  html: '<p>Hello <em>world</em></p>',
}

test('the cabinet has the 15 full-size previews and the old site serves the complete local catalog', async () => {
  const ids = JSON.parse(read('data/selection.json'))
  assert.equal(new Set(ids).size, 15)
  assert.deepEqual(
    library.blocks.map((b) => b.url),
    ids.map((id) => 'https://blocks.roadtolarissa.com/HarryStevens/' + id),
  )
  const old = read('dist/classic/index.html')
  for (const [i, block] of library.blocks.entries()) {
    assert.equal(block.img, '/assets/blocks/' + ids[i] + '.png')
    const preview = readFileSync('dist' + block.img)
    assert.deepEqual(preview, readFileSync('office' + block.img))
    const { format, width, height } = await sharp(preview).metadata()
    assert.deepEqual([format, width, height], ['png', 960, 500])
    assert.ok(old.includes(block.img))
  }
  assert.doesNotMatch(old, /gist\.(github|githubusercontent)\.com/)
  const catalog = JSON.parse(read('data/blocks.json'))
  assert.equal(old.match(/blocks\.roadtolarissa\.com\/HarryStevens\//g).length, catalog.length)
  for (const { url } of catalog) {
    assert.ok(old.includes('href="' + url + '"'))
    const id = url.split('/').at(-1)
    if (ids.includes(id)) continue
    const preview = '/classic/blocks/' + id + '.webp'
    assert.ok(old.includes(preview))
    assert.equal((await sharp('dist' + preview).metadata()).format, 'webp')
  }
  assert.ok(!old.includes('← Office'))
  assert.ok(old.includes('<title>Harry Stevens – Old website</title>'))
  assert.ok(!existsSync('dist/assets/rain.mp3'))
  for (const path of ['data/blocks.json', 'writer', 'posts', '.drafts', 'tools', '.git', '.github'])
    assert.ok(!existsSync('dist/' + path))
})
test('all visible clips, gifs, blog paths and site assets resolve', () => {
  const published = JSON.parse(read('data/published.json')).filter((p) => p.hide !== 'TRUE')
  assert.deepEqual(
    library.articles.map((p) => p.url),
    published.map((p) => p.url),
  )
  for (const item of [...library.articles, ...library.blog]) {
    if (item.url.startsWith('/')) assert.ok(existsSync('dist' + item.url + 'index.html'))
    else assert.match(item.url, /^https?:\/\//)
    if (item.img) assert.ok(existsSync('dist/' + item.img))
  }
  for (const file of [
    'index.html',
    'style.css',
    'app.js',
    'assets/old.webp',
    'assets/study.webp',
    'assets/unlit.webp',
    'assets/lamp.webp',
    'assets/desk.webp',
    'assets/alocasia.webp',
  ])
    assert.ok(existsSync('dist/' + file))
})
test('rich content is preserved, scripts and unsafe URLs are excluded', () => {
  const html =
    post.html +
    '<a href="javascript:alert(1)">bad</a><img src="data:image/svg+xml,bad"><script>alert(1)</script><img src="data:image/png;base64,abcd" onerror="bad()">'
  const page = renderPost(validatePost({ ...post, html }))
  assert.match(page, /Notes &amp; links/)
  assert.ok(page.includes(post.html))
  assert.match(page, /data:image\/png/)
  assert.doesNotMatch(page, /javascript:|onerror|script>|svg\+xml/)
  assert.throws(() => validatePost({ ...post, slug: '../index' }))
  assert.throws(() => validatePost({ ...post, date: '2025-02-29' }))
})
test('review creates a dedicated branch, sends one file and targets main', async () => {
  const calls = []
  await requestReview(post, false, async (method, path, data) => {
    calls.push({ method, path, data })
    if (path.startsWith('git/commits/')) return { tree: { sha: 'abc' } }
    return { object: { sha: 'abc' }, tree: [], html_url: 'https://github.com/example' }
  })
  const [ref, , tree, create, put, pr] = calls
  assert.equal(ref.path, 'git/ref/heads/main')
  assert.match(tree.path, /abc/)
  assert.equal(create.data.ref, 'refs/heads/' + pr.data.head)
  assert.notEqual(pr.data.head, 'main')
  assert.equal(put.path, 'contents/posts/notes-links.json')
  assert.deepEqual(JSON.parse(Buffer.from(put.data.content, 'base64').toString()), post)
  assert.equal(pr.data.base, 'main')
})
test('SFTP plan rejects unsafe directories, uploads the homepage last and never deletes', () => {
  for (const dir of ['/', '../other', 'root\nrm a', 'public_html/../../a'])
    assert.throws(() => transferPlan('dist', dir, 'abc'))
  const plan = transferPlan('dist', 'public_html', 'abc')
  assert.ok(plan.endsWith('rename index.html.abc.tmp index.html\n'))
  assert.doesNotMatch(plan, /\n-?(?:rm|delete|rmdir) /)
})
test(
  'OpenSSH SFTP handles first upload and replacement without touching other files',
  {
    skip: !existsSync('/usr/lib/openssh/sftp-server'),
  },
  () => {
    const target = mkdtempSync(join(tmpdir(), 'office-test-'))
    try {
      writeFileSync(target + '/untouched', 'keep')
      const plan = transferPlan('dist', target, 'abc')
      for (let i = 0; i < 2; i++) {
        const result = spawnSync('sftp', ['-D', '/usr/lib/openssh/sftp-server', '-b', '-'], {
          input: plan,
          cwd: 'dist',
        })
        assert.equal(result.status, 0, result.stderr.toString().slice(-500))
        assert.equal(read(target + '/index.html'), read('dist/index.html'))
        assert.equal(read(target + '/untouched'), 'keep')
        writeFileSync(target + '/index.html', 'replace me')
      }
    } finally {
      rmSync(target, { recursive: true, force: true })
    }
  },
)
