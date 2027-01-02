export const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )

// The office laptop and the standalone /blog/ page share the same directory.
export function blogIndex(blog) {
  let last = ''
  let entries = ''
  for (const row of blog) {
    const year = row.date.match(/\d{4}/)[0]
    if (year !== last) {
      entries += `<h2>${year}</h2>`
      last = year
    }
    const target = row.url.startsWith('/') ? '' : ' target="_blank" rel="noopener"'
    entries += `<p class="entry"><a href="${escape(row.url)}"${target}>${escape(row.headline)}</a>
      <small>${escape(row.publication)} · ${escape(row.date)}</small></p>`
  }
  return `<section class="browser">
    <div class="titlebar"><b>◈ &nbsp; Harry’s Blog — Internet Explorer</b><a href="/" aria-label="Back to office">×</a></div>
    <div class="address">Address <span>http://harryjstevens.com/blog/</span></div>
    <div class="web"><h1>Harry’s Blog</h1><p class="welcome">✧ &nbsp; Notes, talks &amp; links &nbsp; ✧</p><hr>
      ${entries}<hr><a href="/">Return home</a>
    </div>
    <div class="status">✓ &nbsp; Done</div>
  </section>`
}

export const weblogStyles = `
/* A late-'90s web directory inside the laptop */
.blog {
  color-scheme: light;
  background-color: #090b29;
  background-image:
    radial-gradient(1px 1px at 15px 48px, #fff, transparent),
    radial-gradient(2px 2px at 60px 22px, #bbcaf5, transparent),
    radial-gradient(1px 1px at 12px 9px, #fff, transparent),
    radial-gradient(ellipse at top, #191c5e, transparent 72%);
  background-size:
    81px 92px,
    177px 148px,
    69px 137px,
    100% 100%;
}
.browser {
  max-width: 828px;
  margin: 72px auto;
  background: #c0c0c0;
  color: #070718;
  border: 3px outset #eee;
  padding: 4px;
  box-shadow: 9px 9px #020114b3;
  font:
    16px Arial,
    sans-serif;
}
.titlebar,
.address,
.status {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px;
  font-size: 14px;
}
.titlebar {
  background: linear-gradient(90deg, #000080, #187bb7);
  color: white;
  justify-content: space-between;
}
.titlebar a {
  background: silver;
  color: #000;
  border: 2px outset #eee;
  padding: 0 4px;
  font: bold 17px/1 Arial;
}
.address span,
.web,
.status {
  border: 2px inset #eee;
}
.address span {
  flex: 1;
  background: white;
  padding: 4px 8px;
}
.web {
  background: #fffff5;
  padding: 26px 7%;
  font:
    19px 'Times New Roman',
    serif;
}
#view.blog h1,
.web .blog-name {
  font:
    bold italic clamp(44px, 6vw, 72px) 'Times New Roman',
    serif;
  color: #15267e;
  letter-spacing: -0.045em;
  text-shadow: 2px 2px #cfcff7;
}
.welcome {
  text-align: center;
  color: #7d1263;
  font-weight: bold;
  margin: 6px auto 20px;
}
.web a {
  color: #0000ee;
  text-decoration: underline;
}
.web a:visited {
  color: #551a8b;
}
.web a:hover {
  color: #c01818;
}
.web h2 {
  font-size: 23px;
  color: #171458;
  margin: 1.25em 0 0.5em;
}
.web small {
  display: block;
  margin-top: 5px;
  font: 13px Arial;
  color: #505054;
}
.entry {
  margin: 0 0 19px;
  overflow-wrap: anywhere;
}
.status {
  margin-top: 4px;
}
@media (max-width: 980px) {
  .browser {
    width: 95%;
  }
}
@media (max-width: 650px) {
  .web {
    padding: 25px 5%;
  }
  .address,
  .address span {
    font-size: 12px;
  }
  .titlebar {
    font-size: 12px;
  }
}
`

export const standaloneStyles = `
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  display: flow-root;
  min-height: 100vh;
  background-attachment: fixed;
}
.titlebar a,
.web a.blog-name {
  text-decoration: none;
}
.address span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 650px) {
  .browser {
    margin: 12px auto;
  }
  .web {
    padding-block: 18px;
  }
}
`

export const postStyles = `
.blog-name {
  display: block;
  text-align: center;
}
.web .welcome a {
  color: inherit;
}
article {
  overflow-wrap: anywhere;
  font-size: 20px;
  line-height: 1.48;
  margin: 1.5em 0 2em;
}
h1,
h2,
h3 {
  color: #171458;
  line-height: 1.1;
  text-wrap: balance;
}
h1 {
  font-size: clamp(28px, 4.6vw, 38px);
  margin: 0 0 12px;
}
article small {
  line-height: 1.6;
  margin-bottom: 2em;
}
blockquote {
  margin-inline: 0;
  padding-left: 1em;
  border-left: 3px solid #7d1263;
}
code,
pre {
  font:
    0.84em/1.5 'Courier New',
    monospace;
}
code {
  color: #7d1263;
}
pre {
  padding: 1em;
  overflow: auto;
  background: #eeeef8;
  border: 2px inset #eee;
}
pre code {
  font: inherit;
  color: inherit;
}
figure {
  margin: 1em 0;
}
figure div {
  padding: 0 !important;
  max-width: 100% !important;
  height: auto !important;
}
img {
  max-width: 100%;
  height: auto;
}
figcaption {
  font:
    italic 16px/1.4 'Times New Roman',
    serif;
}
footer {
  display: flex;
  justify-content: space-between;
  padding-top: 10px;
}
@media (max-width: 650px) {
  article {
    font-size: 18px;
  }
}
`
