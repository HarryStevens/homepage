import { build } from 'esbuild'
import { roomAssets } from './room-assets.js'
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
const target = '.room/public/'
mkdirSync(target, { recursive: true })
mkdirSync('.room/private', { recursive: true })
for (const [src, name] of Object.entries({
  'room/index.php': 'index.php',
  'office/assets/london.webp': 'study.webp',
  'writer/editor.js': 'editor.js',
  'writer/editor.css': 'editor.css',
  'node_modules/quill/dist/quill.js': 'quill.js',
  'node_modules/quill/dist/quill.snow.css': 'quill.css',
}))
  copyFileSync(src, target + name)
for (const [path, src] of Object.entries(roomAssets)) copyFileSync(src, '.room/' + path)
const quillVersion = JSON.parse(readFileSync('node_modules/quill/package.json', 'utf8')).version
const template = readFileSync('writer/index.html', 'utf8')
  .replace(/\/quill\.(js|css)"/g, `/quill.$1?v=${quillVersion}"`)
  .replace('<body>', '<body class="hosted">')
  .replace(
    '<script defer src="/editor.js">',
    '<link rel="stylesheet" href="/room.css?v=vault1"><script defer src="/posts.js"></script><script defer src="/editor.js">',
  )
  .replace('src="/editor.js"', 'src="/editor.js?v=desktop1"')
  .replace('<div class="paper">', '<p id="publication" role="status"></p><div class="paper">')
  .replace('Create pull request…', 'Publish…')
  .replace(
    '<button id="export">Save to repository</button>',
    '<div class="exits"><button id="back-to-desktop">← Desktop</button><button id="logout">Lock &amp; return to office</button></div>',
  )
  .replace(
    /<footer>[^]*?<\/footer>/,
    '<footer>Drafts are private. Publish queues a copy for GitHub. Later edits stay private until you publish again.</footer>',
  )
writeFileSync('.room/private/editor.html', template)
await build({
  entryPoints: ['tools/posts.js'],
  bundle: true,
  globalName: 'Post',
  outfile: target + 'posts.js',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
})
