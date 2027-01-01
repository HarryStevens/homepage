import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
export function transfer(batch, cwd, quiet = false) {
  const {
    BLUEHOST_HOST: host,
    BLUEHOST_USER: user,
    BLUEHOST_PORT: port,
    BLUEHOST_PATH: path,
    BLUEHOST_SSH_KEY: key,
    BLUEHOST_KNOWN_HOSTS: known,
    GITHUB_SHA: sha,
    GITHUB_REF: ref,
  } = process.env
  if (ref !== 'refs/heads/main' || !sha || !host || !user || !path || !key || !known)
    throw Error('Check the main branch and the production environment settings.')
  if (
    !/^[a-z0-9][a-z0-9.-]*$/i.test(host) ||
    !/^[a-z0-9_][a-z0-9_-]*$/i.test(user) ||
    (port && (!/^\d+$/.test(port) || Number(port) > 65535 || Number(port) < 1))
  )
    throw Error('Invalid SFTP connection settings.')
  const dir = mkdtempSync(join(tmpdir(), 'deploy-'))
  try {
    const identity = join(dir, 'identity'),
      hosts = join(dir, 'known_hosts')
    writeFileSync(identity, key.trim() + '\n', { mode: 0o600 })
    writeFileSync(hosts, known.trim() + '\n', { mode: 0o600 })
    const result = spawnSync(
      'sftp',
      [
        '-F',
        '/dev/null',
        '-P',
        port || '22',
        '-i',
        identity,
        '-o',
        'IdentitiesOnly=yes',
        '-o',
        'BatchMode=yes',
        '-o',
        'StrictHostKeyChecking=yes',
        '-o',
        'UserKnownHostsFile=' + hosts,
        '-o',
        'GlobalKnownHostsFile=/dev/null',
        '-o',
        'ConnectTimeout=20',
        '-o',
        'ServerAliveInterval=20',
        '-b',
        '-',
        user + '@' + host,
      ],
      {
        cwd,
        encoding: 'utf8',
        input: batch,
        stdio: ['pipe', quiet ? 'pipe' : 'inherit', 'inherit'],
        env: { PATH: process.env.PATH },
      },
    )
    if (result.error) throw result.error
    if (result.status !== 0) throw Error('SFTP deployment failed. Inspect the log before retrying.')
    return result.stdout
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
