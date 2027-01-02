import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { validateCollection, legacySlugs } from '../room/collections.js'
import { submitCollections } from '../tools/queue.js'

const story = {
  headline: 'A story',
  publication: 'My paper',
  date: '29 February, 2024',
  url: 'https://example.com/',
}
const clip = { ...story, slug: 'a-story', img: 'img/story.gif', hide: '', category: 'Published' }
const project = { name: 'Example', summary: 'Mapping', links: { GitHub: 'https://github.com/example' } }
const collections = {
  blog: legacySlugs.map((slug) => ({ ...story, internal: false, slug, category: 'Blog' })),
  published: [clip],
  libraries: [project],
}
const versions = { blog: '1'.repeat(40), published: '2'.repeat(40), libraries: '3'.repeat(40) }
const batch = { status: 'queued', collections, versions }

test('only safe, renderable collection data can be published', () => {
  for (const [name, rows] of Object.entries(collections))
    assert.equal(validateCollection(name, rows, [clip.img]), rows)
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,test',
    '//example.com',
    'https://user:pass@example.org',
    'https://x/\na',
  ]) {
    assert.throws(() => validateCollection('published', [{ ...clip, url }], [clip.img]))
    assert.throws(() => validateCollection('libraries', [{ ...project, links: { Website: url } }]))
  }
  const hidden = { ...clip, hide: 'TRUE' }
  const text = { ...clip, img: '' }
  assert.doesNotThrow(() => validateCollection('published', [hidden, text]))
  for (const rows of [
    [clip],
    [hidden],
    [{ ...text, date: '29 February, 2025' }],
    [{ ...text, private: true }],
    [{ ...hidden, img: 'img/../other.jpg' }, text],
  ])
    assert.throws(() => validateCollection('published', rows))
  assert.throws(() => validateCollection('blog', collections.blog.slice(1)))
  assert.throws(() => validateCollection('blog', [...collections.blog, collections.blog[0]]))
  assert.throws(() => validateCollection('libraries', [project, project]))
  assert.throws(() => validateCollection('libraries', [{ ...project, links: {} }]))
  assert.throws(() =>
    validateCollection('libraries', [
      { ...project, links: { ...project.links, ' GitHub ': story.url } },
    ]),
  )
})

// Model a fresh main tree on each collection attempt, including a newer
// unrelated file that must survive the operation.
function github() {
  const calls = []
  let head = 'a'.repeat(40)
  const files = new Map([
    ['img/story.gif', 'image'],
    ['index.html', 'unchanged'],
  ])
  for (const [key, version] of Object.entries(versions)) files.set('data/' + key + '.json', version)
  let pending
  async function request(path, method, body) {
    if (path === 'commits/main') return { sha: head, commit: { tree: { sha: 'root' } } }
    if (path === 'git/trees/root?recursive=1')
      return { tree: [...files].map(([path, sha]) => ({ path, sha, mode: '100644' })) }
    calls.push({ path, method, body })
    if (path === 'git/trees') {
      pending = body.tree
      return { sha: 'newTree' }
    }
    if (path === 'git/commits') return { sha: 'b'.repeat(40) }
    if (path === 'git/refs/heads/main') {
      head = body.sha
      for (const { path, content } of pending) {
        files.set(
          path,
          createHash('sha1')
            .update('blob ' + Buffer.byteLength(content) + '\0' + content)
            .digest('hex'),
        )
      }
      return
    }
    assert.equal(path, 'actions/workflows/publish.yml/dispatches')
  }
  return { files, calls, request }
}

test('merge one checked batch atomically and re-dispatch after an interrupted deployment', async () => {
  const { calls, request } = github()
  const result = await submitCollections(batch, request)
  assert.deepEqual(result, { status: 'submitted', commit: 'b'.repeat(40) })
  const [tree, commit, update, dispatch] = calls
  assert.equal(tree.body.base_tree, 'root')
  assert.deepEqual(
    tree.body.tree,
    Object.entries(collections).map(([key, rows]) => ({
      path: 'data/' + key + '.json',
      mode: '100644',
      type: 'blob',
      content: JSON.stringify(rows, null, key === 'published' ? 4 : 2) + '\n',
    })),
  )
  assert.equal(commit.body.tree, 'newTree')
  assert.deepEqual(commit.body.parents, ['a'.repeat(40)])
  assert.deepEqual(update, {
    path: 'git/refs/heads/main',
    method: 'PATCH',
    body: { sha: result.commit, force: false },
  })
  assert.deepEqual(dispatch, {
    path: 'actions/workflows/publish.yml/dispatches',
    method: 'POST',
    body: { ref: 'main' },
  })
  calls.length = 0
  assert.deepEqual(await submitCollections(batch, request), result)
  assert.deepEqual(calls, [dispatch])
})

test('reject other paths, malformed rows and stale versions without writing any files', async () => {
  const { files, calls, request } = github()
  assert.equal(await submitCollections({ status: 'submitted' }, assert.fail), undefined)
  assert.equal(
    (
      await submitCollections(
        {
          ...batch,
          collections: { '../secrets': [clip] },
          versions: { '../secrets': versions.blog },
        },
        assert.fail,
      )
    ).status,
    'invalid',
  )
  assert.equal(
    (
      await submitCollections(
        {
          ...batch,
          collections: { ...collections, libraries: [{ ...project, script: 'no' }] },
        },
        request,
      )
    ).status,
    'invalid',
  )
  files.set('data/libraries.json', 'newer')
  assert.deepEqual(await submitCollections(batch, request), { status: 'conflict' })
  assert.deepEqual(calls, [])
  const onlyClips = {
    ...batch,
    collections: { published: [clip] },
    versions: { published: versions.published },
  }
  await assert.rejects(
    submitCollections(onlyClips, async (...args) => {
      if (args[1] === 'PATCH') throw Error('main advanced')
      return request(...args)
    }),
    /main advanced/,
  )
  assert.equal(calls.length, 2)
  assert.deepEqual(
    calls[0].body.tree.map((file) => file.path),
    ['data/published.json'],
  )
})
