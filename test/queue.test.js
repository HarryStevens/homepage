import test from 'node:test'
import assert from 'node:assert/strict'
import { submit } from '../tools/queue.js'

const post = {
  title: 'A post',
  date: '2026-01-01',
  slug: 'a-post',
  html: '<p>Hello</p><script>bad()</script>',
  private: 'exclude',
}
const entry = { status: 'queued', version: null, post }
test('create and update only sanitized post JSON, explicitly request checks', async () => {
  for (const version of [null, 'f'.repeat(40)]) {
    const calls = []
    const result = await submit({ ...entry, version }, async (path, method, body) => {
      calls.push([path, method, body])
      if (!method) return version ? { sha: version } : null
      if (method === 'PUT') return { commit: { sha: 'a'.repeat(40) } }
    })
    assert.equal(result.status, 'submitted')
    assert.equal(calls.length, 3)
    const [path, method, body] = calls[1]
    assert.equal(path, 'contents/posts/a-post.json')
    assert.equal(method, 'PUT')
    assert.equal(body.branch, 'main')
    assert.equal(body.sha, version ?? undefined)
    assert.deepEqual(JSON.parse(Buffer.from(body.content, 'base64')), {
      title: post.title,
      date: post.date,
      slug: post.slug,
      html: '<p>Hello</p>',
    })
    assert.deepEqual(calls[2], ['actions/workflows/publish.yml/dispatches', 'POST', { ref: 'main' }])
    const retry = await submit(entry, async (p, m) => {
      assert.notEqual(m, 'PUT')
      return { sha: p === 'commits/main' ? result.commit : result.version }
    })
    assert.deepEqual(retry, result)
  }
})
test('ignore receipts, reject invalid input and stale updates, leave outages retryable', async () => {
  assert.equal(await submit({ status: 'submitted' }, assert.fail), undefined)
  for (const slug of [
    '../test',
    'introducing-party-time-an-npm-package-for-converting-indian-political-party-names',
  ]) {
    assert.equal((await submit({ ...entry, post: { ...post, slug } }, assert.fail)).status, 'invalid')
  }
  const stale = await submit({ ...entry, version: 'a'.repeat(40) }, async (path, method) => {
    assert.equal(method, undefined)
    return { sha: 'b'.repeat(40) }
  })
  assert.equal(stale.status, 'conflict')
  await assert.rejects(
    submit(entry, async (p, m) => {
      if (m === 'POST') throw Error('dispatch failed')
      if (m === 'PUT') return { commit: { sha: 'a'.repeat(40) } }
      return null
    }),
    /dispatch failed/,
  )
})
