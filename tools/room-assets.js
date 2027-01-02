// Shared by the build and SFTP update. Never copy the entire private directory.
export const roomAssets = {
  'private/setup.php': 'room/setup.php',
  'private/keypad.html': 'room/keypad.html',
  'private/inside.html': 'room/inside.html',
  'private/wide.webp': 'room/wide.webp',
  'private/square.webp': 'room/square.webp',
  'private/phone.webp': 'room/phone.webp',
  'public/door.webp': 'room/door.webp',
  'public/title.woff2':
    'node_modules/@fontsource-variable/cormorant-garamond/files/cormorant-garamond-latin-wght-normal.woff2',
  'public/room.css': 'room/room.css',
  'public/room.js': 'room/room.js',
}
