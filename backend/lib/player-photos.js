import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const playerPhotoDirectory = fileURLToPath(new URL('../uploads/players/', import.meta.url))

const imageFormats = {
  'image/jpeg': {
    extension: '.jpg',
    matches: (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  'image/png': {
    extension: '.png',
    matches: (buffer) => buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  },
  'image/webp': {
    extension: '.webp',
    matches: (buffer) => buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP',
  },
}

export async function savePlayerPhoto(buffer, contentType) {
  const format = imageFormats[contentType]
  if (!format || !format.matches(buffer)) return null

  await mkdir(playerPhotoDirectory, { recursive: true })
  const filename = `${randomUUID()}${format.extension}`
  await writeFile(path.join(playerPhotoDirectory, filename), buffer, { flag: 'wx' })
  return `/uploads/players/${filename}`
}

export async function removePlayerPhoto(photoUrl) {
  if (!photoUrl?.startsWith('/uploads/players/')) return
  const filename = photoUrl.slice('/uploads/players/'.length)
  if (!filename || path.basename(filename) !== filename) return
  await rm(path.join(playerPhotoDirectory, filename), { force: true })
}
