import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { maxImagePixels, maxUploadBytes } from '../room/collections.js'

// Treat the file names and bytes from the private outbox as untrusted.
// Check signatures before invoking a decoder, then publish only re-encoded
// pixels. In particular, never send the original file or its EXIF to GitHub.
function format(bytes) {
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpeg'
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png'
  if (['GIF87a', 'GIF89a'].includes(bytes.toString('latin1', 0, 6))) return 'gif'
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP')
    return 'webp'
}

export async function prepareImages(uploads, clips = []) {
  const prepared = new Map()
  let total = 0
  for (const [path, data] of Object.entries(uploads)) {
    const header = typeof data === 'string' && data.match(/^data:image\/(jpeg|png|gif|webp);base64,/)
    if (!header || !clips.some((clip) => clip.img === path)) throw Error('Invalid clip image.')
    const encoded = data.slice(header[0].length)
    if (encoded.length > Math.ceil(maxUploadBytes / 3) * 4) throw Error('Image too large.')
    const bytes = Buffer.from(encoded, 'base64')
    total += bytes.length
    if (total > maxUploadBytes || bytes.toString('base64') !== encoded || format(bytes) !== header[1])
      throw Error('Invalid image data.')
    const filename = 'img/clip-' + createHash('sha256').update(bytes).digest('hex') + '.webp'
    if (path !== filename) throw Error('Invalid image path.')

    // Bound both individual frames and the total decoded animation size.
    const image = sharp(bytes, { animated: true, failOn: 'warning', limitInputPixels: 100_000_000 })
    const info = await image.metadata()
    if (
      info.format !== header[1] ||
      info.width * (info.pageHeight ?? info.height) > maxImagePixels ||
      (info.pages ?? 1) > 500
    )
      throw Error('Unsupported clip image.')
    if ((info.pages ?? 1) === 1) image.autoOrient()
    const webp = await image
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer()
    prepared.set(filename, webp)
  }
  return prepared
}
