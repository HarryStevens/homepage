import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, renameSync } from 'node:fs'
import { renderPost, validatePost, slugPattern } from './posts.js'
import { requestReview } from './review.js'

const assets = new Map(
  Object.entries({
    '/': 'writer/index.html',
    '/editor.js': 'writer/editor.js',
    '/editor.css': 'writer/editor.css',
    '/quill.js': 'node_modules/quill/dist/quill.js',
    '/quill.css': 'node_modules/quill/dist/quill.snow.css',
  }),
)
const draftPattern = /^[a-f0-9-]{36}$/
function save(path, post) {
  const tmp = path + '.' + randomUUID() + '.tmp'
  writeFileSync(tmp, JSON.stringify(post, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  renameSync(tmp, path)
}
function read(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}
function list(dir) {
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => {
      const item = read(dir + '/' + file)
      return {
        id: file.slice(0, -5),
        title: item.title || 'Untitled',
        updated: item.updated || item.date,
      }
    })
    .sort((a, b) => b.updated.localeCompare(a.updated))
}
export function createWriter(room) {
  for (const dir of ['.drafts', 'posts']) mkdirSync(dir, { recursive: true })
  return createServer((req, res) => handle(req, res, room))
}

async function handle(req, res, room) {
  const host = '127.0.0.1:' + req.socket.localPort
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Type', 'application/json')
  const send = (object) => res.end(JSON.stringify(object))
  try {
    if (req.headers.host !== host) throw Error('Open the editor on ' + host)
    // The dev office wraps the entire writer, including draft APIs, in the room session.
    if (room && (await room(req, res))) return
    if (req.method === 'GET' && assets.has(req.url)) {
      res.setHeader(
        'Content-Type',
        req.url === '/'
          ? 'text/html; charset=utf-8'
          : req.url.endsWith('.css')
            ? 'text/css'
            : 'text/javascript; charset=utf-8',
      )
      return res.end(readFileSync(new URL('../' + assets.get(req.url), import.meta.url)))
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json'
    ) {
      res.writeHead(403)
      return send({ error: 'Local editor only.' })
    }
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 12 * 1024 * 1024) throw Error('Post exceeds 12 MB. Reduce image sizes.')
      chunks.push(chunk)
    }
    const input = JSON.parse(Buffer.concat(chunks))
    const { id, source, title, date, slug, html } = input
    if (req.url === '/list') return send({ drafts: list('.drafts'), posts: list('posts') })
    if (req.url === '/open') {
      if (source === 'posts' && slugPattern.test(id))
        return send({ ...read('posts/' + id + '.json'), editing: id })
      if (source === 'drafts' && draftPattern.test(id)) return send(read('.drafts/' + id + '.json'))
      throw Error('Invalid document')
    }
    const editing =
      typeof input.editing === 'string' && slugPattern.test(input.editing) ? input.editing : null
    if (req.url === '/save' && draftPattern.test(id)) {
      save('.drafts/' + id + '.json', {
        title,
        date,
        slug,
        html,
        editing,
        updated: new Date().toISOString(),
      })
      return send({ saved: true })
    }
    const post = validatePost(input)
    if (existsSync('blog/' + post.slug)) throw Error('This URL belongs to an archived post.')
    if (req.url === '/preview') return send({ page: renderPost(post) })
    if (req.url === '/review' && input.confirm === true)
      return send({ url: await requestReview(post, editing === post.slug) })
    if (req.url === '/export') {
      const path = 'posts/' + post.slug + '.json'
      if (existsSync(path) && editing !== post.slug)
        throw Error('URL taken. Open the saved post or use a different URL.')
      save(path, post)
      return send({ path })
    }
    throw Error('Unknown operation.')
  } catch (err) {
    res.statusCode = 400
    send({ error: err.message })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.WRITER_PORT || 4174)
  createWriter().listen(port, '127.0.0.1', () =>
    console.log('Open http://127.0.0.1:' + port + ' in your browser to write. Press Ctrl+C to stop.'),
  )
}
