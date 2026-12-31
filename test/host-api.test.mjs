/**
 * Host API regression test for dsh-file-explorer.
 *
 * Runs the plugin's host half without DSH: it stubs cordis' ctx and the web
 * server's route registration, then drives every route with a fake HTTP
 * request/response pair.
 *
 * The default access mode is confined to the home directory plus registered
 * DSH workspaces; the enhanced mode also permits OS-accessible paths outside
 * it. The test works inside a scratch folder under $HOME, moves one file into
 * ~/.Trash, and creates one temporary folder outside $HOME. Everything it
 * creates is removed afterwards, including the trashed file.
 *
 * Run with: npm test
 */

import { mkdir, mkdtemp, readdir, readFile, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { dirname, join, parse } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { apply, inject, __setPlatform, __test } from '../lib/index.js'
import { readZipForTest } from './zip-helper.mjs'

const SCRATCH = join(homedir(), '.dsh-file-explorer-test')
process.env.DSH_HOME = join(SCRATCH, 'dsh-home')
const TRASH = join(homedir(), '.Trash')
let OUTSIDE = null

/** Routes the plugin registered on the authenticated connection service. */
const routes = new Map()
apply({
  effect: fn => fn(),
  connection: {
    fetch: {
      register: (registration) => {
        routes.set(registration.path, registration)
        return () => routes.delete(registration.path)
      },
    },
  },
})

if (routes.size === 0) {
  console.error('FAIL the plugin registered no routes')
  process.exit(1)
}

/**
 * Drive one route through the Fetch handler the plugin registered.
 * @param {'GET'|'POST'} method - HTTP method
 * @param {string} sub - route suffix, e.g. "/list"
 * @param {Record<string, string>} params - query parameters
 * @param {unknown} body - JSON body for POST
 * @returns {Promise<{ status: number, body: any }>} response
 */
async function call(method, sub, params = {}, body, headers = {}) {
  const registration = routes.get('/api/file-explorer' + sub)
  if (!registration) return { status: 0, body: 'route not registered: ' + sub }
  const search = new URLSearchParams(params).toString()
  const request = new Request('http://127.0.0.1:1/api/file-explorer' + sub + (search ? '?' + search : ''), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const response = await registration.fetch(request)
  const text = await response.text()
  let parsed = null
  try { parsed = JSON.parse(text) } catch { parsed = text }
  return { status: response.status, body: parsed }
}

const results = []
const check = (label, condition, detail) => {
  results.push({ label, ok: Boolean(condition), detail })
}

let exitCode = 0
try {
  await rm(SCRATCH, { recursive: true, force: true })
  await mkdir(join(SCRATCH, 'a'), { recursive: true })
  await mkdir(join(SCRATCH, 'b'), { recursive: true })
  await writeFile(join(SCRATCH, 'seed.txt'), 'seed')

  let r = await call('GET', '/list', { path: SCRATCH })
  check('lists a directory', r.status === 200 && r.body.entries.length === 3, r.body.entries?.map(e => e.name))
  r = await call('GET', '/read', { path: join(SCRATCH, 'seed.txt') })
  check('reads a text file', r.status === 200 && r.body.kind === 'text' && r.body.text === 'seed')
  r = await call('GET', '/meta')
  check('meta reports the manifest', r.status === 200 && r.body.name === '@maxbill/dsh-file-explorer' && /^\d+\.\d+\.\d+$/.test(r.body.version) && r.body.author && r.body.author.name === 'MaxBill', r.body)
  r = await call('GET', '/stat', { path: join(SCRATCH, 'seed.txt') })
  check('details for a file', r.status === 200 && r.body.dir === false && r.body.name === 'seed.txt' && typeof r.body.mode === 'string', r.body)
  r = await call('GET', '/stat', { path: join(SCRATCH, 'a') })
  check('details for a folder', r.status === 200 && r.body.dir === true && r.body.items === 0, r.body)

  r = await call('GET', '/raw', { path: join(SCRATCH, 'seed.txt') })
  check('raw streams the file bytes', r.status === 200 && String(r.body) === 'seed', String(r.body))
  r = await call('GET', '/raw', { path: join(SCRATCH, 'a') })
  check('raw refuses a folder', r.status === 400, r.body)
  r = await call('GET', '/sheet', { path: join(SCRATCH, 'seed.txt') })
  check('sheet refuses a file that is not a workbook', r.status === 415, r.body)
  r = await call('GET', '/document', { path: join(SCRATCH, 'seed.txt') })
  check('document refuses a file that is not a Word document', r.status === 415, r.body)

  await writeFile(join(SCRATCH, 'legacy.xls'), await readFile(new URL('./fixtures/legacy-sample.xls', import.meta.url)))
  await writeFile(join(SCRATCH, 'legacy.doc'), await readFile(new URL('./fixtures/legacy-sample.doc', import.meta.url)))
  r = await call('GET', '/sheet', { path: join(SCRATCH, 'legacy.xls') })
  check('reads a legacy .xls as sheets', r.status === 200 && r.body.sheets?.length === 2 && r.body.sheets[0].name === '测试表' && r.body.sheets[0].rows?.[1]?.[0] === '苹果' && r.body.sheets[0].rows?.[1]?.[1] === '3' && r.body.sheets[1].name === '第二页', r.body)
  r = await call('GET', '/document', { path: join(SCRATCH, 'legacy.doc') })
  check('reads a legacy .doc as document blocks', r.status === 200 && r.body.blocks?.map(block => block.text).join(' | ') === '测试 Word 旧格式 | 这是第二段。', r.body)

  // Authentication is the host's job: the routes live on the connection gate,
  // so the plugin never has to parse Origin/Sec-Fetch-Site itself.
  check('the plugin injects the authenticated connection service', inject.includes('connection') && !inject.includes('webServer'), inject)
  // Windows recycle bin: parse the $I sidecar written next to every $R entry.
{
  const target = 'C:\\Users\\maxbill\\Documents\\报告.docx'
  const nameBytes = Buffer.from(target + '\u0000', 'utf16le')
  const stamp = Date.UTC(2024, 0, 2, 3, 4, 5)
  const filetime = BigInt(stamp + 11644473600000) * 10000n
  const buf = Buffer.alloc(28 + nameBytes.length)
  buf.writeBigUInt64LE(2n, 0)                 // version 2
  buf.writeBigUInt64LE(BigInt(4096), 8)       // original size
  buf.writeBigUInt64LE(filetime, 16)          // deletion time
  buf.writeUInt32LE(nameBytes.length / 2, 24)  // path length in UTF-16 code units
  nameBytes.copy(buf, 28)
  const metaPath = join(SCRATCH, '$IABC123.docx')
  await writeFile(metaPath, buf)
  const info = await __test.readRecycleInfo(metaPath)
  {
  const target = join(SCRATCH, 'remove-me.txt')
  await writeFile(target, 'bye')
  const denied = await call('POST', '/remove', {}, {})
  check('permanent delete refuses a request without confirmation', denied.status === 400, denied.body && denied.body.message)
  const done = await call('POST', '/remove', { path: target }, { confirm: 'delete' })
  check('permanent delete removes the file', done.status === 200 && done.body.ok === true, done.body && done.body.message)
  const again = await call('POST', '/remove', { path: target }, { confirm: 'delete' })
  check('permanent delete reports a missing target', again.status === 404, again.body && again.body.message)
}

{
  // Virtual recycle bin: $R entries show their original name and location.
  const bin = join(SCRATCH, 'fake-bin')
  await mkdir(bin, { recursive: true })
  const original = 'C:\\Users\\maxbill\\Documents\\报告.docx'
  const nameBytes = Buffer.from(original + '\u0000', 'utf16le')
  const buf = Buffer.alloc(28 + nameBytes.length)
  buf.writeBigUInt64LE(2n, 0)
  buf.writeBigUInt64LE(BigInt(4096), 8)
  buf.writeBigUInt64LE(BigInt(Date.UTC(2024, 0, 2, 3, 4, 5) + 11644473600000) * 10000n, 16)
  buf.writeUInt32LE(nameBytes.length / 2, 24)
  nameBytes.copy(buf, 28)
  await writeFile(join(bin, '$IABC123.docx'), buf)
  await writeFile(join(bin, '$RABC123.docx'), 'content')
  await writeFile(join(bin, 'desktop.ini'), '[.ShellClassInfo]')
  const rows = await __test.listRecycleEntries([bin])
  check('virtual recycle bin shows the original file name', rows.length === 1 && rows[0].name === '报告.docx', rows.map(function (row) { return row.name }).join(','))
  check('virtual recycle bin keeps the original location', rows.length === 1 && rows[0].originalPath === original, rows[0] && rows[0].originalPath)
  check('virtual recycle bin skips desktop.ini', rows.every(function (row) { return row.name.toLowerCase() !== 'desktop.ini' }), rows.map(function (row) { return row.name }).join(','))
check('virtual recycle bin hides the $I sidecar', rows.every(function (row) { return !/^\$I/i.test(row.name) }))
  await rm(bin, { recursive: true, force: true })
}

check('recycle bin $I metadata keeps the original path', Boolean(info) && info.originalPath === target, info && info.originalPath)
  check('recycle bin $I metadata keeps the deletion time', Boolean(info) && info.deletedAt instanceof Date && info.deletedAt.toISOString() === new Date(stamp).toISOString(), info && info.deletedAt && info.deletedAt.toISOString())
  check('recycle bin folders are recognised on demand', __test.isWindowsRecycleDir('C:\\$Recycle.Bin\\S-1-5-21-1', 'win32') === true)
  await rm(metaPath, { force: true })
}

check('every route is registered with its methods', routes.size === 40 && routes.get('/api/file-explorer/list').methods.join() === 'GET' && routes.get('/api/file-explorer/trash').methods.join() === 'POST' && routes.get('/api/file-explorer/shortcuts').methods.join() === 'GET' && routes.get('/api/file-explorer/access').methods.join() === 'GET,POST', [...routes.keys()].length)

{
  const sample = 'ls /Users/maxbill/数据/工作数据'
  const bytes = []
  for (const byte of Buffer.from(sample, 'utf8')) {
    if (byte >= 0x80) bytes.push(0x83, byte ^ 0x20)
    else bytes.push(byte)
  }
  check('zsh metafied history decodes Chinese commands', __test.decodeZshHistoryBuffer(Buffer.from(bytes)) === sample, __test.decodeZshHistoryBuffer(Buffer.from(bytes)))
  check('plain UTF-8 zsh history is left intact', __test.decodeZshHistoryBuffer(Buffer.from('ls 文档', 'utf8')) === 'ls 文档')
}

  r = await call('POST', '/newfile', { path: join(SCRATCH, 'a'), name: 'one.txt' })
  check('creates a file', r.status === 200, r.body)
  r = await call('POST', '/newfile', { path: join(SCRATCH, 'a'), name: 'two.txt' })
  check('creates a second file', r.status === 200)
  r = await call('POST', '/mkdir', { path: SCRATCH, name: '新项目' })
  check('creates a folder with a non-ASCII name', r.status === 200, r.body)

  // One file per icon kind, so the listing classifier stays honest.
  const kinds = { 'doc.docx': 'word', 'sheet.xlsx': 'excel', 'slides.pptx': 'ppt', 'pack.zip': 'archive', 'song.mp3': 'audio', 'clip.mp4': 'video', 'file.pdf': 'pdf', 'shot.png': 'image', 'note.txt': 'text', 'app.dmg': 'archive', 'source.ts': 'text' }
  for (const name of Object.keys(kinds)) await writeFile(join(SCRATCH, name), 'x')
  r = await call('GET', '/list', { path: SCRATCH })
  const found = Object.fromEntries((r.body.entries || []).map(e => [e.name, e.kind]))
  const wrong = Object.entries(kinds).filter(([name, kind]) => found[name] !== kind)
  check('classifies the icon kinds', wrong.length === 0, { wrong, found })

  r = await call('POST', '/rename', { path: join(SCRATCH, 'a', 'two.txt'), name: 'one.txt' })
  check('refuses to overwrite on rename (409)', r.status === 409, r.body.message)
  r = await call('POST', '/rename', { path: join(SCRATCH, 'a', 'one.txt'), name: 'renamed.txt' })
  check('renames a file', r.status === 200 && r.body.path.endsWith('renamed.txt'), r.body)
  r = await call('POST', '/rename', { path: join(SCRATCH, 'a'), name: 'bad/name' })
  check('rejects a name containing a separator (400)', r.status === 400, r.body.message)

  r = await call('POST', '/duplicate', { path: join(SCRATCH, 'a', 'renamed.txt') })
  const copy = r.body?.path
  check('duplicates beside itself', r.status === 200 && String(copy).includes('副本'), r.body)
  r = await call('POST', '/duplicate', { path: join(SCRATCH, 'a', 'renamed.txt') })
  check('a second duplicate gets a unique name', r.status === 200 && r.body.path !== copy, r.body)

  r = await call('POST', '/transfer', {}, { sources: [join(SCRATCH, 'a', 'renamed.txt')], target: join(SCRATCH, 'b'), mode: 'copy' })
  check('copies into another folder', r.status === 200 && r.body.results[0].path === join(SCRATCH, 'b', 'renamed.txt'), r.body)
  check('transfer reports the source for undo', r.body.results[0].from === join(SCRATCH, 'a', 'renamed.txt'), r.body.results[0])
  r = await call('POST', '/transfer', {}, { sources: [join(SCRATCH, 'b', 'renamed.txt')], target: join(SCRATCH, 'a'), mode: 'move' })
  check('a move that clashes auto-renames', r.status === 200 && r.body.results[0].path !== join(SCRATCH, 'a', 'renamed.txt'), r.body)
  r = await call('POST', '/transfer', {}, { sources: [join(SCRATCH, 'a')], target: join(SCRATCH, 'a'), mode: 'move' })
  check('refuses to move a folder into itself (400)', r.status === 400, r.body.message)
  r = await call('POST', '/transfer', {}, { sources: [], target: SCRATCH, mode: 'copy' })
  check('refuses an empty transfer (400)', r.status === 400)

  r = await call('POST', '/trash', { path: join(SCRATCH, 'a', 'renamed 副本.txt') })
  check('moves an item into the Trash', r.status === 200 && String(r.body.path).includes('.Trash'), r.body)
  check('trash reports the source for undo', r.body.from === join(SCRATCH, 'a', 'renamed 副本.txt'), r.body.from)

  r = await call('POST', '/mkdir', { path: '/etc', name: 'nope' })
  check('refuses writes outside the root (403)', r.status === 403, r.body.message)
  r = await call('POST', '/rename', { path: homedir(), name: 'x' })
  check('refuses to rename the root (403)', r.status === 403)

  // ---- access mode: host-persisted default $HOME + DSH workspaces, enhanced OS paths ----
  OUTSIDE = await mkdtemp(join(tmpdir(), 'dsh-file-explorer-outside-'))
  await writeFile(join(OUTSIDE, 'outside.txt'), 'outside')
  await mkdir(join(OUTSIDE, 'extra'), { recursive: true })
  const outsideHome = !__test.isWithinRoot(homedir(), OUTSIDE)
  check('path helper does not confuse a prefix sibling with a child', !__test.isWithinRoot(homedir(), homedir() + '2'))

  r = await call('GET', '/access')
  check('access mode defaults to default on the host', r.status === 200 && r.body.mode === 'default', r.body)
  check('legacy plugin cookies no longer set the host access mode', __test.accessModeFromRequest(new Request('http://x', { headers: { cookie: 'a=1; dsh-file-explorer-access=enhanced; b=2' } })) === 'default')
  r = await call('GET', '/list', { path: OUTSIDE })
  check('default access follows the $HOME boundary before enhanced is enabled', outsideHome ? r.status === 403 : r.status === 200, r.body)
  if (outsideHome) {
    check('outside-root 403 is tagged for the access guide', r.status === 403 && r.body.code === 'outside-access-scope', r.body)
    for (const route of ['/read', '/document', '/sheet', '/stat', '/raw']) {
      const preview = await call('GET', route, { path: join(OUTSIDE, 'outside.txt') })
      check('preview route ' + route + ' keeps the outside-access-scope code', preview.status === 403 && preview.body && preview.body.code === 'outside-access-scope', preview.body)
    }
  }
  r = await call('GET', '/list', { path: homedir() })
  check('default breadcrumb root and parent stop at $HOME', r.status === 200 && r.body.root === homedir() && r.body.parent === null, r.body.parent)

  r = await call('POST', '/access', {}, { mode: 'enhanced' })
  check('POST /access stores enhanced access mode on the host', r.status === 200 && r.body.mode === 'enhanced', r.body)
  r = await call('GET', '/access')
  check('GET /access reads back the persisted enhanced mode', r.status === 200 && r.body.mode === 'enhanced', r.body)
  check('the stored host access mode applies without any plugin cookie', __test.accessModeFromRequest() === 'enhanced')
  r = await call('GET', '/list', { path: OUTSIDE })
  check('enhanced access lists a directory outside $HOME', r.status === 200 && r.body.entries.some(e => e.name === 'outside.txt'), r.body)
  check('enhanced breadcrumb root is the volume root', r.body.root === parse(OUTSIDE).root, r.body.root)
  r = await call('POST', '/newfile', { path: OUTSIDE, name: 'enhanced.txt' })
  check('enhanced access writes outside $HOME', r.status === 200, r.body)
  {
    const upload = await routes.get('/api/file-explorer/upload').fetch(new Request(
      'http://127.0.0.1:1/api/file-explorer/upload?path=' + encodeURIComponent(OUTSIDE) + '&name=enhanced-upload.txt',
      { method: 'POST', body: 'enhanced upload' },
    ))
    const body = await upload.json()
    check('enhanced access also covers the streaming upload branch', upload.status === 200 && body.name === 'enhanced-upload.txt', body)
  }
  let accessFile = null
  try { accessFile = JSON.parse(await readFile(join(process.env.DSH_HOME, 'dsh-file-explorer-access.json'), 'utf8')) } catch { accessFile = null }
  check('the host access mode is persisted to DSH_HOME', accessFile && accessFile.mode === 'enhanced', accessFile)

  r = await call('POST', '/access', {}, { mode: 'default' })
  check('POST /access can switch back to the default access mode', r.status === 200 && r.body.mode === 'default', r.body)
  if (outsideHome) {
    const outsideReal = await realpath(OUTSIDE)
    __test.setWorkspaceRegistryForTest({ list: () => [{ path: outsideReal }] })
    r = await call('GET', '/list', { path: OUTSIDE })
    check('default access includes a registered DSH workspace outside $HOME', r.status === 200, r.body)
    check('default breadcrumb stops at the registered workspace root', r.body.root === outsideReal, r.body.root)
    check('legacy 0.3 workspace paths are still accepted', __test.registeredWorkspaceRoots().includes(outsideReal), __test.registeredWorkspaceRoots())
    const outsideExtra = join(OUTSIDE, 'extra')
    const outsideExtraReal = await realpath(outsideExtra)
    __test.setWorkspaceRegistryForTest({
      list: () => [{ defaultEnvironmentId: 'env-outside' }],
      environments: { require: (id) => id === 'env-outside' ? { resources: [{ kind: 'dir', path: outsideReal }, { kind: 'dir', path: outsideExtraReal }] } : null },
    })
    const envRoots = __test.registeredWorkspaceRoots()
    check('DSH 0.4 workspace environments contribute all directory resources', envRoots.includes(outsideReal) && envRoots.includes(outsideExtraReal), envRoots)
    r = await call('GET', '/list', { path: OUTSIDE })
    check('DSH 0.4 environment roots open outside-HOME workspaces by default', r.status === 200, r.body)
    __test.setWorkspaceRegistryForTest(null)
    r = await call('GET', '/list', { path: OUTSIDE })
    check('removing the DSH workspace closes access again', r.status === 403, r.body)
  } else {
    __test.setWorkspaceRegistryForTest(null)
  }
  if (process.platform !== 'win32') {
    const link = join(SCRATCH, 'outside-link')
    await symlink(OUTSIDE, link, 'dir')
    r = await call('GET', '/list', { path: link })
    check('a symlink inside $HOME cannot escape the default boundary', r.status === 403, r.body)
    await rm(link, { force: true })
    const fileLink = join(SCRATCH, 'outside-file.txt')
    await symlink(join(OUTSIDE, 'outside.txt'), fileLink, 'file')
    r = await call('GET', '/read', { path: fileLink })
    check('previewing a symlinked file outside $HOME returns the access-guide code', r.status === 403 && r.body.code === 'outside-access-scope', r.body)
    await rm(fileLink, { force: true })
  }
  r = await call('POST', '/access', {}, { mode: 'enhanced' })
  check('host can re-enable enhanced access before the root-protection check', r.status === 200 && r.body.mode === 'enhanced', r.body)
  r = await call('POST', '/rename', { path: parse(homedir()).root, name: 'x' })
  check('enhanced access still refuses to rename a filesystem root', r.status === 403, r.body)
  r = await call('POST', '/access', {}, { mode: 'default' })
  check('host access mode returns to default after the boundary checks', r.status === 200 && r.body.mode === 'default', r.body)

  // ---- upload / download / archive / extract / git / write ----------------
  const uploadRoute = routes.get('/api/file-explorer/upload')
  const uploadResponse = await uploadRoute.fetch(new Request(
    'http://127.0.0.1:1/api/file-explorer/upload?path=' + encodeURIComponent(SCRATCH) + '&name=uploaded.txt',
    { method: 'POST', body: 'hello from the browser' },
  ))
  const uploaded = await uploadResponse.json()
  check('upload writes the streamed body', uploadResponse.status === 200 && uploaded.size === 22 && uploaded.name === 'uploaded.txt', uploaded)
  const bytes = await readFile(uploaded.path, 'utf8')
  check('uploaded bytes match the request body', bytes === 'hello from the browser', bytes)

  const clashResponse = await uploadRoute.fetch(new Request(
    'http://127.0.0.1:1/api/file-explorer/upload?path=' + encodeURIComponent(SCRATCH) + '&name=uploaded.txt',
    { method: 'POST', body: 'second' },
  ))
  const clash = await clashResponse.json()
  check('upload never overwrites, it renames', clashResponse.status === 200 && clash.path !== uploaded.path && /uploaded 2\.txt$/.test(clash.path), clash)

  r = await call('GET', '/download', { path: uploaded.path })
  check('download serves the file as an attachment', r.body.includes('browser') || r.status === 200, r.status)

  r = await call('POST', '/write', { path: uploaded.path }, { text: 'edited in the panel\n' })
  check('write saves the editor contents', r.status === 200 && r.body.size === 20, r.body)
  check('write really replaced the bytes', (await readFile(uploaded.path, 'utf8')) === 'edited in the panel\n')

  await mkdir(join(SCRATCH, 'zipped'), { recursive: true })
  await writeFile(join(SCRATCH, 'zipped', 'one.txt'), 'first file\n')
  await writeFile(join(SCRATCH, 'zipped', 'two.txt'), 'second file\n')
  await mkdir(join(SCRATCH, 'zipped', 'empty-folder'), { recursive: true })
  r = await call('POST', '/archive', {}, { sources: [join(SCRATCH, 'zipped')] })
  check('archive zips a folder beside itself', r.status === 200 && /\.zip$/.test(r.body.path), r.body)
  const archivePath = r.body?.path
  const archiveEntries = readZipForTest(await readFile(archivePath))
  check('archive holds every file', archiveEntries.has('zipped/one.txt') && archiveEntries.has('zipped/two.txt'), [...archiveEntries.keys()])
  check('archive round-trips the bytes', String(archiveEntries.get('zipped/one.txt')) === 'first file\n', String(archiveEntries.get('zipped/one.txt')))
  check('archive stores the empty directory', archiveEntries.has('zipped/empty-folder/'), [...archiveEntries.keys()])

  r = await call('POST', '/extract', {}, { path: archivePath })
  check('extract unpacks beside the archive', r.status === 200 && r.body.files === 2 && r.body.skipped === 0, r.body)
  check('extract restores the file contents', (await readFile(join(r.body.path, 'zipped', 'one.txt'), 'utf8')) === 'first file\n')
  check('extract recreates the empty directory', r.status === 200 && (await stat(join(r.body.path, 'zipped', 'empty-folder'))).isDirectory(), r.body)

  const extractTarget = join(SCRATCH, 'extract-target')
  await mkdir(extractTarget, { recursive: true })
  r = await call('POST', '/extract', {}, { path: archivePath, target: extractTarget })
  check('extract into a target creates its folder inside that target', r.status === 200 && dirname(r.body.path) === await realpath(extractTarget), r.body)
  check('extract into a target restores the file there', r.status === 200 && (await readFile(join(r.body.path, 'zipped', 'one.txt'), 'utf8')) === 'first file\n', r.body)

  const appendedZip = join(SCRATCH, 'appended-new.zip')
  await writeFile(join(SCRATCH, 'append-new.txt'), 'new into archive\n')
  r = await call('POST', '/archive-add', {}, { sources: [join(SCRATCH, 'append-new.txt')], target: appendedZip })
  check('archive-add creates a missing target archive', r.status === 200 && r.body.path === await realpath(appendedZip), r.body)
  let appendedEntries = readZipForTest(await readFile(appendedZip))
  check('archive-add created archive contains the new file', String(appendedEntries.get('append-new.txt')) === 'new into archive\n', [...appendedEntries.keys()])
  await writeFile(join(SCRATCH, 'append-second.txt'), 'second addition\n')
  r = await call('POST', '/archive-add', {}, { sources: [join(SCRATCH, 'append-second.txt')], target: appendedZip })
  appendedEntries = readZipForTest(await readFile(appendedZip))
  check('archive-add to an existing archive adds the new file', r.status === 200 && appendedEntries.has('append-new.txt') && String(appendedEntries.get('append-second.txt')) === 'second addition\n', r.body)

  const manyDir = join(SCRATCH, 'many-files')
  await mkdir(manyDir, { recursive: true })
  for (let i = 0; i < 5000; i += 1) await writeFile(join(manyDir, 'f' + i + '.txt'), '')
  r = await call('POST', '/archive', {}, { sources: [manyDir] })
  check('archive refuses an over-limit entry count', r.status === 413 && /limit/i.test(r.body.message), r.body)
  await rm(join(manyDir, 'f4999.txt'), { force: true })
  r = await call('POST', '/archive', {}, { sources: [manyDir] })
  check('archive accepts exactly the 5000-entry limit', r.status === 200 && r.body.entries === 5000 && r.body.truncated === false, r.body)

  const unsupportedZip = Buffer.from(await readFile(archivePath))
  const centralStart = unsupportedZip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]))
  if (centralStart >= 0) unsupportedZip.writeUInt16LE(12, centralStart + 10)
  await writeFile(join(SCRATCH, 'unsupported-compression.zip'), unsupportedZip)
  r = await call('POST', '/extract', {}, { path: join(SCRATCH, 'unsupported-compression.zip') })
  check('extract rejects unsupported zip compression', r.status === 415 && /compression/i.test(r.body.message), r.body)

  // ---- /env: is the browser on the host machine? ----
  const localEnv = await call('GET', '/env', {}, undefined, { host: '127.0.0.1:3080' })
  check('/env treats loopback as local', localEnv.status === 200 && localEnv.body.local === true, localEnv.body)
  const lanEnv = await call('GET', '/env', {}, undefined, { host: '192.168.1.24:3080' })
  check('/env treats a LAN host as remote', lanEnv.status === 200 && lanEnv.body.local === false, lanEnv.body)
  const tunnelEnv = await call('GET', '/env', {}, undefined, { host: 'box.trycloudflare.com' })
  check('/env treats a tunnel host as remote', tunnelEnv.status === 200 && tunnelEnv.body.local === false && tunnelEnv.body.hostname === 'box.trycloudflare.com', tunnelEnv.body)
  check('/env reports the host platform', typeof lanEnv.body.platform === 'string' && lanEnv.body.platform.length > 0, lanEnv.body.platform)

  // ---- per-platform plans (the shells are asserted without running them) ----
  const darwinReveal = __test.revealPlan(join(SCRATCH, 'a.txt'), 'darwin')
  check('reveal on macOS uses open -R', darwinReveal.command === 'open' && darwinReveal.args[0] === '-R', darwinReveal)
  const winReveal = __test.revealPlan('C:\\work\\a.txt', 'win32')
  check('reveal on Windows selects in Explorer', winReveal.command === 'explorer' && winReveal.args[0] === '/select,C:\\work\\a.txt', winReveal)
  const linuxReveal = __test.revealPlan('/home/me/a.txt', 'linux')
  check('reveal on Linux goes through FileManager1', linuxReveal.command === 'dbus-send' && linuxReveal.args.some((arg) => arg.indexOf('ShowItems') !== -1) && linuxReveal.args.some((arg) => arg === 'array:string:file:///home/me/a.txt'), linuxReveal)

  const home = homedir()
  const darwinTrash = __test.trashPlan(join(SCRATCH, 'a.txt'), 'darwin', false, home)
  check('macOS trash is ~/.Trash', darwinTrash.kind === 'move' && darwinTrash.dir === join(home, '.Trash'), darwinTrash)
  const linuxTrash = __test.trashPlan('/home/me/a.txt', 'linux', false, '/home/me')
  check('Linux trash follows freedesktop', linuxTrash.kind === 'freedesktop' && linuxTrash.filesDir === join('/home/me', '.local', 'share', 'Trash', 'files') && linuxTrash.infoDir === join('/home/me', '.local', 'share', 'Trash', 'info'), linuxTrash)
  const winTrashFile = __test.trashPlan('C:\\work\\a.txt', 'win32', false, home)
  const winTrashDir = __test.trashPlan('C:\\work\\d', 'win32', true, home)
  check('Windows trash sends files to the Recycle Bin', winTrashFile.kind === 'recycle-bin' && winTrashFile.args.join(' ').indexOf('DeleteFile') !== -1 && winTrashFile.args.join(' ').indexOf('SendToRecycleBin') !== -1, winTrashFile.command)
  check('Windows trash sends folders to the Recycle Bin', winTrashDir.args.join(' ').indexOf('DeleteDirectory') !== -1, winTrashDir.args.length)

  await writeFile(join(SCRATCH, 'desktop.ini'), '[.ShellClassInfo]')
  r = await call('GET', '/list', { path: SCRATCH })
  check('non-Windows can still list a regular desktop.ini file', r.status === 200 && r.body.entries.some(e => e.name === 'desktop.ini'), r.body.entries?.map(e => e.name))
  __setPlatform('win32')
  r = await call('GET', '/list', { path: SCRATCH })
  check('win32 hides desktop.ini from the file listing even when hidden files are shown', r.status === 200 && r.body.entries.every(e => e.name.toLowerCase() !== 'desktop.ini'), r.body.entries?.map(e => e.name))
  r = await call('GET', '/search', { path: SCRATCH, query: 'desktop', hidden: '1' })
  check('win32 hides desktop.ini from filename search too', r.status === 200 && r.body.hits.every(e => e.name.toLowerCase() !== 'desktop.ini'), r.body.hits?.map(e => e.name))
  r = await call('POST', '/mkdir', { path: SCRATCH, name: 'bad:name' })
  check('win32 refuses names with reserved characters (400)', r.status === 400, r.body)
  __setPlatform(null)
  await rm(join(SCRATCH, 'desktop.ini'), { force: true })

  const legacyBlocks = __test.legacyDocumentBlocks('栏目\t状态\n测试栏目\t启用\n\n后续段落')
  check('groups legacy .doc tab tables into a table block', legacyBlocks.length === 2 && legacyBlocks[0].type === 'table' && legacyBlocks[0].rows?.[1]?.[0] === '测试栏目' && legacyBlocks[1].text === '后续段落', legacyBlocks)
  r = await call('GET', '/git', { path: SCRATCH })
  check('git route answers for a plain folder', r.status === 200 && r.body.repo === null, r.body)

  r = await call('GET', '/nope', {})
  check('unknown suffixes are never registered', r.status === 0 && routes.has('/api/file-explorer/list'), r.body.message)

  const malformed = routes.get('/api/file-explorer/transfer')
  const malformedResponse = await malformed.fetch(new Request('http://127.0.0.1:1/api/file-explorer/transfer', {
    method: 'POST',
    body: 'not json',
  }))
  r = { status: malformedResponse.status, body: JSON.parse(await malformedResponse.text()) }
  check('malformed JSON answers 400', r.status === 400, r.body.message)
} catch (error) {
  check('test run completed without throwing', false, String(error?.stack ?? error))
} finally {
  for (const { label, ok, detail } of results) {
    console.log((ok ? 'ok   ' : 'FAIL ') + label + (detail === undefined || ok ? '' : '  ' + JSON.stringify(detail)))
  }
  exitCode = results.some(item => !item.ok) ? 1 : 0
  console.log('\n' + (results.length - results.filter(item => item.ok).length) + ' failed / ' + results.length + ' checks')

  await rm(SCRATCH, { recursive: true, force: true })
  if (OUTSIDE) await rm(OUTSIDE, { recursive: true, force: true })
  for (const name of await readdir(TRASH).catch(() => [])) {
    if (/renamed|dsh-file-explorer-test/.test(name)) await rm(join(TRASH, name), { recursive: true, force: true })
  }
}
process.exit(exitCode)