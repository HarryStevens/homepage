import { watch } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'

process.env.WRITING_ROOM_ENABLED ??= 'true'

function rebuild() {
  execFileSync(process.execPath, ['tools/build.js'], { stdio: 'inherit' })
}
rebuild()
const server = spawn('python3', ['tools/serve-dev.py'], {
  stdio: 'inherit',
})
let timer
const watcher = watch('.', { recursive: true }, (_, path) => {
  if (
    !path ||
    !/^(?:index\.html$|(?:office|data|img|lib|css|js|classic|blog|posts|tools)[/\\])/.test(path)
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
  process.exitCode = code ?? 1
})
