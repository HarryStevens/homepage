import { readdirSync } from 'node:fs'

// Batch mode stops on the first failed upload or rename. Only mkdir is
// allowed to fail (an existing directory is normal on repeat deployments).
export function transferPlan(root, remote, revision) {
  if (
    !/^\/?[A-Za-z0-9_-][A-Za-z0-9_.\/-]*$/.test(remote) ||
    remote.split('/').some((p) => p === '..') ||
    !/^[a-f0-9]+$/.test(revision)
  )
    throw Error('Specify a dedicated, existing Bluehost document directory.')
  const commands = ['cd ' + remote],
    files = []
  function visit(prefix) {
    for (const entry of readdirSync(root + '/' + prefix, { withFileTypes: true })) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(entry.name)) throw Error('Unsafe filename ' + entry.name)
      const name = prefix + entry.name
      if (entry.isDirectory()) {
        commands.push('-mkdir ' + name)
        visit(name + '/')
      } else if (entry.isFile()) files.push(name)
      else throw Error('Unexpected link in build output')
    }
  }
  visit('')
  const priority = (name) =>
    name === 'index.html' ? 3 : name === 'library.json' ? 2 : name.endsWith('.html') ? 1 : 0
  for (const name of files.sort((a, b) => priority(a) - priority(b))) {
    const temp = name + '.' + revision + '.tmp'
    commands.push('put ' + name + ' ' + temp, 'rename ' + temp + ' ' + name)
  }
  return commands.join('\n') + '\n'
}
