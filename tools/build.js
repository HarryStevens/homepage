import { blogIndex, escape, standaloneStyles, weblogStyles } from '../office/weblog.js'
import sharp from 'sharp'
import { layouts } from '../office/layouts.js'
import { pictures } from '../office/gallery.js'
import { bakeLighting } from './lighting.js'
import { build } from 'esbuild'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { validatePost, renderPost } from './posts.js'
import { validateCollection } from '../room/collections.js'

const read = (path) => readFileSync(path, 'utf8')
const json = (path) => JSON.parse(read(path))
function emit(path, content) {
  mkdirSync(dirname('dist/' + path), { recursive: true })
  writeFileSync('dist/' + path, content)
}
const copy = (src, dest = src) => cpSync(src, 'dist/' + dest, { recursive: true })
rmSync('dist', { recursive: true, force: true })
for (const path of ['img/favicon.ico', 'lib', 'css', 'js/blog.js']) copy(path)
mkdirSync('dist/assets', { recursive: true })
await Promise.all(
  ['desk', 'old'].map((name) => {
    const image = sharp('office/assets/' + name + '.png')
    if (name === 'old') image.resize(320)
    return image.webp({ quality: 91 }).toFile('dist/assets/' + name + '.webp')
  }),
)
await bakeLighting()
for (const file of ['julian.glb', 'alocasia.webp', 'julian.webp', 'bookcase-end.webp', 'paint.svg'])
  copy('office/assets/' + file, 'assets/' + file)
copy('node_modules/font-awesome/css/font-awesome.min.css', 'classic/css/font-awesome.min.css')
copy('node_modules/font-awesome/fonts', 'classic/fonts')
copy('node_modules/jquery/dist/jquery.min.js', 'classic/jquery.js')
copy('node_modules/@fontsource/pt-serif/files/pt-serif-latin-400-normal.woff2', 'classic/pt.woff2')
for (const style of ['normal', 'italic'])
  copy(
    'node_modules/@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-wght-' +
      style +
      '.woff2',
    'assets/title-' + style + '.woff2',
  )
copy('node_modules/@fontsource/karla/files/karla-latin-500-normal.woff2', 'assets/karla.woff2')

// Keep the archive's own thumbnails even when a clip leaves the office.
const archived = json('classic/listings.json')
const images = readdirSync('img').map((file) => 'img/' + file)
const articles = validateCollection('published', json('data/published.json'), images)
  .filter((x) => x.hide !== 'TRUE')
  .map((x) => ({ ...x, img: x.img || null }))
const thumbnails = new Set([...archived.published, ...articles].map((item) => item.img))
for (const path of thumbnails) {
  if (!path) continue
  if (!images.includes(path)) throw Error('Missing article thumbnail: ' + path)
  copy(path)
}
if (articles[0].img)
  await sharp(articles[0].img, { animated: true })
    .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile('dist/assets/clip.webp')
const links = validateCollection('blog', json('data/blog.json'))
const catalog = json('data/blocks.json')
const blocks = json('data/selection.json').map((id) => {
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid block ID ' + id)
  const b = catalog.find((b) => b.url === 'https://blocks.roadtolarissa.com/HarryStevens/' + id)
  if (!b) throw Error('Unknown block ' + id)
  const preview = 'assets/blocks/' + id + '.png'
  copy('office/' + preview, preview)
  return { ...b, img: '/' + preview }
})
const classicBlocks = catalog.map((block) => {
  const selected = blocks.find((b) => b.url === block.url)
  if (selected) return selected
  const id = block.url.split('/').at(-1)
  if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid block ID ' + id)
  const path = 'classic/blocks/' + id + '.webp'
  copy(path)
  return { ...block, img: '/' + path }
})

