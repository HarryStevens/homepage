import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { validatePost } from './posts.js'

export async function submit(entry, request = github) {
  if (entry?.status !== 'queued') return
  const { version } = entry
  let post
  try {
    post = validatePost(entry.post)
    if (
      typeof post.date !== 'string' ||
      existsSync('blog/' + post.slug) ||
      (version !== null && (typeof version !== 'string' || !/^[a-f0-9]{40}$/.test(version)))
    )
      throw Error()
  } catch {
    return { status: 'invalid' }
  }
  const { slug } = post
  const bytes = Buffer.from(JSON.stringify(post, null, 2) + '\n')
  const hash = createHash('sha1')
    .update('blob ' + bytes.length + '\0')
    .update(bytes)
    .digest('hex')
  const path = 'contents/posts/' + slug + '.json'
  const current = await request(path + '?ref=main')
  let commit
  // Recover after a successful write followed by a dispatch or SFTP outage.
  if (current?.sha === hash) {
    commit = (await request('commits/main')).sha
  } else {
    if ((current?.sha ?? null) !== version) return { status: 'conflict' }
    const result = await request(path, 'PUT', {
      branch: 'main',
      message: 'Publish ' + slug,
      content: bytes.toString('base64'),
      ...(version ? { sha: version } : {}),
    })
    commit = result.commit.sha
  }
  // A push made by GITHUB_TOKEN does not trigger the normal push workflow.
  await request('actions/workflows/publish.yml/dispatches', 'POST', { ref: 'main' })
  return { status: 'submitted', slug, version: hash, commit }
}

async function github(path, method = 'GET', data) {
  const res = await fetch('https://api.github.com/repos/HarryStevens/homepage/' + path, {
    method,
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (res.status === 404 && method === 'GET' && path.startsWith('contents/')) return null
  if (!res.ok)
    throw Error(
      'GitHub ' + method + ' failed (' + res.status + '). Check workflow permissions and branch rules.',
    )
  if (res.status !== 204) return res.json()
}
