import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const repository = 'repos/HarryStevens/homepage'
async function api(method, path, data) {
  return new Promise((resolve, reject) => {
    const args = ['api', '--hostname', 'github.com', '--method', method, repository + '/' + path]
    if (data) args.push('--input', '-')
    const gh = spawn('gh', args, { env: { ...process.env, GH_PROMPT_DISABLED: '1' }, timeout: 60000 })
    let output = ''
    gh.stdout.on('data', (chunk) => (output += chunk))
    gh.stderr.resume()
    gh.stdin.on('error', () => {})
    gh.stdin.end(data ? JSON.stringify(data) : '')
    gh.on('error', () => reject(Error('Install the GitHub CLI and run gh auth login.')))
    gh.on('close', (code) => {
      if (code !== 0)
        return reject(
          Error(
            'GitHub could not complete ' +
              method +
              ' ' +
              path +
              '. Check gh auth status, repository permissions and the main branch.',
          ),
        )
      try {
        resolve(JSON.parse(output))
      } catch {
        reject(Error('Unexpected GitHub response.'))
      }
    })
  })
}

// Branch from remote main. Never switch the author's checkout, stage changes,
// push unrelated files, or grant the deployed site access to GitHub.
export async function requestReview(post, editing, send = api) {
  const branch = 'post/' + post.slug + '-' + randomUUID().slice(0, 8)
  const base = await send('GET', 'git/ref/heads/main')
  const path = 'posts/' + post.slug + '.json'
  const commit = await send('GET', 'git/commits/' + base.object.sha)
  const { tree, truncated } = await send('GET', 'git/trees/' + commit.tree.sha + '?recursive=1')
  if (truncated) throw Error('Cannot check the full file list. Submit the post using Git instead.')
  const existing = tree.find((entry) => entry.path === path)
  if (existing && !editing)
    throw Error(
      'That URL is already published. Choose another URL or open the existing post for editing.',
    )
  const message = (existing ? 'Edit' : 'Publish') + ' “' + post.title + '”'
  await send('POST', 'git/refs', { ref: 'refs/heads/' + branch, sha: base.object.sha })
  try {
    await send('PUT', 'contents/' + path, {
      message,
      branch,
      sha: existing?.sha,
      content: Buffer.from(JSON.stringify(post, null, 2) + '\n').toString('base64'),
    })
    const pr = await send('POST', 'pulls', {
      title: message,
      base: 'main',
      head: branch,
      body:
        'Blog post for /blog/' + post.slug + '/. Review the rendered preview locally before merging.',
    })
    return pr.html_url
  } catch (err) {
    throw Error(
      err.message + ' Branch ' + branch + ' was created. Check it on GitHub before trying again.',
    )
  }
}
