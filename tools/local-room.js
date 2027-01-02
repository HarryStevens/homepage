// Only npm run dev imports this module. The hosted site authenticates in PHP.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { roomAssets } from './room-assets.js'
import { clipImage, collectionNames } from '../room/collections.js'

const files = new Map([
  ['/room.css', 'text/css'],
  ['/room.js', 'text/javascript'],
  ['/desktop.css', 'text/css'],
  ['/desktop.js', 'text/javascript'],
  ['/desktop.svg', 'image/svg+xml'],
  ['/admin.css', 'text/css'],
  ['/admin.js', 'text/javascript'],
  ['/collections.js', 'text/javascript'],
  ['/door.webp', 'image/webp'],
  ['/title.woff2', 'font/woff2'],
])
const read = (path) => readFileSync(new URL('../' + path, import.meta.url))

export function localRoom(office) {
  let session, entering
  let expires = 0

  return async (req, res) => {
    const { method, headers } = req
    const url = new URL(req.url, 'http://' + headers.host)
    const reply = (status, type, body) => {
      res.writeHead(status, { 'Content-Type': type })
      res.end(body)
      return true
    }
    const html = (template, status = 200) =>
      reply(status, 'text/html; charset=utf-8', template.replace('{{office}}', office))
    const keypad = (error = '', status) =>
      html(
        read('room/keypad.html')
          .toString()
          .replace('Enter password', 'Optional in dev')
          .replace(' required>', '>')
          .replace('current-password', 'off')
          .replace('{{error}}', error),
        status,
      )

    if (method === 'GET' && files.has(url.pathname))
      return reply(200, files.get(url.pathname), read(roomAssets['public' + url.pathname]))

    const loggedIn = Date.now() < expires && headers.cookie?.split('; ').includes('devRoom=' + session)
    if (method === 'POST') {
      if (headers.origin !== 'http://' + headers.host) return reply(403, 'text/plain', 'Invalid origin')
      if (req.url === '/' && headers['content-type'] === 'application/x-www-form-urlencoded') {
        let form = ''
        for await (const chunk of req) {
          form += chunk
          if (form.length > 1024) return reply(413, 'text/plain', 'Form too large')
        }
        if (!new URLSearchParams(form).has('password')) return keypad('Missing password field.', 400)
        session = randomUUID()
        expires = Date.now() + 7200000
        entering = true
        res.setHeader('Set-Cookie', 'devRoom=' + session + '; HttpOnly; SameSite=Strict; Path=/')
        res.writeHead(303, { Location: '/' })
        res.end()
        return true
      }
      if (loggedIn && req.url === '/?action=collections') {
        const images = readdirSync('img')
          .map((file) => 'img/' + file)
          .filter((path) => clipImage.test(path))
        const collections = Object.fromEntries(
          collectionNames.map((key) => [key, JSON.parse(read('data/' + key + '.json'))]),
        )
        return reply(
          200,
          'application/json',
          JSON.stringify({
            collections,
            images,
            enabled: false,
            versions: {},
            receipt: { status: 'draft' },
          }),
        )
      }
      if (loggedIn && req.url === '/?action=logout') {
        expires = 0
        res.setHeader('Set-Cookie', 'devRoom=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/')
        return reply(200, 'application/json', '{}')
      }
    }

    if (method === 'GET' && url.pathname === '/' && !url.searchParams.has('scene')) {
      if (!loggedIn) return keypad()
      if (url.searchParams.has('desktop')) return html(read('room/desktop.html').toString())
      if (url.searchParams.has('admin')) return html(read('room/admin.html').toString())
      if (url.searchParams.has('editor'))
        return html(
          read('writer/index.html')
            .toString()
            .replace('<button id="review">Create pull request…</button>', '')
            .replace(
              '<button id="export">Save to repository</button>',
              '<button id="back-to-desktop">← Desktop</button>',
            )
            .replace(
              /<footer>[^]*?<\/footer>/,
              '<footer>Local drafts only. Publishing is disabled in development.</footer>',
            ),
        )
      const room = read('room/inside.html')
        .toString()
        .replace('{{entering}}', entering ? ' entering' : '')
      entering = false
      return html(room)
    }
    if (!loggedIn) return reply(401, 'application/json', '{"error":"Secret room locked."}')
    if (method === 'GET' && url.searchParams.has('scene')) {
      const scene = url.searchParams.get('scene')
      if (!['phone', 'square', 'wide'].includes(scene)) return reply(404, 'text/plain', 'Unknown scene')
      return reply(200, 'image/webp', read('room/' + scene + '.webp'))
    }
    // Only draft and preview operations may reach the writer from the dev room.
    if (method === 'POST' && !['/list', '/open', '/save', '/preview'].includes(req.url))
      return reply(403, 'application/json', '{"error":"Publishing is disabled in development."}')
    // Authenticated requests for Quill, the editor scripts and draft APIs
    // continue to the same local writer that serves npm run write.
    return false
  }
}
