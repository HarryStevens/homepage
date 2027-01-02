import { weblogStyles, postStyles } from '../office/weblog.js'
import sanitize from 'sanitize-html'

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )

export function validatePost({ title, slug, date, html }) {
  if (!slugPattern.test(slug) || typeof slug !== 'string' || slug.length > 96)
    throw Error('Use a short URL with lowercase letters, numbers and hyphens.')
  if (typeof title !== 'string' || !title.trim() || title.length > 250)
    throw Error('Add a title of up to 250 characters.')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Date.parse(date + 'T12:00Z') ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error('Choose a valid date.')
  if (typeof html !== 'string') throw Error('Write your post first.')
  const clean = sanitize(html, {
    allowedTags: [
      'p',
      'br',
      'h2',
      'h3',
      'strong',
      'em',
      'u',
      's',
      'blockquote',
      'ol',
      'ul',
      'li',
      'pre',
      'code',
      'img',
      'a',
      'sub',
      'sup',
    ],
    allowedAttributes: { a: ['href'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['https', 'data'] },
    allowProtocolRelative: false,
    exclusiveFilter: ({ tag, attribs }) =>
      tag === 'img' &&
      !/^(?:https:\/\/|data:image\/(?:jpeg|png|gif|webp);base64,[a-zA-Z0-9+/]+=*$)/.test(attribs.src),
  })
  if (!clean.replace(/<[^>]*>/g, '').trim() && !clean.includes('<img '))
    throw Error('Write your post first.')
  return { title: title.trim(), slug, date, html: clean }
}

export function renderPost({ title, slug, date, html, original }) {
  const credit = original
    ? `Last updated on ${escape(date)} · <a href="${escape(original)}">Originally published on Medium</a>`
    : `Harry Stevens · <time>${escape(date)}</time>`
  return `<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)} — Harry Stevens</title>
  <link rel="icon" href="/img/favicon.ico">
  <style>${weblogStyles}${postStyles}</style>
</head>
<body class="blog">
  <main class="browser" id="top">
    <div class="titlebar"><b>◈ &nbsp; Harry’s Blog — Internet Explorer</b><a href="/" aria-label="Back to office">×</a></div>
    <div class="address">Address <span>http://harryjstevens.com/blog/${escape(slug)}/</span></div>
    <div class="web">
      <header><a class="blog-name" href="/#blog">Harry’s Blog</a>
        <nav class="welcome">✧ &nbsp; <a href="/#blog">Blog index</a> &nbsp; · &nbsp; <a href="/">Office</a> &nbsp; ✧</nav>
      </header>
      <hr>
      <article>
        <h1>${escape(title)}</h1>
        <small>${credit}</small>
        ${html}
      </article>
      <hr>
      <footer><a href="/#blog">← Blog index</a><a href="#top">Back to top ↑</a></footer>
    </div>
    <div class="status">✓ &nbsp; Done</div>
  </main>
</body></html>`
}
