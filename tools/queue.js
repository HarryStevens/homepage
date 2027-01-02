import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { validatePost } from './posts.js'
import { collectionNames, collectionJSON, validateCollection } from '../room/collections.js'

function blobHash(bytes) {
  return createHash('sha1')
    .update('blob ' + bytes.length + '\0')
    .update(bytes)
    .digest('hex')
}

async function deploy(request) {
  // A push made by GITHUB_TOKEN does not trigger the normal push workflow.
  await request('actions/workflows/publish.yml/dispatches', 'POST', { ref: 'main' })
}

// Fast-forward main once for the entire batch. The checked parent, file versions
// and non-forced ref update protect both the edited files and unrelated work.
export async function submitCollections(entry, request = github) {
  if (entry?.status !== 'queued') return
  const { collections, versions } = entry
  const names = Object.keys(collections ?? {})
  if (
    !names.length ||
    names.length !== Object.keys(versions ?? {}).length ||
    names.some(
      (name) =>
        !collectionNames.includes(name) ||
        typeof versions[name] !== 'string' ||
        !/^[0-9a-f]{40}$/.test(versions[name]),
    )
  )
    return { status: 'invalid' }

  const base = await request('commits/main')
  const baseTree = base.commit.tree.sha
  const snapshot = await request('git/trees/' + baseTree + '?recursive=1')
  if (snapshot.truncated) throw Error('Incomplete repository tree.')
  const files = new Map(snapshot.tree.filter((f) => f.mode === '100644').map((f) => [f.path, f.sha]))
  const images = [...files.keys()].filter((path) => path.startsWith('img/'))
  const tree = []
  for (const name of names) {
    const rows = collections[name]
    try {
      validateCollection(name, rows, images)
    } catch {
      return { status: 'invalid' }
    }
    const path = 'data/' + name + '.json'
    const content = collectionJSON(name, rows)
    const current = files.get(path)
    if (current === blobHash(Buffer.from(content))) continue
    if (current !== versions[name]) return { status: 'conflict' }
    tree.push({ path, mode: '100644', type: 'blob', content })
  }
  // On retry after a dispatch or receipt failure the files can already match.
  let commit = base.sha
  if (tree.length) {
    const next = await request('git/trees', 'POST', { base_tree: baseTree, tree })
    const result = await request('git/commits', 'POST', {
      message: 'Update site collections: ' + names.join(', '),
      tree: next.sha,
      parents: [base.sha],
    })
    commit = result.sha
    await request('git/refs/heads/main', 'PATCH', { sha: commit, force: false })
  }
  await deploy(request)
  return { status: 'submitted', commit }
}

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
  const hash = blobHash(bytes)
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
  await deploy(request)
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
