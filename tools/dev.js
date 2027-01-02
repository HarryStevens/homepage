import { execFileSync, spawn } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { watch } from 'node:fs'
import { once } from 'node:events'
import { localRoom } from './local-room.js'
import { createWriter } from './write.js'

process.env.WRITING_ROOM_ENABLED ??= 'true'

const port = Number(process.env.DEV_PORT || 3000)
const office = 'http://localhost:' + port + '/'
const build = ['tools/build.js']
let room, code
if (process.env.WRITING_ROOM_ENABLED === 'true') {
  code = String(randomInt(100000, 1000000))
  room = createWriter(localRoom(office, code))
  room.listen(0, '127.0.0.1')
  await once(room, 'listening')
  build.push('--dev-room', String(room.address().port))
}

function rebuild() {
  execFileSync(process.execPath, build, { stdio: 'inherit' })
}
rebuild()
if (room) console.log('Local secret room code: ' + code)
const server = spawn('python3', ['tools/serve-dev.py', String(port)], {
  stdio: 'inherit',
})
let timer
const watcher = watch('.', { recursive: true }, (_, path) => {
  if (
    !path ||
    !/^(?:index\.html$|(?:office|data|img|lib|css|js|classic|blog|posts|tools|room|writer)[/\\])/.test(
      path,
    )
  )
    return
  clearTimeout(timer)
  timer = setTimeout(() => {
    try {
      rebuild()
    } catch {
      console.warn('Build failed. Waiting for changes.')
    }
  }, 200)
})
server.on('exit', (code) => {
  clearTimeout(timer)
  watcher.close()
  room?.close()
  process.exitCode = code ?? (server.killed ? 0 : 1)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.kill())
