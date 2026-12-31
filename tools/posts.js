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

export function renderPost({ title, date, html }) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)} — Harry Stevens</title>
  <style>body{max-width:700px;margin:0 auto;padding:75px 22px;font:20px/1.55 Georgia,serif;color:#181820;background:#fffef9}
  h1,h2,h3{line-height:1.15}img{max-width:100%}pre{overflow:auto;background:#eee;padding:1em}
  article{overflow-wrap:anywhere}blockquote{border-left:3px solid #bbb;padding-left:18px;margin-left:0}
  nav{background:#e2e1dc;border:2px outset white;padding:8px 14px;position:fixed;inset:0 0 auto;font:18px 'Times New Roman',serif}
  a{color:blue}a:visited{color:purple}</style>
  <nav><a href="/">← Office</a> &nbsp; | &nbsp; <a href="/#blog">Harry’s blog</a></nav>
  <article><h1>${escape(title)}</h1><small>Harry Stevens &middot; <time>${date}</time></small><hr>${html}</article></html>`
}
