import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient } from './client-harness.mjs'

const { __folderGalleryImages } = await loadClient()

test('folder gallery ignores SVG/ICO icons and caps photos at nine', () => {
  const entries = [
    { name: 'icon.svg', dir: false },
    { name: 'logo.ICO', dir: false },
    { name: 'photo.PNG', dir: false },
    { name: 'note.pdf', dir: false },
    { name: 'subfolder', dir: true },
    { name: 'cover.webp', dir: false },
    ...Array.from({ length: 10 }, (_, i) => ({ name: 'shot-' + i + '.jpg', dir: false })),
  ]
  const picked = __folderGalleryImages(entries)
  assert.deepEqual(picked.map(entry => entry.name), ['photo.PNG', 'cover.webp', ...Array.from({ length: 7 }, (_, i) => 'shot-' + i + '.jpg')])
  assert.equal(__folderGalleryImages(null).length, 0)
})
