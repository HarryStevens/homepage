import { roomAssets } from './room-assets.js'
import { transfer } from './sftp.js'
// Stage outside the web root. Never sync or replace entire directories.
const files = [
  ...Object.keys(roomAssets),
  'public/quill.js',
  'public/quill.css',
  'public/posts.js',
  'public/study.webp',
  'public/editor.css',
  'public/editor.js',
  'private/editor.html',
  'public/index.php',
]
const batch = [
  'cd writing-room',
  ...files.map((file) => 'put ' + file + ' private/' + file.split('/')[1] + '.new'),
  ...files.map((file) => 'rename private/' + file.split('/')[1] + '.new ' + file),
]
if (process.argv[2] === 'activate') batch.push('-mkdir private/outbox', 'chmod 700 private/outbox')
transfer(batch.join('\n') + '\n', '.room')
