import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import sharp from 'sharp'
import { layouts, project } from '../office/layouts.js'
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

test('the old site has the complete local catalog including full-size previews', async () => {
  const ids = JSON.parse(read('data/selection.json'))
  assert.equal(new Set(ids).size, 15)
  const home = read('dist/index.html').replace(/<div class="mini"[^>]*>[\s\S]*?<\/div>/, '')
  // Blog and clip links can also point to Gists or blocks.
  const archive = read('dist/classic/index.html')
  const blocks = archive.match(/<section [^>]*id="blocks">[\s\S]*?<\/section>/)[0]
  assert.doesNotMatch(blocks + home, /blocks\.roadtolarissa\.com\/HarryStevens\/raw\//)
  for (const id of ids) {
    const path = '/assets/blocks/' + id + '.png'
    const preview = readFileSync('dist' + path)
    assert.deepEqual(preview, readFileSync('office' + path))
    const { format, width, height } = await sharp(preview).metadata()
    assert.deepEqual([format, width, height], ['png', 960, 500])
    assert.ok(blocks.includes(path))
  }
  assert.doesNotMatch(blocks, /gist\.(github|githubusercontent)\.com/)
  const catalog = JSON.parse(read('data/blocks.json'))
  assert.equal(blocks.match(/blocks\.roadtolarissa\.com\/HarryStevens\//g).length, catalog.length)
  for (const { url } of catalog) {
    assert.ok(blocks.includes('href="' + url + '"'))
    const id = url.split('/').at(-1)
    if (ids.includes(id)) continue
    const preview = '/classic/blocks/' + id + '.webp'
    assert.ok(blocks.includes(preview))
    assert.equal((await sharp('dist' + preview).metadata()).format, 'webp')
  }
  assert.ok(!archive.split('</nav>')[0].includes('← Office'))
  assert.ok(archive.includes('<title>Harry Stevens – Old website</title>'))
  assert.ok(!existsSync('dist/assets/rain.mp3'))
  for (const path of [
    'data/blocks.json',
    'room',
    '.room',
    'writer',
    'posts',
    '.drafts',
    'tools',
    '.git',
    '.github',
  ])
    assert.ok(!existsSync('dist/' + path))
})
test('all classic article thumbnails and local blog pages survive changes to the office', () => {
  const archived = JSON.parse(read('classic/listings.json'))
  const html = read('dist/classic/index.html')
  for (const { img } of archived.published) {
    assert.ok(html.includes(`background-image:url('/${img}')`))
    assert.ok(readFileSync('dist/' + img).equals(readFileSync(img)), img)
  }
  for (const { url } of archived.blog) {
    if (url.startsWith('/classic/blog/')) assert.ok(existsSync('dist' + url + 'index.html'))
  }
})
test('the cabinet lists every project and its links in the configured order', () => {
  const projects = JSON.parse(read('data/libraries.json'))
  assert.equal(library.blocks, undefined)
  assert.ok(library.libraries.length)
  assert.deepEqual(library.libraries, projects)
  for (const [i, { links }] of library.libraries.entries()) {
    assert.ok(Object.keys(links).length)
    assert.deepEqual(Object.keys(links), Object.keys(projects[i].links))
    for (const url of Object.values(links)) assert.match(url, /^https?:\/\//i)
  }
})
test('all visible clips, gifs, blog paths and site assets resolve', () => {
  const published = JSON.parse(read('data/published.json')).filter((p) => p.hide !== 'TRUE')
  assert.ok(published.length)
  assert.deepEqual(
    library.articles,
    published.map((p) => ({ ...p, img: p.img || null })),
  )
  const links = JSON.parse(read('data/blog.json'))
  for (const link of links) {
    if (existsSync('blog/' + link.slug + '/index.html')) link.url = '/blog/' + link.slug + '/'
  }
  assert.deepEqual(library.blog.slice(-links.length), links)
  assert.equal(existsSync('dist/assets/clip.webp'), Boolean(library.articles[0].img))
  for (const item of [...library.articles, ...library.blog]) {
    if (item.url.startsWith('/')) assert.ok(existsSync('dist' + item.url + 'index.html'))
    else assert.match(item.url, /^https?:\/\//i)
    if (item.img) assert.ok(existsSync('dist/' + item.img))
  }
  for (const file of [
    'index.html',
    'style.css',
    'app.js',
    'assets/old.webp',
    'assets/study.webp',
    'assets/bookcase-end.webp',
    'assets/paint.svg',
    'assets/unlit.webp',
    'assets/lamp.webp',
    'assets/desk.webp',
    'assets/alocasia.webp',
    'assets/julian.glb',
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

test('the phone windowsill rises continuously toward the curtain in both exposures', async () => {
  for (const name of ['study', 'unlit']) {
    // Follow the blue highlight across the join where the desktop bust used to be.
    const rows = []
    for (const left of [0, 36, 80]) {
      const strip = await sharp('dist/assets/phone-' + name + '.webp')
        .extract({ left, top: 645, width: 12, height: 30 })
        .extractChannel('blue')
        .raw()
        .toBuffer()
      rows.push(Math.floor(strip.indexOf(Math.max(...strip)) / 12))
    }
    assert.ok(rows[0] > rows[1] && rows[1] > rows[2], name + ' sill rows: ' + rows)
  }
})

test('the lamp base and coffee saucer sit on the leather in each compact layout', () => {
  for (const { id, lamp, table, edge } of layouts.filter((layout) => layout.table)) {
    const [, baseBack] = project(lamp, [381, 628, 0, 0])
    const [, saucerFront] = project(lamp, [471, 732, 0, 0])
    assert.ok(baseBack > table + 13, id + ' lamp overlaps the back trim')
    assert.ok(saucerFront < edge - 16, id + ' saucer overlaps the front trim')
  }
})

test('curtain folds stay aligned below the tieback in each furnished layout', async () => {
  for (const { id, window } of layouts.filter((layout) => layout.table)) {
    const [left, top, width] = project(window, [335, 389, 67, 0]).map(Math.round)
    for (const name of ['study', 'unlit']) {
      const strip = await sharp(`dist/assets/${id}-${name}.webp`)
        .extract({ left, top: top - 3, width, height: 6 })
        .greyscale()
        .raw()
        .toBuffer()
      // A shifted fold causes a sudden brightness change across the whole row.
      for (let row = width; row < strip.length; row += width) {
        let change = 0
        for (let i = row; i < row + width; i++) change += Math.abs(strip[i] - strip[i - width])
        assert.ok(change / width < 13, `${id} ${name} curtain row difference: ${change / width}`)
      }
    }
  }
})