const back = `<a class="return" href="/">← Office</a>
<style>@font-face{font-family:'PT Serif';src:url(/classic/pt.woff2)}
.return,.return:visited{position:fixed;z-index:10;top:12px;left:12px;background:#1b201df5;color:#ffeac4;
padding:10px 16px;font:17px Georgia;border:1px solid #bb9764;border-radius:30px}
@media(max-width:650px){.return{top:auto;bottom:16px}}</style>`
function archive(html) {
  return html
    .replaceAll('//harryjstevens.com/', '/')
    .replace(/https:\/\/ajax.googleapis.com[^']+jquery.min.js/g, '/classic/jquery.js')
    .replace(
      /https:\/\/cdnjs.cloudflare.com[^"]+font-awesome.min.css/g,
      '/classic/css/font-awesome.min.css',
    )
    .replace(/<link [^>]*(?:FontAwesome.otf|fonts.googleapis.com)[^>]*>/g, '')
    .replace(/<script>\s*\(function\(i,s,o,g,r,a,m\)[\s\S]*?<\/script>/, '')
    .replace('<body>', '<body>' + back)
}
for (const slug of readdirSync('blog').filter((slug) => existsSync('blog/' + slug + '/index.html'))) {
  const path = 'blog/' + slug + '/index.html'
  const source = read(path)
  emit('classic/' + path, archive(source).replaceAll("src='../../", "src='/"))
  const link = links.find((x) => x.slug === slug)
  const body = source.match(
    /<div class='blog-wrapper'>[\s\S]*?<\/h1>([\s\S]*?)<\/div><div class="footer">/,
  )
  if (!link || !body) throw Error('Missing blog listing or article body for ' + slug)
  emit(
    path,
    renderPost({
      ...link,
      title: link.headline,
      // The Medium export splits individual code samples across adjacent blocks.
      html: body[1].replace(/<\/pre><pre[^>]*>/g, '\n'),
      original: link.url,
    }),
  )
  link.url = '/blog/' + slug + '/'
}

// The classic directory uses a fixed snapshot, independent of the editable lists.
const lists = {
  Published: archived.published,
  Blog: archived.blog,
  Blocks: classicBlocks,
}
let nav = '',
  sections = ''
for (const [name, items] of Object.entries(lists)) {
  const id = name.toLowerCase()
  nav += `<div class="nav-link-cat ${id}"><a href="#${id}">${name}</a></div>`
  sections += `<section class="body-section ${id}" id="${id}"><h3>${name}</h3>`
  sections +=
    items
      .map((x) => {
        const photo =
          name === 'Published' && x.img
            ? `<div class="img-wrapper" style="background-image:url('/${x.img}')"></div>`
            : ''
        const style =
          name === 'Blocks'
            ? `style="background-image:linear-gradient(#fffc,#fff4),url('${escape(x.img)}')"`
            : ''
        const pub = name === 'Published' ? x.publication + ' | ' : ''
        return `<a href="${escape(x.url)}" target="_blank" rel="noopener"><div class="article" ${style}>${photo}<div class="headline">${escape(x.headline)}</div><div class="dateline">${escape(pub + x.date)}</div></div></a>`
      })
      .join('') + '</section>'
}
emit(
  'classic/index.html',
  read('classic/index.html')
    .replace('<!--nav-->', () => nav)
    .replace('<!--sections-->', () => sections),
)

const posts = []
for (const file of existsSync('posts') ? readdirSync('posts').filter((f) => f.endsWith('.json')) : []) {
  const p = validatePost(json('posts/' + file))
  if (file !== p.slug + '.json' || existsSync('blog/' + p.slug))
    throw Error('Invalid or reserved post filename: ' + file)
  emit('blog/' + p.slug + '/index.html', renderPost(p))
  posts.push({
    headline: p.title,
    date: p.date,
    url: '/blog/' + p.slug + '/',
    publication: 'Harry Stevens',
  })
}
posts.sort((a, b) => b.date.localeCompare(a.date))
const libraries = validateCollection('libraries', json('data/libraries.json'))
const blog = [...posts, ...links]
emit('library.json', JSON.stringify({ articles, libraries, blog }))
const frames = pictures
  .map(({ id, rect }) => {
    const { headline, url } = classicBlocks.find((block) => block.url.endsWith('/' + id))
    const [x, y, width, height] = rect
    return `<a class="object discovery picture" href="${escape(url)}" aria-label="${escape(headline)}" target="_blank" rel="noopener">
    <svg viewBox="${rect.join(' ')}" preserveAspectRatio="none" aria-hidden="true">
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="1"/>
    </svg></a>`
  })
  .join('\n')
const localPort = process.argv[2] === '--dev-room' && Number(process.argv[3])
const entrance = localPort ? `http://127.0.0.1:${localPort}/` : 'https://write.harryjstevens.com/'
const door =
  process.env.WRITING_ROOM_ENABLED === 'true'
    ? `<a class="bookcase" href="${entrance}" aria-label="Enter the secret room"><i aria-hidden="true"></i></a>`
    : ''
if (door) await sharp('room/door.webp').resize(500).toFile('dist/assets/passage.webp')
// Include the newspaper in the first paint, independently of the collection request.
const first = articles[0]
const photo = first.img ? '<img src="/assets/clip.webp" alt="">' : ''
const clip = `<small>${escape(first.publication)}  ·  ${escape(first.date)}</small>${photo}${escape(first.headline)}`
// Embed only the selected painting in a render-blocking stylesheet. A normal
// background URL can leave a blank frame while the browser fetches the image.
for (const { id, table } of layouts) {
  const name = table ? id + '-study' : 'study'
  const picture = await sharp('dist/assets/' + name + '.webp')
    .resize(1100, 1100, { fit: 'inside' })
    .webp({ quality: 80 })
    .toBuffer()
  const position = id === 'study' ? '61%' : 'center'
  emit('assets/return-' + id + '.css', `#office #arrival {
    background: url(data:image/webp;base64,${picture.toString('base64')}) ${position} center / cover;
  }
  #arrival progress { visibility: hidden; }`)
}
emit(
  'index.html',
  read('index.html')
    .replace('<!--return-layouts-->', JSON.stringify(layouts.map(({ id, until }) => [id, until])))
    .replace('<!--gallery-->', frames + door)
    .replace('<!--clip-->', () => clip),
)
emit('style.css', read('office/style.css') + weblogStyles)
copy('office/review/index.html','review/index.html')
copy('office/review/review.css','review/review.css')
await build({
  entryPoints: ['office/app.js','office/review/review.js'],
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: 'dist',
  minify: true,
  target: 'es2020',
})
console.log(
  `Built ${articles.length} articles, ${libraries.length} libraries, ${classicBlocks.length} archived blocks, ${links.length + posts.length} blog entries`,
)
emit(
  'blog/index.html',
  `<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Harry’s Blog — Harry Stevens</title>
  <link rel="icon" href="/img/favicon.ico">
  <style>${weblogStyles}${standaloneStyles}
    h1 { text-align: center; margin: 0 }
  </style>
</head>
<body class="blog" id="view">${blogIndex(blog)}</body></html>`,
)
