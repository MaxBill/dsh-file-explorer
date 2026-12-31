import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

test('manifest declares the verified DSH 0.3 and 0.4 version range', () => {
  assert.equal(pkg.engines.dsh, '^0.3.0-rc.4 || >=0.4.0-rc.2')
  assert.equal(pkg.engines.node, '>=20')
})

for (const [lang, marker, heading] of [
  ['zh', '不是另一个文件窗口，而是 DSH 原生的文件工作台。', '### 免责声明'],
  ['en', 'Not another file window, but the native file workspace inside DSH.', '### Disclaimer'],
]) {
  test(`${lang} locale detail uses a plain-Markdown plugin Overview document`, async () => {
    const locale = JSON.parse(await readFile(join(root, 'locale', lang + '.json'), 'utf8'))
    assert.equal(locale.meta.detail, 'docs/DETAIL.' + lang + '.md')
    assert.ok(pkg.files.includes('docs'), 'docs must be packaged')
    const detail = await readFile(join(root, locale.meta.detail), 'utf8')
    assert.ok(detail.includes(marker))
    assert.ok(detail.includes(heading))
    assert.doesNotMatch(detail, /<(?:div|table|p|h[1-6])\b/i, 'DSH plugin Overview omits raw HTML')
  })
}
