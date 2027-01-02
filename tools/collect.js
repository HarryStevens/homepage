import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { transfer } from './sftp.js'
import { submit, submitCollections } from './queue.js'

const dir = mkdtempSync(join(tmpdir(), 'outbox-'))
try {
  const run = (batch) => transfer('cd writing-room/private/outbox\n' + batch + '\n', dir, true)
  const files = run('ls -1')
    .split(/\r?\n/)
    .filter((name) => name === 'collections.json' || /^[a-f0-9][a-f0-9-]{35}\.json$/.test(name))
  if (files.length) run(files.map((name) => 'get ' + name + ' ' + name).join('\n'))
  let count = 0
  for (const name of files) {
    let entry
    try {
      entry = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    } catch {
      throw Error('Unreadable outbox file.')
    }
    const receipt = name === 'collections.json' ? await submitCollections(entry) : await submit(entry)
    if (!receipt) continue
    // Keep the rejected copy in the private outbox until the next submission.
    if (name === 'collections.json' && ['invalid', 'conflict'].includes(receipt.status)) {
      receipt.collections = entry.collections
      receipt.versions = entry.versions
      receipt.uploads = entry.uploads
    }
    writeFileSync(join(dir, 'receipt'), JSON.stringify(receipt), { mode: 0o600 })
    run('put receipt ' + name + '.tmp\nrename ' + name + '.tmp ' + name)
    console.log('Publication status: ' + receipt.status)
    count++
  }
  console.log('Processed ' + count + ' submissions.')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
