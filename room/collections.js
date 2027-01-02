// The editor, outbox collector and public build enforce the same data contract.
// These pages have local article bodies and permanent public URLs.
export const legacySlugs = [
  'how-i-built-a-twitter-bot-that-tweets-100-year-old-new-york-times-articles',
  'introducing-party-time-an-npm-package-for-converting-indian-political-party-names',
]
export const collectionNames = ['blog', 'published', 'libraries']
export const maxUploadBytes = 6 * 1024 * 1024
export const maxUploadFiles = 8
export const maxImagePixels = 24_000_000
export const clipImage = /^img\/[a-z0-9_][a-z0-9_.-]*\.(?:gif|jpe?g|png|webp)$/i

function check(condition, message) {
  if (!condition) throw Error(message)
}

function text(value, label, max) {
  check(
    typeof value === 'string' && value.trim() && value.length <= max && !/[\x00-\x1f\x7f]/.test(value),
    'Enter ' + label + ' (up to ' + max + ' characters).',
  )
}

function link(value) {
  text(value, 'a URL', 2048)
  let url
  try {
    url = new URL(value)
  } catch {}
  check(
    url &&
      /^https?:\/\/[^/]/i.test(value) &&
      !/[\\\s<>"\x60]/.test(value) &&
      !url.username &&
      !url.password,
    'Use a complete http or https URL without spaces or login details.',
  )
}

function fields(row, keys) {
  check(
    row &&
      typeof row === 'object' &&
      !Array.isArray(row) &&
      Object.keys(row).length === keys.length &&
      keys.every((key) => Object.hasOwn(row, key)),
    'Unexpected fields.',
  )
}

function project(row) {
  fields(row, ['name', 'summary', 'links'])
  text(row.name, 'a project name', 60)
  text(row.summary, 'a summary', 300)
  check(row.links && typeof row.links === 'object' && !Array.isArray(row.links), 'Add a project link.')
  const links = Object.entries(row.links)
  check(links.length >= 1 && links.length <= 8, 'Use 1 to 8 project links.')
  const labels = new Set()
  for (const [label, url] of links) {
    text(label, 'a link label', 40)
    const key = label.trim().replace(/\s+/g, ' ').toLowerCase()
    check(!labels.has(key), 'Use distinct link labels.')
    labels.add(key)
    check(
      !Object.hasOwn(Object.prototype, label) && !/^\d+$/.test(label),
      'Choose a different link label.',
    )
    link(url)
  }
}

const months =
  'January February March April May June July August September October November December'.split(' ')
function listing(row, blog, images) {
  fields(row, [
    'category',
    'headline',
    'publication',
    'date',
    'slug',
    'url',
    ...(blog ? ['internal'] : ['img', 'hide']),
  ])
  text(row.headline, 'a headline', 300)
  text(row.publication, 'a publication', 120)
  text(row.slug, 'a slug', 96)
  check(
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.slug),
    'Use lowercase letters, numbers and hyphens for the slug.',
  )
  link(row.url)
  const date = typeof row.date === 'string' && row.date.match(/^(\d{1,2}) ([A-Z][a-z]+), ([1-9]\d{3})$/)
  const month = date && months.indexOf(date[2])
  check(
    date &&
      month >= 0 &&
      +date[1] > 0 &&
      +date[1] <= new Date(Date.UTC(+date[3], month + 1, 0)).getUTCDate(),
    'Choose a valid date.',
  )
  if (blog) {
    check(row.category === 'Blog' && row.internal === false, 'Unexpected blog entry type.')
  } else {
    check(
      row.category === 'Published' && ['', 'TRUE'].includes(row.hide),
      'Unexpected clip type or visibility.',
    )
    // Some historical, hidden clips refer to artwork no longer in the repo.
    check(
      row.img === '' ||
        (typeof row.img === 'string' &&
          clipImage.test(row.img) &&
          (row.hide === 'TRUE' || images.includes(row.img))),
      'Choose an available image or no image.',
    )
  }
}

export function validateCollection(name, rows, images = []) {
  check(collectionNames.includes(name), 'Unknown collection.')
  check(Array.isArray(rows) && rows.length >= 1 && rows.length <= 500, 'Keep 1 to 500 entries.')
  const seen = new Set()
  for (const [i, row] of rows.entries()) {
    try {
      if (name === 'libraries') project(row)
      else listing(row, name === 'blog', images)
      if (name !== 'published') {
        const key = name === 'blog' ? row.slug : row.name.trim().toLowerCase()
        check(!seen.has(key), name === 'blog' ? 'Duplicate slug.' : 'Duplicate project name.')
        seen.add(key)
      }
    } catch (error) {
      throw Error('Item ' + (i + 1) + ' — ' + error.message)
    }
  }
  if (name === 'blog')
    check(
      legacySlugs.every((slug) => seen.has(slug)),
      'Keep both archived posts and their original slugs.',
    )
  if (name === 'published')
    check(
      rows.some((row) => !row.hide),
      'Keep at least one clip visible.',
    )
  // The GitHub Contents API returns inline base64 only up to 1 MiB.
  check(
    new TextEncoder().encode(collectionJSON(name, rows)).length <= 1048576,
    'Collection exceeds 1 MiB.',
  )
  return rows
}

export function collectionJSON(name, rows) {
  return JSON.stringify(rows, null, name === 'published' ? 4 : 2) + '\n'
}
