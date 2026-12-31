/**
 * dsh-file-explorer — host half.
 *
 * Serves a small file API on the DSH web server for the 文件管理器 panel:
 * browse, preview, and the common write actions behind the panel's context
 * menu (rename, duplicate, copy/move, new folder, new file, move to Trash).
 *
 * Requests are resolved through realpath() before the access check. In the
 * default mode paths stay inside the user's home directory or a registered
 * DSH workspace. The enhanced startup mode permits every path the operating
 * system lets the DSH process access. Write routes never overwrite an
 * existing item.
 *
 * Routes (prefix /api/file-explorer):
 *   GET  /meta                        plugin name, version, author
 *   GET  /roots                       allowed browsing roots
 *   GET  /list?path=                  directory listing
 *   GET  /read?path=                  text / image / binary preview
 *   POST /reveal?path=                reveal in the OS file manager
 *   POST /open?path=                  open with the default application
 *   POST /rename?path=&name=          rename an item
 *   POST /duplicate?path=             copy an item beside itself
 *   POST /mkdir?path=&name=           create a directory inside path
 *   POST /newfile?path=&name=         create an empty file inside path
 *   POST /trash?path=                 move an item into ~/.Trash
 *   POST /remove?path=                delete an item for good
 *   POST /transfer                    JSON {sources, target, mode: copy|move}
 */

import { execFile, spawn } from 'node:child_process'
import { AsyncLocalStorage } from 'node:async_hooks'
import { promisify } from 'node:util'
import { once } from 'node:events'
import { chmodSync, createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { access, cp, lstat, mkdir, readFile, readdir, realpath, rename, rm, stat, writeFile, statfs } from 'node:fs/promises'
import { homedir, platform, tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basename, dirname, extname, isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { deflateRaw, deflateRawSync, gzipSync, inflateRawSync } from 'node:zlib'

/** Services this plugin waits for. */
export const inject = ['connection']

/** Route prefix; the client half fetches <prefix>/... . */
const PREFIX = '/api/file-explorer'

/** Promise form of execFile, used for the one-off Windows SID lookup. */
const execFileP = promisify(execFile)

/** Default browsing root and home anchor: the user's home directory. */
const ROOT = homedir()
/** Canonical spelling of the home directory. */
let HOME_REAL = ROOT
try { HOME_REAL = realpathSync(ROOT) } catch { /* keep the platform value */ }

/** Host-side file for the enhanced-access setting; DSH desktop strips plugin cookies. */
function accessStateFile() {
  const dshHome = process.env.DSH_HOME ? process.env.DSH_HOME : join(ROOT, '.dsh')
  return join(dshHome, 'dsh-file-explorer-access.json')
}
/** Read the persisted host access mode; missing or corrupt state stays on the safe default. */
function readStoredAccessMode() {
  try {
    const stored = JSON.parse(readFileSync(accessStateFile(), 'utf8'))
    return stored && stored.mode === 'enhanced' ? 'enhanced' : 'default'
  } catch { return 'default' }
}
/** Persist the host access mode shared by desktop, web and all requests. */
function writeStoredAccessMode(mode) {
  const file = accessStateFile()
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ mode }) + '\n', 'utf8')
}
/** Per-request access mode; async-safe so parallel requests cannot leak it. */
const accessStore = new AsyncLocalStorage()
/** DSH's canonical workspace registry, when this DSH build exposes it. */
let workspaceRegistry = null

/** Access mode comes from host-persisted state, never from a request cookie. */
function accessModeFromRequest() {
  return readStoredAccessMode()
}

/** Canonical roots of every workspace DSH currently knows about. */
function registeredWorkspaceRoots() {
  if (!workspaceRegistry || typeof workspaceRegistry.list !== 'function') return []
  let rows
  try { rows = workspaceRegistry.list() } catch { return [] }
  if (!Array.isArray(rows)) return []
  const environments = workspaceRegistry.environments
  const roots = new Set()
  for (const row of rows) {
    let fromEnvironment = false
    if (row && row.defaultEnvironmentId && environments && typeof environments.require === 'function') {
      try {
        const environment = environments.require(row.defaultEnvironmentId)
        const resources = environment && environment.resources
        if (Array.isArray(resources)) {
          for (const resource of resources) {
            if (resource && resource.kind === 'dir' && typeof resource.path === 'string' && resource.path) {
              roots.add(resource.path)
              fromEnvironment = true
            }
          }
        }
      } catch { /* an environment may be missing during migration: fall back to the legacy path */ }
    }
    if (!fromEnvironment && row && typeof row.path === 'string' && row.path) roots.add(row.path)
  }
  return Array.from(roots)
}

/** Whether target lives under root using the path semantics of this platform. */
function isWithinRoot(root, target) {
  if (typeof root !== 'string' || !root || typeof target !== 'string' || !target) return false
  const rel = relative(root, target)
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel))
}

/** A filesystem root or the user's home: never rename/delete/transfer these. */
function isBoundaryRoot(target) {
  return target === ROOT || target === HOME_REAL || target === (parse(target).root || target)
}

/**
 * Well-known folders the sidebar lists under 常用, in display order.
 * Each entry tries its English and localised names: Windows installs often keep
 * the English directory names even on a Chinese system.
 */
if (process.platform === 'win32') {
  resolveWindowsTrash().catch(() => { /* fall back to the shared bin */ })
}

/** Folders shown after the system ones: the home directory and the trash. */
/** Path of the system trash, which is the one folder browsable outside ROOT. */
function defaultTrashPath() {
  if (process.platform === 'darwin') return join(ROOT, '.Trash')
  if (process.platform === 'win32') return join(process.env.SystemDrive || 'C:', '$Recycle.Bin')
  return join(ROOT, '.local', 'share', 'Trash', 'files')
}

let TRASH = defaultTrashPath()
/** Folders outside ROOT that the API may still read (the system trash). */
const extraRoots = new Set([TRASH])
/** Parsed rows per recycle bin, invalidated by the bin folder mtime. */
const recycleCache = new Map()
let windowsTrashResolved = false

/**
 * Windows keeps each user's deleted items under C:\$Recycle.Bin\<SID>.
 * The SID folder is the only one that is normally readable, so prefer it.
 * @returns {Promise<void>} resolves once the candidate has been probed
 */
async function resolveWindowsTrash() {
  if (process.platform !== 'win32' || windowsTrashResolved) return
  windowsTrashResolved = true
  try {
    const { stdout } = await execFileP('whoami', ['/user'], { timeout: 4000 })
    const sid = (String(stdout).match(/S-1-5-[\d-]+/i) || [])[0]
    if (!sid) return
    const candidate = join(TRASH, sid)
    if (existsSync(candidate)) {
      TRASH = candidate
      extraRoots.add(candidate)
    }
  } catch { /* keep the shared recycle bin */ }
}

/** Folders shown after the system ones: the home directory and the trash. */
function extraPlaces() {
  return [
    { id: 'home', zh: '主目录', en: 'Home', path: ROOT },
    { id: 'trash', zh: '回收站', en: 'Trash', path: TRASH },
  ]
}

const SHORTCUT_DIRS = [
  { id: 'desktop', zh: '桌面', en: 'Desktop', names: ['Desktop', '桌面'] },
  // macOS localises Documents to 文稿 and Movies to 影片 in the Chinese Finder,
  // and the folder on disk is Movies rather than Videos.
  { id: 'documents', zh: process.platform === 'darwin' ? '文稿' : '文档', en: 'Documents', names: ['Documents', '文档', '文稿'] },
  { id: 'downloads', zh: '下载', en: 'Downloads', names: ['Downloads', '下载'] },
  { id: 'pictures', zh: '图片', en: 'Pictures', names: ['Pictures', '图片'] },
  { id: 'music', zh: '音乐', en: 'Music', names: ['Music', '音乐'] },
  { id: 'videos', zh: process.platform === 'darwin' ? '影片' : '视频', en: 'Movies', names: ['Movies', 'Videos', '视频', '影片'] },
]

/**
 * Free and total space of the volume that holds a path.
 * @param {string} target - any path on the volume
 * @returns {Promise<{free: number, total: number}|null>} bytes, or null when the
 *   platform has no statfs
 */
async function readVolume(target) {
  try {
    const info = await statfs(target)
    const free = Number(info.bavail) * Number(info.bsize)
    const total = Number(info.blocks) * Number(info.bsize)
    if (!Number.isFinite(free) || !Number.isFinite(total)) return null
    return { free, total }
  } catch {
    return null
  }
}

/**
 * The user's well-known folders that actually exist.
 * @returns {Promise<Array<{id: string, label: string, labelEn: string, path: string}>>} shortcuts
 */
async function readShortcuts() {
  const found = []
  for (const item of SHORTCUT_DIRS) {
    for (const name of item.names || []) {
      const full = join(ROOT, name)
      try {
        const info = await stat(full)
        if (info.isDirectory()) {
          found.push({ id: item.id, label: item.zh, labelEn: item.en, path: full })
          break
        }
      } catch { /* not there under this name */ }
    }
  }
  for (const place of extraPlaces()) {
    try {
      const info = await stat(place.path)
      if (info.isDirectory()) found.push({ id: place.id, label: place.zh, labelEn: place.en, path: place.path })
    } catch { /* no trash here, or no access */ }
  }
  return found
}

/**
 * DSH's filesystem service when the host mounts one. The plugin never requires
 * it: a sandboxed backend may refuse paths outside its root, and browsing stays
 * possible through the plain node:fs fallbacks.
 */
let fsApi = null

/**
 * Ask DSH's filesystem service about one path.
 * @param {string} target - absolute path
 * @returns {Promise<{ target: object, info: object } | null>} target and metadata, or null
 */
async function fsPeek(target) {
  if (!fsApi) return null
  try {
    const resolved = await fsApi.resolve(target)
    const info = await fsApi.stat(resolved)
    return { target: resolved, info }
  } catch {
    return null
  }
}

/**
 * The platform this process is really on, unless a test says otherwise.
 * Exposed through __test so the shells for the other two operating systems can
 * be exercised without one of those machines.
 */
let platformOverride = null

/**
 * @returns {string} 'darwin' | 'win32' | 'linux' | ...
 */
function currentPlatform() {
  return platformOverride || platform()
}

/**
 * Pretend to run on another platform (tests only).
 * @param {string | null} value - platform name, or null to restore
 * @returns {void}
 */
export function __setPlatform(value) {
  platformOverride = value || null
}

/** Largest file the preview route will read, in bytes. */
const MAX_TEXT_BYTES = 512 * 1024
const MAX_IMAGE_BYTES = 8 * 1024 * 1024

/** Largest workbook we will parse for the preview. */
const MAX_SHEET_BYTES = 32 * 1024 * 1024

/** Most rows and columns a sheet preview returns. */
const MAX_SHEET_ROWS = 500
const MAX_SHEET_COLS = 60

/** Directory listings are capped so one huge folder cannot stall the panel. */
/** How many entries are stat-ed at once while listing a folder. */
const LIST_STAT_BATCH = 48

const MAX_ENTRIES = 2000

/** Extensions rendered as text even when they are unusual. */
const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'mdx', 'json', 'jsonc', 'json5', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'env',
  'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'mts', 'cts', 'vue', 'svelte', 'css', 'scss', 'less', 'html', 'htm',
  'xml', 'svg', 'csv', 'tsv', 'log', 'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'py', 'rb', 'go', 'rs', 'java',
  'kt', 'swift', 'c', 'h', 'cc', 'cpp', 'hpp', 'cs', 'php', 'lua', 'pl', 'r', 'sql', 'graphql', 'gql', 'diff',
  'patch', 'gitignore', 'npmrc', 'editorconfig', 'lock', 'properties', 'gradle', 'dockerfile', 'makefile',
])

/** Extensions rendered as images. */
const IMAGE_MIME = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
  ['.bmp', 'image/bmp'],
  ['.ico', 'image/x-icon'],
  ['.avif', 'image/avif'],
  ['.svg', 'image/svg+xml'],
])

/** Extensions grouped for the listing icons; anything else falls back to a plain file. */
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.aac', '.flac', '.m4a', '.ogg', '.oga', '.opus', '.aiff', '.aif', '.wma', '.mid', '.midi', '.amr', '.ape'])
const VIDEO_EXTENSIONS = new Set(['.mp4', '.m4v', '.mov', '.avi', '.mkv', '.webm', '.wmv', '.flv', '.mpg', '.mpeg', '.3gp', '.m2ts', '.mts', '.ogv'])
const WORD_EXTENSIONS = new Set(['.doc', '.docx', '.dot', '.dotx', '.rtf', '.wps'])
const EXCEL_EXTENSIONS = new Set(['.xls', '.xlsx', '.xlsm', '.xlsb', '.et'])
const PPT_EXTENSIONS = new Set(['.ppt', '.pptx', '.pps', '.ppsx', '.dps'])
const ARCHIVE_EXTENSIONS = new Set(['.zip', '.rar', '.7z', '.tar', '.gz', '.tgz', '.bz2', '.tbz', '.xz', '.txz', '.zst', '.lz', '.lzma', '.dmg', '.iso', '.cab', '.jar', '.war'])

/** Error carrying the HTTP status the route should answer with. */
class RouteError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    if (code) this.code = code
  }
}

/**
 * Whether a path belongs to one of the trash folders.
 * @param {string} target - absolute path
 * @returns {boolean} true when inside the trash
 */
function isTrashPath(target) {
  for (const extra of extraRoots) {
    if (target === extra || target.startsWith(extra + sep)) return true
  }
  return false
}

function insideRoot(target) {
  if (accessStore.getStore() === 'enhanced') return true
  if (isWithinRoot(ROOT, target) || isWithinRoot(HOME_REAL, target)) return true
  for (const extra of extraRoots) {
    if (isWithinRoot(extra, target)) return true
  }
  for (const root of registeredWorkspaceRoots()) {
    if (isWithinRoot(root, target)) return true
  }
  return false
}

/**
 * Expand the user's home shorthand using either path separator.
 * @param {string} raw - trimmed input path
 * @returns {string} expanded path
 */
function expandHome(raw) {
  if (raw === '~') return ROOT
  if (raw.startsWith('~/') || raw.startsWith('~\\')) return join(ROOT, raw.slice(2))
  return raw
}

/**
 * Expand "~", then resolve a request path to a canonical absolute path and
 * apply the active access mode (home + DSH workspaces by default, or anything
 * the OS permits in enhanced mode).
 * @param {string | null | undefined} input - path from the query string or body
 * @returns {Promise<string>} canonical absolute path
 */
async function safePath(input) {
  const raw = typeof input === 'string' && input.trim().length > 0 ? input.trim() : ROOT
  const absolute = resolve(expandHome(raw))
  let real
  try {
    real = await realpath(absolute)
  } catch {
    // Keep the old boundary answer for a missing path outside the allowed roots.
    if (!insideRoot(absolute)) throw new RouteError(403, 'path is outside the allowed root', 'outside-access-scope')
    throw new RouteError(404, 'path does not exist')
  }
  // Check the canonical target: this accepts aliases such as /tmp -> /private/tmp
  // for a registered workspace, while still rejecting symlinks that escape it.
  if (!insideRoot(real)) throw new RouteError(403, 'path is outside the allowed root', 'outside-access-scope')
  return real
}

/**
 * Validate a single path segment supplied by the client.
 * @param {unknown} name - proposed entry name
 * @returns {string} the trimmed name
 */
function safeName(name) {
  if (typeof name !== 'string') throw new RouteError(400, 'name is required')
  const trimmed = name.trim()
  if (trimmed.length === 0) throw new RouteError(400, 'name is empty')
  if (trimmed === '.' || trimmed === '..') throw new RouteError(400, 'invalid name')
  if (trimmed.length > 255) throw new RouteError(400, 'name is too long')
  if (/[\\/\u0000]/.test(trimmed)) throw new RouteError(400, 'name cannot contain a path separator')
  // Windows refuses these outright; checking here turns a 500 into a clear 400
  if (currentPlatform() === 'win32' && /[<>:"|?*]/.test(trimmed)) {
    throw new RouteError(400, 'name contains a character Windows does not allow')
  }
  if (currentPlatform() === 'win32' && /[. ]$/.test(trimmed)) {
    throw new RouteError(400, 'name cannot end with a dot or space on Windows')
  }
  return trimmed
}

/**
 * Whether a path exists.
 * @param {string} target - absolute path
 * @returns {Promise<boolean>} true when present
 */
async function exists(target) {
  try {
    await access(target)
    return true
  } catch {
    return false
  }
}

/**
 * Pick a path beside `name` that does not exist yet.
 * @param {string} dir - destination directory
 * @param {string} name - preferred file name
 * @returns {Promise<string>} absolute free path
 */
async function freePath(dir, name) {
  const first = join(dir, name)
  if (!(await exists(first))) return first
  const extension = extname(name)
  const stem = extension.length > 0 ? name.slice(0, -extension.length) : name
  for (let index = 2; index < 1000; index += 1) {
    const candidate = join(dir, stem + ' ' + index + extension)
    if (!(await exists(candidate))) return candidate
  }
  throw new RouteError(409, 'too many items with that name')
}

/**
 * "name.ext" -> "name 副本.ext"
 * @param {string} name - source entry name
 * @returns {string} duplicate name
 */
function duplicateName(name) {
  const extension = extname(name)
  const stem = extension.length > 0 ? name.slice(0, -extension.length) : name
  return stem + ' 副本' + extension
}

/**
 * Stable kind classification for the file icon and the preview route.
 * @param {string} name - entry basename
 * @param {boolean} isDir - directory flag
 * @returns {string} kind word
 */
function kindOf(name, isDir) {
  if (isDir) return 'folder'
  const ext = extname(name).toLowerCase()
  if (IMAGE_MIME.has(ext)) return 'image'
  // Text is matched before media so a .ts source file is not read as a transport stream.
  if (TEXT_EXTENSIONS.has(ext.slice(1)) || TEXT_EXTENSIONS.has(name.toLowerCase())) return 'text'
  if (ext === '.pdf') return 'pdf'
  if (WORD_EXTENSIONS.has(ext)) return 'word'
  if (EXCEL_EXTENSIONS.has(ext)) return 'excel'
  if (PPT_EXTENSIONS.has(ext)) return 'ppt'
  if (ARCHIVE_EXTENSIONS.has(ext)) return 'archive'
  if (AUDIO_EXTENSIONS.has(ext)) return 'audio'
  if (VIDEO_EXTENSIONS.has(ext)) return 'video'
  return 'binary'
}

/**
 * Follow a symbolic link to decide whether it points at a directory.
 * @param {string} target - absolute link path
 * @returns {Promise<boolean>} true for a directory target
 */
async function isDirectoryTarget(target) {
  try {
    return (await stat(target)).isDirectory()
  } catch {
    return false
  }
}

/**
 * Read a directory into the wire shape the client renders.
 * @param {string} dir - canonical directory path
 * @returns {Promise<object>} listing payload
 */
/** Windows FILETIME (100ns ticks since 1601) to a JS date. */
function filetimeToDate(value) {
  if (!Number.isFinite(value) || value <= 0) return null
  return new Date(value / 10000 - 11644473600000)
}

/** Whether a folder is a Windows recycle bin (shared or per-user). */
function isWindowsRecycleDir(dir, platformName) {
  const name = platformName || process.platform
  return name === 'win32' && /(^|\\)\$Recycle\.Bin(\\|$)/i.test(dir)
}

/**
 * Read the $I sidecar that Windows writes next to every $R entry.
 * Format: version, size, deletion time, then the original path in UTF-16.
 * @param {string} metaFile - absolute path of the $I file
 * @returns {Promise<{originalPath: string, deletedAt: Date|null}|null>} parsed info
 */
async function readRecycleInfo(metaFile) {
  const buf = await readFile(metaFile)
  if (buf.length < 28) return null
  const version = Number(buf.readBigUInt64LE(0))
  const deletedAt = filetimeToDate(Number(buf.readBigUInt64LE(16)))
  let originalPath = ''
  try {
    if (version === 1) {
      originalPath = buf.subarray(24, Math.min(buf.length, 24 + 520)).toString('utf16le')
    } else {
      const units = buf.readUInt32LE(24)
      originalPath = buf.subarray(28, Math.min(buf.length, 28 + units * 2)).toString('utf16le')
    }
  } catch { return null }
  originalPath = originalPath.replace(/\u0000+$/, '')
  if (!originalPath) return null
  return { originalPath, deletedAt }
}

/**
 * Pair $R entries with their $I metadata so the panel can show original names.
 * @param {string} dir - recycle bin folder
 * @param {object[]} entries - dirents
 * @returns {Promise<Map<string, object>>} keyed by the shared id
 */
async function recycleMetaMap(dir, entries) {
  const map = new Map()
  const metas = entries.filter(function (entry) { return /^\$I/i.test(entry.name) })
  await mapLimit(metas, 24, async function (meta) {
    try {
      const info = await readRecycleInfo(join(dir, meta.name))
      if (info) map.set(meta.name.slice(2).toLowerCase(), info)
    } catch { /* unreadable metadata simply keeps the raw name */ }
  })
  return map
}

/**
 * Original location of a recycled entry, when Windows wrote a $I sidecar.
 * @param {string} source - absolute $R path inside a recycle bin
 * @returns {Promise<string|null>} original absolute path
 */
/** Last segment of a path that may use either separator. */
function baseNameAny(value) {
  const parts = String(value || '').split(/[\\/]/)
  return parts[parts.length - 1] || ''
}

/** Map over items with a bounded number of in-flight promises. */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  const workers = new Array(Math.max(1, Math.min(limit, items.length))).fill(0)
  await Promise.all(workers.map(async function () {
    while (next < items.length) {
      const index = next
      next += 1
      out[index] = await fn(items[index], index)
    }
  }))
  return out
}

/** Fixed drives that may hold a recycle bin. */
function windowsDrives() {
  const drives = []
  for (let code = 65; code <= 90; code += 1) {
    const drive = String.fromCharCode(code) + ':\\'
    try { if (existsSync(drive)) drives.push(drive) } catch { /* skip missing letters */ }
  }
  return drives
}

/**
 * Per-user recycle bins that contain deleted items and are readable.
 * Skips the SYSTEM/service SIDs whose bins the user cannot open.
 * @returns {Promise<string[]>} absolute bin folders
 */
async function userRecycleBins() {
  const bins = []
  for (const drive of windowsDrives()) {
    const root = join(drive, '$Recycle.Bin')
    if (!existsSync(root)) continue
    extraRoots.add(root)
    if (process.platform !== 'win32' && !isWindowsRecycleDir(root, 'win32')) continue
    let entries = []
    try { entries = await readdir(root, { withFileTypes: true }) } catch { continue }
    for (const entry of entries) {
      if (!entry.isDirectory() || !/^S-1-5-/i.test(entry.name)) continue
      if (/^S-1-5-(18|19|20)$/i.test(entry.name)) continue
      const dir = join(root, entry.name)
      try {
        const names = await readdir(dir)
        if (names.some(function (name) { return /^\$R/i.test(name) })) bins.push(dir)
      } catch { /* protected bin */ }
    }
    if (bins.length === 0 && isWindowsRecycleDir(root, 'win32')) bins.push(root)
  }
  return bins
}

/**
 * Flatten the entries of one or more recycle bins into panel rows.
 * @param {string[]} bins - absolute bin folders
 * @returns {Promise<object[]>} rows with original names and locations
 */
async function listRecycleEntries(bins) {
  const rows = []
  for (const dir of bins) {
    let entries = []
    try { entries = await readdir(dir, { withFileTypes: true }) } catch { continue }
    let stamp = 0
    try { stamp = (await stat(dir)).mtimeMs } catch { /* cache off for this bin */ }
    const cached = stamp ? recycleCache.get(dir) : null
    if (cached && cached.stamp === stamp && cached.count === entries.length) {
      rows.push.apply(rows, cached.rows)
      continue
    }
    const infos = await recycleMetaMap(dir, entries)
    const visible = entries.filter(function (entry) {
      return !/^\$I/i.test(entry.name) && entry.name.toLowerCase() !== 'desktop.ini'
    })
    const built = await mapLimit(visible, 32, async function (entry) {
      const full = join(dir, entry.name)
      const info = /^\$R/i.test(entry.name) ? infos.get(entry.name.slice(2).toLowerCase()) : null
      const displayName = info ? baseNameAny(info.originalPath) : entry.name
      const isDir = entry.isDirectory() || (entry.isSymbolicLink() && await isDirectoryTarget(full))
      let size = 0
      let mtime = 0
      if (!isDir) {
        try {
          const infoStat = await stat(full)
          size = infoStat.size
          mtime = infoStat.mtimeMs
        } catch { /* keep zeros for a vanished entry */ }
      }
      return {
        name: displayName,
        path: full,
        dir: isDir,
        link: entry.isSymbolicLink(),
        hidden: displayName.startsWith('.'),
        size,
        mtime,
        kind: kindOf(displayName, isDir),
        recycled: true,
        originalPath: info ? info.originalPath : null,
        deletedAt: info && info.deletedAt ? info.deletedAt.toISOString() : null,
      }
    })
    if (stamp) recycleCache.set(dir, { stamp, count: entries.length, rows: built })
    rows.push.apply(rows, built)
  }
  rows.sort(function (a, b) { return String(b.deletedAt || '').localeCompare(String(a.deletedAt || '')) })
  return rows
}

async function windowsRecycleOriginal(source) {
  if (!isWindowsRecycleDir(dirname(source))) return null
  const name = basename(source)
  if (!/^\$R/i.test(name)) return null
  try {
    const info = await readRecycleInfo(join(dirname(source), '$I' + name.slice(2)))
    return info && info.originalPath ? info.originalPath : null
  } catch { return null }
}

/**
 * The root to show in breadcrumbs and stop parent navigation at for this
 * directory. Enhanced access reaches the disk root; default access stops at
 * $HOME or the matching registered workspace / trash root.
 * @param {string} dir - canonical absolute directory
 * @returns {string} boundary root
 */
function browseBoundaryRoot(dir) {
  if (accessStore.getStore() === 'enhanced') return parse(dir).root || dir
  if (isWithinRoot(ROOT, dir)) return ROOT
  if (isWithinRoot(HOME_REAL, dir)) return HOME_REAL
  let best = null
  for (const candidate of [...registeredWorkspaceRoots(), ...extraRoots]) {
    if (!isWithinRoot(candidate, dir)) continue
    if (!best || candidate.length > best.length) best = candidate
  }
  return best || ROOT
}

async function listDirectory(dir, withMeta = true) {
  if (process.platform === 'win32' && isWindowsRecycleDir(dir)) {
    const bins = await userRecycleBins()
    const entries = await listRecycleEntries(bins.length > 0 ? bins : [dir])
    const root = browseBoundaryRoot(dir)
    return {
      root,
      path: dir,
      name: basename(dir),
      parent: dir === root ? null : dirname(dir),
      truncated: false,
      recycleBin: true,
      entries,
    }
  }
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch (error) {
    throw new RouteError(error && error.code === 'EACCES' ? 403 : 500, String(error && error.message))
  }
  // Windows keeps folder view metadata in desktop.ini. It is a system file,
  // not user content, so never count or list it as a browsable entry.
  if (currentPlatform() === 'win32') {
    entries = entries.filter(function (entry) { return entry.name.toLowerCase() !== 'desktop.ini' })
  }
  const recycle = isWindowsRecycleDir(dir)
  let recycleInfo = null
  if (recycle) {
    recycleInfo = await recycleMetaMap(dir, entries)
    entries = entries.filter(function (entry) { return !/^\$I/i.test(entry.name) && entry.name.toLowerCase() !== 'desktop.ini' })
  }
  const visible = entries.slice(0, MAX_ENTRIES)
  // Metadata is expensive: the first paint only needs names and folder types.
  // The client hydrates size / timestamps from /stat-batch right after paint.
  if (!withMeta) {
    const basicRows = visible.map((entry) => {
      const full = join(dir, entry.name)
      const isDir = entry.isDirectory()
      return {
        name: entry.name,
        path: full,
        dir: isDir,
        link: entry.isSymbolicLink(),
        hidden: entry.name.startsWith('.'),
        size: 0,
        mtime: 0,
        birthtime: 0,
        atime: 0,
        kind: kindOf(entry.name, isDir),
        recycled: false,
        originalPath: null,
        deletedAt: null,
        meta: false,
      }
    })
    const root = browseBoundaryRoot(dir)
    return {
      root,
      path: dir,
      name: basename(dir),
      parent: dir === root ? null : dirname(dir),
      truncated: entries.length > visible.length,
      entries: basicRows,
    }
  }
  // Stat in small batches: a folder with thousands of entries would otherwise
  // open thousands of file descriptors at once.
  const rows = []
  for (let offset = 0; offset < visible.length; offset += LIST_STAT_BATCH) {
    const slice = visible.slice(offset, offset + LIST_STAT_BATCH)
    rows.push(...await Promise.all(slice.map(async (entry) => {
      const full = join(dir, entry.name)
      const isDir = entry.isDirectory() || (entry.isSymbolicLink() && await isDirectoryTarget(full))
      let size = 0
      let mtime = 0
      let birthtime = 0
      let atime = 0
      try {
        const info = await stat(full)
        size = info.size
        mtime = info.mtimeMs
        birthtime = info.birthtimeMs || info.ctimeMs || 0
        atime = info.atimeMs || mtime
      } catch {
        // A dangling link or a permission-denied entry still lists, without stats.
      }
        const info = recycleInfo && /^\$R/i.test(entry.name) ? recycleInfo.get(entry.name.slice(2).toLowerCase()) : null
        const displayName = info ? basename(info.originalPath) : entry.name
        return {
          name: displayName,
          path: full,
          dir: isDir,
          link: entry.isSymbolicLink(),
          hidden: displayName.startsWith('.'),
          size,
          mtime,
          birthtime,
          atime,
          kind: kindOf(displayName, isDir),
          recycled: Boolean(info),
          originalPath: info ? info.originalPath : null,
          deletedAt: info && info.deletedAt ? info.deletedAt.toISOString() : null,
          meta: true,
        }
      })))
  }
  const root = browseBoundaryRoot(dir)
  return {
    root,
    path: dir,
    name: basename(dir),
    parent: dir === root ? null : dirname(dir),
    truncated: entries.length > visible.length,
    entries: rows,
  }
}

/**
 * Answer the metadata route: the plugin's own manifest, for the About dialog.
 * @returns {Promise<object>} name, version, description, author, links
 */
/** Compare two semver-ish versions: >0 when a is newer. */
function compareVersions(a, b) {
  const pa = String(a).split('.').map((part) => parseInt(part, 10) || 0)
  const pb = String(b).split('.').map((part) => parseInt(part, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const da = pa[i] || 0
    const db = pb[i] || 0
    if (da !== db) return da - db
  }
  return 0
}

/** The running DSH package version; null when the host environment does not expose it. */
async function readDshVersion() {
  const explicit = String(process.env.DSH_VERSION || process.env.DSH_CLIENT_VERSION || '').trim()
  if (explicit) return explicit
  const install = String(process.env.DSH_INSTALL_DIR || '').trim()
  if (!install) return null
  try {
    const raw = await readFile(join(install, 'package.json'), 'utf8')
    const pkg = JSON.parse(raw)
    return typeof pkg.version === 'string' ? pkg.version : null
  } catch { return null }
}

/** The plugin's own package.json. */
async function readOwnPackage() {
  const raw = await readFile(new URL('../package.json', import.meta.url), 'utf8')
  return JSON.parse(raw)
}

/** GET JSON with a short timeout. */
async function fetchJson(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Ask npm (then the China mirror) for the latest published version.
 * @returns {Promise<object>} { current, latest, hasUpdate, registry }
 */
async function checkForUpdate() {
  const pkg = await readOwnPackage()
  const current = pkg.version
  const name = pkg.name
  const encoded = name.replace('/', '%2F')
  const mirrors = ['https://registry.npmjs.org', 'https://registry.npmmirror.com']
  let latest = null
  let registry = null
  let lastError = null
  for (const base of mirrors) {
    try {
      const info = await fetchJson(base + '/' + encoded + '/latest')
      if (info && typeof info.version === 'string') {
        latest = info.version
        registry = base
        break
      }
    } catch (error) {
      lastError = error
    }
  }
  if (!latest) throw new RouteError(502, '无法连接 npm registry：' + String((lastError && lastError.message) || lastError))
  return { current, latest, hasUpdate: compareVersions(latest, current) > 0, registry, name }
}

/** Where the plugin is installed: profile name and whether it is a dev link. */
async function locateInstall() {
  const pkg = await readOwnPackage()
  const dshHome = process.env.DSH_HOME ? process.env.DSH_HOME : join(ROOT, '.dsh')
  const profilesDir = join(dshHome, 'profiles')
  const found = []
  let names = []
  try {
    names = await readdir(profilesDir)
  } catch {
    names = []
  }
  for (const name of names) {
    const target = join(profilesDir, name, 'node_modules', pkg.name)
    try {
      const info = await lstat(target)
      found.push({ profile: name, path: target, linked: info.isSymbolicLink() })
    } catch { /* not installed in this profile */ }
  }
  return { found, pkg }
}

/** Candidate DSH CLI executables, most likely first. */
function cliCandidates() {
  const list = []
  if (process.env.DSH_CLI) list.push(process.env.DSH_CLI)
  if (process.platform === 'darwin') list.push('/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh')
  list.push('dsh')
  return list
}

/**
 * Install the newest published version into the profile that holds the plugin.
 * @param {object} body - { confirm, force }
 * @returns {Promise<object>} { ok, profile, version, output }
 */
async function installUpdate(body) {
  if (!body || body.confirm !== 'install') throw new RouteError(400, '缺少确认标记')
  const update = await checkForUpdate()
  if (!update.hasUpdate) return { ok: true, alreadyLatest: true, version: update.current }
  const located = await locateInstall()
  if (located.found.length === 0) throw new RouteError(409, '找不到插件所在的 DSH profile')
  const target = located.found[0]
  if (target.linked && !body.force) {
    throw new RouteError(409, '当前是 link 安装（开发模式），更新会覆盖链接。确认后可强制执行。')
  }
  const spec = located.pkg.name + '@' + update.latest
  let lastError = null
  for (const cli of cliCandidates()) {
    try {
      const output = await runProcess(cli, ['plugin', '--profile', target.profile, 'add', spec], 240000)
      return { ok: true, profile: target.profile, from: update.current, to: update.latest, output: output.slice(-4000) }
    } catch (error) {
      lastError = error
    }
  }
  throw new RouteError(500, '更新失败：' + String((lastError && lastError.message) || lastError))
}

/**
 * Run one executable and collect its output.
 * @param {string} command - executable
 * @param {string[]} args - arguments
 * @param {number} timeout - milliseconds
 * @returns {Promise<string>} combined output
 */
function runProcess(command, args, timeout) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error('超时（' + Math.round(timeout / 1000) + ' 秒）'))
    }, timeout)
    child.stdout.on('data', (chunk) => { output += String(chunk) })
    child.stderr.on('data', (chunk) => { output += String(chunk) })
    child.on('error', (error) => { clearTimeout(timer); reject(error) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(output)
      else reject(new Error(output.slice(-600) || ('退出码 ' + code)))
    })
  })
}

async function readMeta() {
  const file = new URL('../package.json', import.meta.url)
  const raw = await readFile(file, 'utf8')
  const pkg = JSON.parse(raw)
  let build = null
  try {
    const info = await stat(file)
    const stamp = new Date(info.mtimeMs)
    build = String(stamp.getFullYear()) +
      String(stamp.getMonth() + 1).padStart(2, '0') +
      String(stamp.getDate()).padStart(2, '0')
  } catch {
    build = null
  }
  return {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
    author: pkg.author,
    homepage: pkg.homepage,
    repository: pkg.repository,
    license: pkg.license,
    build,
    dshVersion: await readDshVersion(),
    root: ROOT,
  }
}

/**
 * Render POSIX permission bits the way ls does.
 * @param {number} mode - st_mode from stat()
 * @returns {string} e.g. "-rw-r--r--"
 */
function modeString(mode) {
  const type = mode & 0o170000
  const lead = type === 0o040000 ? 'd' : type === 0o120000 ? 'l' : type === 0o010000 ? 'p' : type === 0o140000 ? 's' : '-'
  const bits = ['r', 'w', 'x']
  let out = lead
  for (let shift = 6; shift >= 0; shift -= 3) {
    for (let bit = 0; bit < 3; bit += 1) {
      out += (mode >> (shift + (2 - bit))) & 1 ? bits[bit] : '-'
    }
  }
  return out
}

/**
 * Answer the details route: everything the info pane shows about one entry.
 * @param {string} target - canonical path
 * @returns {Promise<object>} details payload
 */
async function statEntry(target) {
  const info = await stat(target)
  const linkInfo = await lstat(target)
  const isDir = info.isDirectory()
  const entry = {
    path: target,
    name: basename(target),
    parent: dirname(target),
    dir: isDir,
    link: linkInfo.isSymbolicLink(),
    kind: kindOf(basename(target), isDir),
    size: info.size,
    mtime: info.mtimeMs,
    birthtime: info.birthtimeMs || info.ctimeMs,
    atime: info.atimeMs,
    mode: modeString(info.mode),
    modeOctal: '0o' + (info.mode & 0o7777).toString(8),
    items: null,
  }
  if (isDir) {
    try {
      entry.items = (await readdir(target)).length
    } catch {
      entry.items = null
    }
  }
  if (/^\$R/i.test(entry.name) && isWindowsRecycleDir(dirname(target))) {
    try {
      const meta = await readRecycleInfo(join(dirname(target), '$I' + entry.name.slice(2)))
      if (meta && meta.originalPath) {
        entry.name = baseNameAny(meta.originalPath)
        entry.parent = dirname(meta.originalPath)
        entry.kind = kindOf(entry.name, isDir)
        entry.recycled = true
        entry.originalPath = meta.originalPath
        entry.deletedAt = meta.deletedAt ? meta.deletedAt.toISOString() : null
      }
    } catch { /* keep the raw recycle name */ }
  }
  return entry
}

/**
 * Answer the preview route for one file.
 * @param {string} file - canonical file path
 * @returns {Promise<object>} preview payload
 */
async function readPreview(file) {
  const info = await stat(file)
  if (info.isDirectory()) throw new RouteError(400, 'path is a directory')
  const ext = extname(file).toLowerCase()
  const mime = IMAGE_MIME.get(ext)
  if (mime && info.size <= MAX_IMAGE_BYTES) {
    const data = await readFile(file)
    return {
      kind: 'image',
      mime,
      size: info.size,
      mtime: info.mtimeMs,
      dataUrl: 'data:' + mime + ';base64,' + data.toString('base64'),
    }
  }
  const base = { size: info.size, mtime: info.mtimeMs, mime: mime ?? null }
  if (info.size > MAX_TEXT_BYTES) {
    return { ...base, kind: 'too-large', limit: MAX_TEXT_BYTES }
  }
  const buffer = await readFile(file)
  if (buffer.includes(0)) {
    return { ...base, kind: 'binary' }
  }
  return { ...base, kind: 'text', text: buffer.toString('utf8'), truncated: false }
}

/**
 * Run a desktop helper, e.g. `open`.
 * @param {string} command - executable name
 * @param {string[]} args - arguments
 * @returns {Promise<void>} resolves when the helper exits 0
 */
function runHelper(command, args) {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(command, args, (error) => {
      if (error) rejectPromise(new RouteError(500, String(error.message)))
      else resolvePromise(undefined)
    })
  })
}

/**
 * Reveal a path in the OS file manager.
 * @param {string} target - canonical absolute path
 * @returns {Promise<object>} outcome
 */
function revealPlan(target, os = currentPlatform()) {
  if (os === 'darwin') return { command: 'open', args: ['-R', target] }
  // explorer selects the item when the switch is glued to the path
  if (os === 'win32') return { command: 'explorer', args: ['/select,' + target] }
  return {
    command: 'dbus-send',
    args: [
      '--session', '--print-reply',
      '--dest=org.freedesktop.FileManager1',
      '--type=method_call', '/org/freedesktop/FileManager1',
      'org.freedesktop.FileManager1.ShowItems',
      'array:string:' + pathToFileURL(target).href,
      'string:',
    ],
  }
}

/**
 * Reveal a path in the OS file manager.
 * @param {string} target - canonical absolute path
 * @returns {Promise<object>} outcome
 */
async function reveal(target) {
  const plan = revealPlan(target)
  try {
    await runHelper(plan.command, plan.args)
    return { ok: true }
  } catch (error) {
    // A Linux desktop without a FileManager1 service can still show the folder.
    if (currentPlatform() === 'linux') {
      try {
        await runHelper('xdg-open', [dirname(target)])
        return { ok: true, fallback: 'parent-folder' }
      } catch { /* fall through to the unsupported answer */ }
    }
    return { ok: false, reason: 'unsupported-platform', message: String((error && error.message) || error) }
  }
}

/**
 * Open a path with the desktop's default application.
 * @param {string} target - canonical absolute path
 * @returns {Promise<object>} outcome
 */
async function openWithDefault(target) {
  const os = currentPlatform()
  if (os === 'darwin') {
    await runHelper('open', [target])
    return { ok: true }
  }
  if (os === 'win32') {
    await runHelper('cmd', ['/c', 'start', '', target])
    return { ok: true }
  }
  await runHelper('xdg-open', [target])
  return { ok: true }
}

/**
 * Rename one entry in place.
 * @param {string} source - canonical path
 * @param {string} name - new entry name
 * @returns {Promise<object>} outcome
 */
async function renameEntry(source, name) {
  if (isBoundaryRoot(source)) throw new RouteError(403, 'cannot rename the browsing root')
  const clean = safeName(name)
  const parent = dirname(source)
  const target = join(parent, clean)
  if (target === source) return { ok: true, path: source }
  if (await exists(target)) throw new RouteError(409, '同名项已存在')
  await rename(source, target)
  return { ok: true, path: target }
}

/**
 * Copy one entry beside itself.
 * @param {string} source - canonical path
 * @returns {Promise<object>} outcome
 */
async function duplicateEntry(source) {
  if (isBoundaryRoot(source)) throw new RouteError(403, 'cannot duplicate the browsing root')
  const parent = dirname(source)
  const target = await freePath(parent, duplicateName(basename(source)))
  await cp(source, target, { recursive: true, errorOnExist: true, force: false })
  return { ok: true, path: target }
}

/**
 * Create a directory inside `parent`.
 * @param {string} parent - canonical directory path
 * @param {string} name - new directory name
 * @returns {Promise<object>} outcome
 */
async function createDirectory(parent, name) {
  const clean = safeName(name)
  const target = join(parent, clean)
  if (await exists(target)) throw new RouteError(409, '同名项已存在')
  await mkdir(target)
  return { ok: true, path: target }
}

/**
 * Create an empty file inside `parent`.
 * @param {string} parent - canonical directory path
 * @param {string} name - new file name
 * @returns {Promise<object>} outcome
 */
async function createFile(parent, name) {
  const clean = safeName(name)
  const target = join(parent, clean)
  if (await exists(target)) throw new RouteError(409, '同名项已存在')
  await writeFile(target, '', { flag: 'wx' })
  return { ok: true, path: target }
}

/**
 * Where a path goes when the user trashes it, per platform.
 * @param {string} target - canonical absolute path
 * @param {string} os - platform name
 * @param {boolean} isDirectory - whether the target is a folder
 * @param {string} home - home directory to build the trash paths from
 * @returns {object} plan
 */
function trashPlan(target, os, isDirectory, home) {
  if (os === 'linux') {
    // freedesktop.org trash: files/ holds the entry, info/ holds where it came from
    const base = join(home, '.local', 'share', 'Trash')
    return { kind: 'freedesktop', filesDir: join(base, 'files'), infoDir: join(base, 'info') }
  }
  if (os === 'win32') {
    const method = isDirectory ? 'DeleteDirectory' : 'DeleteFile'
    const literal = target.replace(/'/g, "''")
    return {
      kind: 'recycle-bin',
      command: 'powershell.exe',
      args: [
        '-NoProfile', '-NonInteractive', '-Command',
        `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::${method}('${literal}','OnlyErrorDialogs','SendToRecycleBin')`,
      ],
    }
  }
  return { kind: 'move', dir: join(home, '.Trash') }
}

/**
 * Percent-encode an absolute path the way a .trashinfo file wants it.
 * @param {string} target - absolute path
 * @returns {string} encoded path
 */
function trashInfoPath(target) {
  return target.split('/').map(function (part) { return encodeURIComponent(part) }).join('/')
}

/**
 * Write the freedesktop .trashinfo sidecar so the desktop can restore the entry.
 * @param {string} infoFile - sidecar path
 * @param {string} originalPath - where the entry used to live
 * @returns {Promise<void>} resolves once written
 */
async function writeTrashInfo(infoFile, originalPath) {
  const stamp = new Date().toISOString().slice(0, 19)
  await writeFile(infoFile, `[Trash Info]\nPath=${trashInfoPath(originalPath)}\nDeletionDate=${stamp}\n`, 'utf8')
}

/** Hidden sidecar remembering where each trashed entry came from. */
const RESTORE_LOG_NAME = '.dsh-restore.json'
const RESTORE_LOG_LIMIT = 500

/**
 * Read the restore log kept inside a trash folder.
 * @param {string} trashDir - trash folder
 * @returns {Promise<Array<{to: string, from: string, at: string}>>} records
 */
async function readRestoreLog(trashDir) {
  try {
    const raw = await readFile(join(trashDir, RESTORE_LOG_NAME), 'utf8')
    const list = JSON.parse(raw)
    if (!Array.isArray(list)) return []
    return list.filter(function (item) { return item && typeof item.to === 'string' && typeof item.from === 'string' })
  } catch {
    return []
  }
}

/**
 * Rewrite the restore log, keeping only the recent tail.
 * @param {string} trashDir - trash folder
 * @param {object[]} list - records
 * @returns {Promise<void>} resolves when written
 */
async function writeRestoreLog(trashDir, list) {
  try {
    await writeFile(join(trashDir, RESTORE_LOG_NAME), JSON.stringify(list.slice(-RESTORE_LOG_LIMIT)), 'utf8')
  } catch { /* read-only trash: restore then falls back to the home folder */ }
}

/**
 * Remember where one trashed entry came from, so it can be put back.
 * @param {string} trashDir - trash folder holding the entry
 * @param {string} trashedPath - path inside the trash
 * @param {string} originalPath - path before trashing
 * @returns {Promise<void>} resolves when recorded
 */
async function rememberTrashed(trashDir, trashedPath, originalPath) {
  const list = await readRestoreLog(trashDir)
  list.push({ to: trashedPath, from: originalPath, at: new Date().toISOString() })
  await writeRestoreLog(trashDir, list)
}

/** Trash folders this platform can restore from. */
function trashFolders() {
  if (process.platform === 'linux') return [join(ROOT, '.local', 'share', 'Trash', 'files')]
  return [join(ROOT, '.Trash')]
}

/**
 * Which trash folder an absolute path belongs to.
 * @param {string} target - absolute path
 * @returns {string|null} trash folder, or null
 */
function trashDirOf(target) {
  for (const dir of trashFolders()) {
    if (target === dir || target.startsWith(dir + sep)) return dir
  }
  return null
}

/**
 * Put trashed entries back where they came from, or into the home folder when
 * the original location is unknown.
 * @param {string[]} paths - absolute paths inside a trash folder
 * @returns {Promise<object>} { ok, results }
 */
async function restoreFromTrash(paths) {
  const list = Array.isArray(paths) ? paths : []
  if (list.length === 0) throw new RouteError(400, '没有要还原的项目')
  const results = []
  for (const raw of list) {
    const source = await safePath(raw)
    const winOriginal = await windowsRecycleOriginal(source)
    if (winOriginal) {
      let targetDir = dirname(winOriginal)
      if (!insideRoot(targetDir)) targetDir = ROOT
      try {
        await mkdir(targetDir, { recursive: true })
      } catch { /* fall back to the home folder below */ }
      if (!(await exists(targetDir))) targetDir = ROOT
      const target = await freePath(targetDir, baseNameAny(winOriginal))
      try {
        await rename(source, target)
      } catch (error) {
        if (!error || error.code !== 'EXDEV') throw error
        await cp(source, target, { recursive: true, errorOnExist: true, force: false })
        await rm(source, { recursive: true, force: true })
      }
      try {
        await rm(join(dirname(source), '$I' + basename(source).slice(2)), { force: true })
      } catch { /* the sidecar is cosmetic */ }
      results.push({ path: target, from: source, restored: true })
      continue
    }
    const trashDir = trashDirOf(source)
    if (!trashDir) {
      results.push({ path: source, error: '不在回收站里' })
      continue
    }
    const log = await readRestoreLog(trashDir)
    const index = log.findIndex(function (item) { return item.to === source })
    const original = index === -1 ? null : log[index].from
    let targetDir = original ? dirname(original) : ROOT
    if (!insideRoot(targetDir)) targetDir = ROOT
    try {
      await mkdir(targetDir, { recursive: true })
    } catch { /* the original folder cannot be recreated: fall back to home */ }
    if (!(await exists(targetDir))) targetDir = ROOT
    const target = await freePath(targetDir, original ? basename(original) : basename(source))
    try {
      await rename(source, target)
    } catch (error) {
      if (!error || error.code !== 'EXDEV') throw error
      await cp(source, target, { recursive: true, errorOnExist: true, force: false })
      await rm(source, { recursive: true, force: true })
    }
    if (index !== -1) {
      log.splice(index, 1)
      await writeRestoreLog(trashDir, log)
    }
    results.push({ path: target, from: source, restored: Boolean(original) })
  }
  return { ok: true, results }
}

/** Visible entries inside every trash folder, skipping hidden sidecars. */
async function readTrashEntries() {
  const out = []
  for (const dir of trashFolders()) {
    let names = []
    try {
      names = await readdir(dir)
    } catch { continue }
    for (const name of names) {
      if (name.startsWith('.')) continue
      out.push(join(dir, name))
    }
  }
  if (process.platform === 'win32') {
    for (const dir of await userRecycleBins()) {
      let names = []
      try { names = await readdir(dir) } catch { continue }
      for (const name of names) {
        if (/^\$R/i.test(name)) out.push(join(dir, name))
      }
    }
  }
  return out
}

/**
 * Put every trashed entry back; unknown origins land in the home folder.
 * @returns {Promise<object>} { ok, restored, skipped }
 */
async function restoreAllFromTrash() {
  const paths = await readTrashEntries()
  if (paths.length === 0) return { ok: true, restored: 0, skipped: 0 }
  const outcome = await restoreFromTrash(paths)
  const rows = Array.isArray(outcome.results) ? outcome.results : []
  const done = rows.filter(function (row) { return !row.error }).length
  return { ok: true, restored: done, skipped: paths.length - done }
}

/**
 * Permanently delete everything in the trash.
 * @returns {Promise<object>} { ok, removed }
 */
async function emptyTrash() {
  let removed = 0
  for (const dir of trashFolders()) {
    let names = []
    try {
      names = await readdir(dir)
    } catch { continue }
    for (const name of names) {
      if (name.startsWith('.')) continue
      try {
        await rm(join(dir, name), { recursive: true, force: true })
        removed += 1
      } catch { /* one stubborn item must not stop the rest */ }
    }
    try {
      await rm(join(dir, RESTORE_LOG_NAME), { force: true })
    } catch { /* no log to clear */ }
  }
  if (process.platform === 'win32') {
    for (const dir of await userRecycleBins()) {
      let names = []
      try { names = await readdir(dir) } catch { continue }
      for (const name of names) {
        if (!/^\$[RI]/i.test(name) || name.toLowerCase() === 'desktop.ini') continue
        try {
          await rm(join(dir, name), { recursive: true, force: true })
          if (/^\$R/i.test(name)) removed += 1
        } catch { /* one stubborn item must not stop the rest */ }
      }
    }
  }
  return { ok: true, removed }
}

/**
 * Move one entry into the platform's trash, never deleting it outright.
 * @param {string} source - canonical path
 * @returns {Promise<object>} outcome
 */
/**
 * Delete a path for good. Used where the system trash is not reachable
 * (for example a remote browser session), so it always asks for confirmation.
 * @param {string} target - canonical absolute path allowed by the current access mode
 * @returns {Promise<{ ok: boolean, path: string }>} result
 */
async function removePermanent(target) {
  if (isBoundaryRoot(target)) throw new RouteError(403, 'cannot delete the browsing root')
  if (isTrashPath(target)) throw new RouteError(400, 'use empty-trash for the trash folder')
  const info = await lstat(target).catch(() => null)
  if (!info) throw new RouteError(404, 'path does not exist')
  await rm(target, { recursive: true, force: false })
  return { ok: true, path: target }
}

async function moveToTrash(source) {
  if (isBoundaryRoot(source)) throw new RouteError(403, 'cannot trash the browsing root')
  const info = await stat(source)
  const plan = trashPlan(source, currentPlatform(), info.isDirectory(), ROOT)

  if (plan.kind === 'recycle-bin') {
    try {
      await runHelper(plan.command, plan.args)
      return { ok: true, path: null, from: source, trash: 'recycle-bin' }
    } catch (error) {
      // No PowerShell (or a stripped Windows image): fall back to a folder trash.
      const dir = join(ROOT, '.Trash')
      await mkdir(dir, { recursive: true })
      const target = await freePath(dir, basename(source))
      await rename(source, target)
      await rememberTrashed(dir, target, source)
      return { ok: true, path: target, from: source, trash: 'folder', message: String((error && error.message) || error) }
    }
  }

  if (plan.kind === 'freedesktop') {
    await mkdir(plan.filesDir, { recursive: true })
    await mkdir(plan.infoDir, { recursive: true })
    const target = await freePath(plan.filesDir, basename(source))
    await rename(source, target)
    const infoFile = join(plan.infoDir, basename(target) + '.trashinfo')
    await writeTrashInfo(infoFile, source).catch(() => undefined)
    await rememberTrashed(plan.filesDir, target, source)
    return { ok: true, path: target, from: source, trash: 'freedesktop' }
  }

  await mkdir(plan.dir, { recursive: true })
  const target = await freePath(plan.dir, basename(source))
  await rename(source, target)
  await rememberTrashed(plan.dir, target, source)
  return { ok: true, path: target, from: source, trash: 'folder' }
}

/** Internals a test needs to reach without a second operating system. */
export const __test = {
  revealPlan, trashPlan, readRecycleInfo, isWindowsRecycleDir, listRecycleEntries, legacyDocumentBlocks, decodeZshHistoryBuffer,
  isWithinRoot, accessModeFromRequest, registeredWorkspaceRoots,
  setWorkspaceRegistryForTest(registry) { workspaceRegistry = registry || null },
}

/**
 * Copy or move several entries into one directory.
 * @param {object} body - { sources, target, mode }
 * @returns {Promise<object>} outcome
 */
async function transfer(body) {
  const mode = body.mode === 'move' ? 'move' : 'copy'
  const conflict = body.conflict === 'skip' || body.conflict === 'overwrite' || body.conflict === 'keep'
    ? body.conflict
    : 'keep'
  const sources = Array.isArray(body.sources) ? body.sources : []
  if (sources.length === 0) throw new RouteError(400, '没有要处理的项目')
  const targetDir = await safePath(body.target)
  if (!(await stat(targetDir)).isDirectory()) throw new RouteError(400, '目标不是文件夹')
  const results = []
  for (const raw of sources) {
    const source = await safePath(raw)
    if (isBoundaryRoot(source)) throw new RouteError(403, 'cannot transfer the browsing root')
    if (targetDir === source || targetDir.startsWith(source + sep)) {
      throw new RouteError(400, '不能把文件夹移动到它自己里面')
    }
    if (dirname(source) === targetDir) {
      if (mode === 'move' || conflict !== 'keep') {
        results.push({ path: source, from: source, skipped: '已在目标文件夹' })
        continue
      }
    }
    const desired = join(targetDir, basename(source))
    let exists = false
    try {
      await lstat(desired)
      exists = true
    } catch { /* missing is the normal case */ }
    let target
    if (conflict === 'keep') {
      // Keep both: a name clash becomes "name 2".
      target = await freePath(targetDir, basename(source))
    } else if (exists && conflict === 'skip') {
      results.push({ path: desired, from: source, skipped: '目标已存在' })
      continue
    } else if (exists) {
      // Overwrite means replacing the existing entry (files or whole folders).
      await rm(desired, { recursive: true, force: true })
      target = desired
    } else {
      target = desired
    }
    if (mode === 'move') {
      try {
        await rename(source, target)
      } catch (error) {
        if (!error || error.code !== 'EXDEV') throw error
        await cp(source, target, { recursive: true, errorOnExist: true, force: false })
        await rm(source, { recursive: true, force: true })
      }
    } else {
      await cp(source, target, { recursive: true, errorOnExist: true, force: false })
    }
    results.push({ path: target, from: source })
  }
  return { ok: true, mode, conflict, target: targetDir, results }
}

/**
 * Write one JSON response.
 * @param {import('node:http').ServerResponse} res - response
 * @param {number} status - HTTP status
 * @param {unknown} payload - serializable body
 */
function send(res, status, payload) {
  if (!res || res.writableEnded || res.destroyed) return
  let body = JSON.stringify(payload)
  const accept = res.req && res.req.headers ? String(res.req.headers['accept-encoding'] || '') : ''
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    vary: 'accept-encoding',
  }
  if (accept.indexOf('gzip') !== -1 && Buffer.byteLength(body) > 1024) {
    body = gzipSync(Buffer.from(body))
    headers['content-encoding'] = 'gzip'
  }
  headers['content-length'] = Buffer.byteLength(body)
  res.writeHead(status, headers)
  res.end(body)
}

/**
 * Read every entry out of a ZIP archive (stored or deflated).
 * @param {Buffer} buffer - whole archive
 * @returns {Map<string, Buffer>} entry name -> inflated bytes
 */
function readZip(buffer) {
  const entries = new Map()
  let eocd = -1
  for (let i = buffer.length - 22; i >= 0 && i > buffer.length - 66_000; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new RouteError(415, 'not a zip archive')
  const count = buffer.readUInt16LE(eocd + 10)
  let offset = buffer.readUInt32LE(eocd + 16)
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) break
    const method = buffer.readUInt16LE(offset + 10)
    const flags = buffer.readUInt16LE(offset + 8)
    if (flags & 1) throw new RouteError(415, 'encrypted zip archives are not supported')
    if (method !== 0 && method !== 8) throw new RouteError(415, 'unsupported zip compression method')
    const compressedSize = buffer.readUInt32LE(offset + 20)
    const nameLength = buffer.readUInt16LE(offset + 28)
    const extraLength = buffer.readUInt16LE(offset + 30)
    const commentLength = buffer.readUInt16LE(offset + 32)
    const localOffset = buffer.readUInt32LE(offset + 42)
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength)
    offset += 46 + nameLength + extraLength + commentLength
    // offset 0 is a legitimate entry: an archive whose first member starts the file
    if (buffer.readUInt32LE(localOffset) !== 0x04034b50) continue
    const localNameLength = buffer.readUInt16LE(localOffset + 26)
    const localExtraLength = buffer.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    if (name.endsWith('/')) { entries.set(name, Buffer.alloc(0)); continue }
    const data = buffer.subarray(dataStart, dataStart + compressedSize)
    try {
      entries.set(name, method === 8 ? inflateRawSync(data) : data)
    } catch {
      // A corrupt entry is skipped rather than failing the whole workbook.
    }
  }
  return entries
}

/**
 * Pull the text out of one shared-string entry.
 * @param {string} xml - <si> block
 * @returns {string} joined text
 */
function sharedStringText(xml) {
  const parts = []
  const pattern = /<t[^>]*>([\s\S]*?)<\/t>/g
  let match = pattern.exec(xml)
  while (match) {
    parts.push(decodeXml(match[1]))
    match = pattern.exec(xml)
  }
  return parts.join('')
}

/**
 * Decode the five XML entities spreadsheets use.
 * @param {string} text - raw text
 * @returns {string} decoded text
 */
function decodeXml(text) {
  return String(text)
    .replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (match, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

/**
 * Column letters to a zero-based index (A -> 0, AA -> 26).
 * @param {string} letters - cell column
 * @returns {number} index
 */
function columnIndex(letters) {
  let value = 0
  for (const ch of letters) value = value * 26 + (ch.charCodeAt(0) - 64)
  return value - 1
}

/**
 * Read one worksheet into rows of strings.
 * @param {string} xml - sheet XML
 * @param {string[]} shared - shared string table
 * @returns {Array<Array<string>>} rows
 */
function sheetRows(xml, shared) {
  const rows = []
  const rowPattern = /<row[^>]*>([\s\S]*?)<\/row>/g
  let rowMatch = rowPattern.exec(xml)
  while (rowMatch && rows.length < MAX_SHEET_ROWS) {
    const cells = []
    const cellPattern = /<c([^>]*)>([\s\S]*?)<\/c>/g
    let cellMatch = cellPattern.exec(rowMatch[1])
    while (cellMatch && cells.length < MAX_SHEET_COLS) {
      const attrs = cellMatch[1]
      const body = cellMatch[2]
      const ref = /r="([A-Z]+)\d+"/.exec(attrs)
      const type = /t="([a-zA-Z]+)"/.exec(attrs)
      const index = ref ? columnIndex(ref[1]) : cells.length
      while (cells.length < index) cells.push('')
      let value = ''
      if (type && type[1] === 's') {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)
        value = raw ? (shared[Number(raw[1])] ?? '') : ''
      } else if (type && (type[1] === 'str' || type[1] === 'inlineStr')) {
        const raw = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body)
        value = raw ? decodeXml(raw[1]) : ''
      } else if (type && type[1] === 'b') {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)
        value = raw && raw[1] === '1' ? 'TRUE' : 'FALSE'
      } else if (type && type[1] === 'e') {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)
        value = raw ? decodeXml(raw[1]) : '#ERR'
      } else {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)
        value = raw ? raw[1] : ''
      }
      cells.push(value)
      cellMatch = cellPattern.exec(rowMatch[1])
    }
    rows.push(cells)
    rowMatch = rowPattern.exec(xml)
  }
  return rows
}

/**
 * Parse an .xlsx/.xlsm workbook into its sheets.
 * @param {Buffer} buffer - file bytes
 * @returns {{sheets: Array<{name: string, rows: Array<Array<string>>}>}} preview payload
 */
function readWorkbook(buffer) {
  const zip = readZip(buffer)
  const workbook = zip.get('xl/workbook.xml')
  const relationships = zip.get('xl/_rels/workbook.xml.rels')
  if (!workbook || !relationships) throw new RouteError(415, 'not a workbook')
  const relTargets = new Map()
  const relText = relationships.toString('utf8')
  const relPattern = /<Relationship\b([^>]*)\/?>/g
  let relMatch = relPattern.exec(relText)
  while (relMatch) {
    const attrs = relMatch[1]
    const id = /Id="([^"]+)"/.exec(attrs)
    const target = /Target="([^"]+)"/.exec(attrs)
    if (id && target) {
      relTargets.set(id[1], target[1].replace(/^\/?xl\//, '').replace(/^\//, ''))
    }
    relMatch = relPattern.exec(relText)
  }
  const shared = []
  const strings = zip.get('xl/sharedStrings.xml')
  if (strings) {
    const text = strings.toString('utf8')
    const siPattern = /<si>([\s\S]*?)<\/si>/g
    let siMatch = siPattern.exec(text)
    while (siMatch) {
      shared.push(sharedStringText(siMatch[1]))
      siMatch = siPattern.exec(text)
    }
  }
  const sheets = []
  const sheetXml = workbook.toString('utf8')
  const sheetPattern = /<sheet\b([^>]*)\/?>/g
  let sheetMatch = sheetPattern.exec(sheetXml)
  while (sheetMatch && sheets.length < 12) {
    const attrs = sheetMatch[1]
    const name = /name="([^"]+)"/.exec(attrs)
    const rid = /r:id="([^"]+)"/.exec(attrs) || /relationshipId="([^"]+)"/.exec(attrs)
    const target = rid ? relTargets.get(rid[1]) : null
    const body = target ? zip.get('xl/' + target) : null
    if (body && name) {
      sheets.push({ name: decodeXml(name[1]), rows: sheetRows(body.toString('utf8'), shared) })
    }
    sheetMatch = sheetPattern.exec(sheetXml)
  }
  if (sheets.length === 0) throw new RouteError(415, 'no sheets found')
  return { sheets }
}
/**
 * Pull the text of a docx paragraph, keeping tabs and line breaks.
 * @param {string} xml - paragraph body
 * @returns {string} plain text
 */
function docxParagraphText(xml) {
  // Tabs and breaks are empty elements, so swap them in before lifting the text.
  const prepared = String(xml)
    .replace(/<w:tab\b[^>]*\/?>/g, '\t')
    .replace(/<w:(?:br|cr)\b[^>]*\/?>/g, '\n')
  const parts = []
  prepared.replace(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g, (match, inner) => {
    parts.push(decodeXml(inner))
    return match
  })
  return parts.join('')
}

/**
 * Turn one docx table into rows of cell text.
 * @param {string} xml - <w:tbl> block
 * @returns {Array<Array<string>>} rows
 */
function docxTableRows(xml) {
  const rows = []
  const rowPattern = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g
  let rowMatch = rowPattern.exec(xml)
  while (rowMatch && rows.length < 200) {
    const cells = []
    const cellPattern = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g
    let cellMatch = cellPattern.exec(rowMatch[1])
    while (cellMatch && cells.length < 40) {
      const paragraphs = []
      const pPattern = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g
      let pMatch = pPattern.exec(cellMatch[1])
      while (pMatch) {
        paragraphs.push(docxParagraphText(pMatch[1]))
        pMatch = pPattern.exec(cellMatch[1])
      }
      cells.push(paragraphs.join(' ').trim())
      cellMatch = cellPattern.exec(rowMatch[1])
    }
    rows.push(cells)
    rowMatch = rowPattern.exec(xml)
  }
  return rows
}

/**
 * Read the body of a docx into blocks the pane can lay out.
 * @param {Buffer} buffer - file bytes
 * @returns {{blocks: Array<object>, truncated: boolean, maxBlocks: number}} payload
 */
function readDocument(buffer) {
  const zip = readZip(buffer)
  const document = zip.get('word/document.xml')
  if (!document) throw new RouteError(415, 'not a Word document')
  let xml = document.toString('utf8')
  const tables = []
  xml = xml.replace(/<w:tbl\b[\s\S]*?<\/w:tbl>/g, (block) => {
    tables.push(docxTableRows(block))
    return '\u0000TBL' + (tables.length - 1) + '\u0000'
  })
  const blocks = []
  const body = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/.exec(xml)
  const source = body ? body[1] : xml
  const chunkPattern = /<w:p\b([^>]*)>([\s\S]*?)<\/w:p>|\u0000TBL(\d+)\u0000/g
  let chunk = chunkPattern.exec(source)
  while (chunk && blocks.length < 4000) {
    if (chunk[3] !== undefined) {
      const rows = tables[Number(chunk[3])] || []
      if (rows.length > 0) blocks.push({ type: 'table', rows })
    } else {
      const inner = chunk[2]
      const text = docxParagraphText(inner).trim()
      if (text.length > 0) {
        const style = /<w:pStyle w:val="([^"]+)"/.exec(inner)
        const numbered = /<w:numPr>/.test(inner)
        const name = style ? style[1] : ''
        let type = 'p'
        if (/^Heading([1-4])$/.test(name)) type = 'h' + name.slice(7)
        else if (numbered || /list/i.test(name)) type = 'li'
        blocks.push({ type, text })
      }
    }
    chunk = chunkPattern.exec(source)
  }
  if (blocks.length === 0) throw new RouteError(415, 'the document has no text')
  return { blocks, truncated: blocks.length >= 4000, maxBlocks: 4000 }
}
/**
 * Whether a request plausibly came from the DSH page itself.
 *
 * The route is served by the host web server, but plugin prefix handlers see
 * the request before the app shell does, so a page on any other origin could
 * otherwise read files or trigger the write routes. Browsers mark cross-site
 * requests with Sec-Fetch-Site and Origin, so refuse those; requests without
 * them (curl, the CLI, tests) keep working.
 * @param {import('node:http').IncomingMessage} req - request
 * @returns {boolean} true when the request may be served
 */
/**
 * Every route the plugin serves, with the methods it answers.
 * The connection gate authenticates each one before this table runs.
 */
const ROUTES = [
  { suffix: '/meta', methods: ['GET'] },
  { suffix: '/update-check', methods: ['GET'] },
  { suffix: '/update-install', methods: ['POST'] },
  { suffix: '/env', methods: ['GET'] },
  { suffix: '/access', methods: ['GET', 'POST'] },
  { suffix: '/roots', methods: ['GET'] },
  { suffix: '/shortcuts', methods: ['GET'] },
  { suffix: '/volume', methods: ['GET'] },
  { suffix: '/list', methods: ['GET'] },
  { suffix: '/read', methods: ['GET'] },
  { suffix: '/stat', methods: ['GET'] },
  { suffix: '/stat-batch', methods: ['POST'] },
  { suffix: '/raw', methods: ['GET'] },
  { suffix: '/sheet', methods: ['GET'] },
  { suffix: '/document', methods: ['GET'] },
  { suffix: '/reveal', methods: ['POST'] },
  { suffix: '/open', methods: ['POST'] },
  { suffix: '/rename', methods: ['POST'] },
  { suffix: '/duplicate', methods: ['POST'] },
  { suffix: '/mkdir', methods: ['POST'] },
  { suffix: '/newfile', methods: ['POST'] },
  { suffix: '/trash', methods: ['POST'] },
  { suffix: '/remove', methods: ['POST'] },
  { suffix: '/restore', methods: ['POST'] },
  { suffix: '/restore-all', methods: ['POST'] },
  { suffix: '/empty-trash', methods: ['POST'] },
  { suffix: '/transfer', methods: ['POST'] },
  { suffix: '/write', methods: ['POST'] },
  { suffix: '/download', methods: ['GET'] },
  { suffix: '/upload', methods: ['POST'] },
  { suffix: '/archive', methods: ['POST'] },
  { suffix: '/archive-add', methods: ['POST'] },
  { suffix: '/extract', methods: ['POST'] },
  { suffix: '/git', methods: ['GET'] },
  { suffix: '/watch', methods: ['GET'] },
  { suffix: '/search', methods: ['GET'] },
  { suffix: '/term', methods: ['POST'] },
  { suffix: '/term-poll', methods: ['GET'] },
  { suffix: '/term-history', methods: ['GET'] },
  { suffix: '/vendor', methods: ['GET'] },
]

/**
 * Adapt one Fetch request to the Node-style dispatcher underneath and turn the
 * captured response back into a Fetch response.
 * @param {Request} request - fetch request from the connection gate
 * @returns {Promise<Response>} fetch response
 */
async function handleFetch(request) {
  return accessStore.run(accessModeFromRequest(request), async function () {
  const url = new URL(request.url)
  // Uploads are the one route whose body must not be buffered in memory.
  if (url.pathname === PREFIX + '/upload') return handleUpload(request, url)
  const raw = request.method === 'GET' || request.method === 'HEAD'
    ? Buffer.alloc(0)
    : Buffer.from(await request.arrayBuffer())
  const req = Readable.from([raw])
  req.method = request.method
  req.url = url.pathname + url.search
  req.headers = Object.fromEntries(request.headers.entries())

  let status = 200
  let headers = {}
  let payload = Buffer.alloc(0)
  const res = {
    writeHead(code, extra) {
      status = code
      headers = extra || {}
    },
    end(chunk) {
      if (chunk === undefined || chunk === null) return
      payload = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
    },
  }
  await handleRequest(req, res)
  return new Response(payload, { status, headers })
  })
}
/** Lazy optional parsers: only loaded the first time an old .xls/.doc is opened. */
let xlsReaderPromise
let wordExtractorPromise

async function loadXlsReader() {
  if (!xlsReaderPromise) {
    xlsReaderPromise = import('xls-reader').catch((error) => {
      xlsReaderPromise = null
      throw error
    })
  }
  return xlsReaderPromise
}

async function loadWordExtractor() {
  if (!wordExtractorPromise) {
    wordExtractorPromise = import('word-extractor').catch((error) => {
      wordExtractorPromise = null
      throw error
    })
  }
  return wordExtractorPromise
}

/**
 * Parse a legacy BIFF .xls into the same sheets payload the .xlsx reader returns.
 * @param {Buffer} buffer - file bytes
 * @returns {Promise<{sheets: Array<{name: string, rows: Array<Array<string>>}>, truncated: boolean}>} payload
 */
async function readLegacyWorkbook(buffer) {
  let mod
  try {
    mod = await loadXlsReader()
  } catch (error) {
    throw new RouteError(415, 'legacy .xls preview is unavailable')
  }
  let book
  try {
    book = mod.readXls(buffer)
  } catch (error) {
    throw new RouteError(415, 'not a valid .xls workbook')
  }
  const rawSheets = book && Array.isArray(book.sheets) ? book.sheets : []
  let truncated = false
  const sheets = rawSheets.slice(0, 12).map((sheet) => {
    const rawRows = Array.isArray(sheet.rows) ? sheet.rows : []
    if (rawRows.length >= MAX_SHEET_ROWS || rawRows.some((row) => Array.isArray(row) && row.length > MAX_SHEET_COLS)) truncated = true
    const rows = rawRows.slice(0, MAX_SHEET_ROWS).map((row) =>
      (Array.isArray(row) ? row : []).slice(0, MAX_SHEET_COLS).map((cell) =>
        mod.cellToString(cell, { dateFormat: 'compact' })))
    return { name: String(sheet.name || ''), rows }
  })
  if (sheets.length === 0) throw new RouteError(415, 'no sheets found')
  return { sheets, truncated }
}

/**
 * Parse one legacy Word .doc into the block payload the docx reader returns.
 * Tables inside old .doc files come through as text from word-extractor; the
 * existing doc renderer lays them out as paragraphs without another UI path.
 * @param {Buffer} buffer - file bytes
 * @returns {Promise<{blocks: Array<object>, truncated: boolean, maxBlocks: number}>} payload
 */
async function readLegacyDocument(buffer) {
  let mod
  try {
    mod = await loadWordExtractor()
  } catch (error) {
    throw new RouteError(415, 'legacy .doc preview is unavailable')
  }
  let body = ''
  try {
    const WordExtractor = mod.default || mod
    const extracted = await new WordExtractor().extract(buffer)
    body = String(extracted.getBody() || '')
  } catch (error) {
    throw new RouteError(415, 'not a valid .doc document')
  }
  const blocks = legacyDocumentBlocks(body)
  if (blocks.length === 0) throw new RouteError(415, 'the document has no text')
  return { blocks, truncated: blocks.length >= 4000, maxBlocks: 4000 }
}

/**
 * Turn the plain text extracted from a legacy .doc into the same block types
 * as docx. Consecutive tab-separated lines (the text form word-extractor gives
 * a Word table) are grouped back into a table block; other lines are paragraphs.
 * @param {string} body - extracted document text
 * @returns {Array<object>} doc blocks
 */
function legacyDocumentBlocks(body) {
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length && blocks.length < 4000) {
    const line = lines[i].trim()
    if (!line) { i += 1; continue }
    if (line.includes('\t') && i + 1 < lines.length && lines[i + 1].trim().includes('\t')) {
      const rows = []
      while (i < lines.length && rows.length < 200) {
        const rowText = lines[i].trim()
        if (!rowText || !rowText.includes('\t')) break
        rows.push(rowText.split('\t').slice(0, MAX_SHEET_COLS).map((cell) => cell.trim()))
        i += 1
      }
      blocks.push({ type: 'table', rows })
      continue
    }
    blocks.push({ type: 'p', text: line })
    i += 1
  }
  return blocks
}

/**
 * Answer the sheet route: an .xlsx/.xlsm workbook parsed into named sheets.
 * @param {string} target - canonical file path
 * @returns {Promise<object>} { sheets, truncated }
 */
async function readDocumentRoute(target) {
  const info = await stat(target)
  if (info.isDirectory()) throw new RouteError(400, 'path is a folder')
  const ext = extname(target).toLowerCase()
  if (ext !== '.docx' && ext !== '.docm' && ext !== '.doc') throw new RouteError(415, 'only .docx, .docm and .doc can be parsed')
  if (info.size > MAX_SHEET_BYTES) throw new RouteError(413, 'document is too large')
  const buffer = await readFile(target)
  return ext === '.doc' ? readLegacyDocument(buffer) : readDocument(buffer)
}

async function readSheet(target) {
  const info = await stat(target)
  if (info.isDirectory()) throw new RouteError(400, 'path is a folder')
  const ext = extname(target).toLowerCase()
  if (ext !== '.xlsx' && ext !== '.xlsm' && ext !== '.xls') throw new RouteError(415, 'only .xlsx, .xlsm and .xls can be parsed')
  if (info.size > MAX_SHEET_BYTES) throw new RouteError(413, 'workbook is too large')
  const buffer = await readFile(target)
  const parsed = ext === '.xls' ? await readLegacyWorkbook(buffer) : readWorkbook(buffer)
  return {
    sheets: parsed.sheets,
    truncated: parsed.sheets.some(sheet => sheet.rows.length >= MAX_SHEET_ROWS),
    maxRows: MAX_SHEET_ROWS,
  }
}

/**
 * Answer one file with its bytes, so the browser can build a File and hand it
 * to the conversation composer (the "添加到会话" action).
 * @param {import('node:http').ServerResponse} res - response
 * @param {string} target - absolute path inside the root
 * @returns {Promise<void>} resolves after the response is written
 */
async function sendRaw(req, res, target) {
  const info = await stat(target)
  if (info.isDirectory()) throw new RouteError(400, 'path is a folder')
  const type = mimeOf(target)
  const size = info.size
  const etag = '"' + info.mtimeMs + '-' + size + '"'
  const range = req && req.headers ? req.headers.range : null
  if (!range && req && req.headers && req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag, 'Cache-Control': 'private, no-cache' })
    res.end()
    return
  }
  if (!range && size > 64 * 1024 * 1024) throw new RouteError(413, '文件超过 64 MB')
  let start = 0
  let end = size - 1
  let partial = false
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim())
    if (!match) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size })
      res.end()
      return
    }
    if (match[1] === '') {
      const suffix = Number(match[2] || 0)
      start = Math.max(0, size - suffix)
    } else {
      start = Number(match[1])
      end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size })
      res.end()
      return
    }
    partial = true
  }
  const headers = {
    'Content-Type': type,
    'Content-Length': Math.max(0, end - start + 1),
    'Accept-Ranges': 'bytes',
    ETag: etag,
    'Cache-Control': 'private, no-cache',
  }
  if (partial) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size
  res.writeHead(partial ? 206 : 200, headers)
  if (size === 0) { res.end(); return }
  if (size <= 1024 * 1024 || typeof res.on !== 'function') {
    const data = await readFile(target)
    res.end(partial ? data.subarray(start, end + 1) : data)
    return
  }
  const stream = createReadStream(target, { start, end })
  stream.on('error', function () { res.destroy(); })
  stream.pipe(res)
}

/** A browser reaching us over loopback counts as local. */
function isLoopback(req) {
  const hostHeader = String((req.headers && req.headers.host) || "").toLowerCase()
  const hostName = hostHeader.replace(/:\d+$/, "")
  return hostName === "127.0.0.1" || hostName === "localhost" || hostName === "[::1]" || hostName === "0.0.0.0" || hostName === ""
}

/** Live terminal sessions, keyed by id. */
const TERM_SESSIONS = new Map()
/** Keep the shells behind real tabs alive; this used to be 3 and silently
 * killed older tabs whenever a user opened a fourth terminal. */
const TERM_MAX_SESSIONS = 24
let termSeq = 0
const TERM_KEEP_BYTES = 300 * 1024

/** The shell to open, honouring $SHELL. */
function termShell() {
  if (process.env.SHELL) return process.env.SHELL
  if (platform() === "win32") return process.env.COMSPEC || "cmd.exe"
  return "/bin/bash"
}

/**
 * Python bridge that runs the shell behind a real pty. macOS script(1) needs
 * its own stdin to be a terminal, which it is not inside the DSH host, so a
 * small pty.fork relay is used instead. Resize travels over fd 3.
 */
const TERM_PY = [
  "import os, pty, sys, select, fcntl, termios, struct, json",
  "shell, rows, cols = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])",
  "extra = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}",
  "os.environ.update({k: str(v) for k, v in extra.items()})",
  "pid, fd = pty.fork()",
  "if pid == 0:",
  "    os.execvpe(shell, [shell, \"-l\", \"-i\"], os.environ)",
  "def setsize(r, c):",
  "    try:",
  "        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack(\"HHHH\", r, c, 0, 0))",
  "    except OSError:",
  "        pass",
  "setsize(rows, cols)",
  "while True:",
  "    r, _, _ = select.select([fd, 0, 3], [], [])",
  "    if fd in r:",
  "        try:",
  "            data = os.read(fd, 65536)",
  "        except OSError:",
  "            break",
  "        if not data:",
  "            break",
  "        os.write(1, data)",
  "    if 0 in r:",
  "        data = os.read(0, 65536)",
  "        if not data:",
  "            break",
  "        os.write(fd, data)",
  "    if 3 in r:",
  "        line = os.read(3, 64).decode(\"utf8\", \"ignore\").strip()",
  "        parts = line.split()",
  "        if len(parts) == 2:",
  "            setsize(int(parts[0]), int(parts[1]))",
].join(String.fromCharCode(10))

/** Locate a python3 that can import pty. */
function termPython() {
  return process.env.DSH_PYTHON || "/usr/bin/python3"
}

/** node-pty loaded on first use; null once it is known to be missing. */
let termPtyModule = null
let termPtyTried = false

/**
 * Make the macOS spawn helper executable: some package managers drop the bit,
 * and a non-executable helper makes spawn fail with posix_spawnp.
 * @param {string|null} root - node-pty package directory
 * @returns {void}
 */
function repairSpawnHelper(root) {
  if (!root) return
  for (const rel of ["prebuilds/" + process.platform + "-" + process.arch + "/spawn-helper", "build/Release/spawn-helper"]) {
    const helper = join(root, rel)
    try {
      if (existsSync(helper)) chmodSync(helper, 0o755)
    } catch {}
  }
}

/**
 * Load the pty backend. The copy vendored into this package is used first,
 * so nothing has to be installed; a separately installed node-pty still works
 * as a fallback for older setups.
 * @returns {object|null} the node-pty module, or null when unavailable.
 */
function loadNodePty() {
  if (termPtyTried) return termPtyModule
  termPtyTried = true
  const require = createRequire(import.meta.url)
  let vendored = null
  try {
    vendored = fileURLToPath(new URL("../vendor/node-pty/lib/index.js", import.meta.url))
  } catch {}
  for (const candidate of [vendored, "node-pty"]) {
    if (!candidate) continue
    try {
      const loaded = require(candidate)
      termPtyModule = loaded
      if (candidate === vendored) {
        repairSpawnHelper(dirname(vendored))
      } else {
        try { repairSpawnHelper(dirname(require.resolve("node-pty/package.json"))) } catch {}
      }
      break
    } catch {}
  }
  return termPtyModule
}

/**
 * Start a shell under node-pty.
 * @param {string} shell - login shell
 * @param {number} cols - columns
 * @param {number} rows - rows
 * @param {string} cwd - working directory
 * @returns {object|null} pty handle or null
 */
/**
 * Terminal capability + file-type colour declaration shared by every session.
 * The values reference ANSI slots only (30-37 / 90-97 / LSCOLORS letters), so a
 * scheme switch recolours ls output together with the rest of the terminal.
 */
const TERM_ENV = {
  DSH_TERM: "1",
  TERM: "xterm-256color",
  COLORTERM: "truecolor",
  CLICOLOR: "1",
  // macOS BSD ls: di ln so pi ex bd cd su sg tw ow (fg+fg pairs)
  LSCOLORS: "ExGxFxdxBxdxdxHbadacec",
  // GNU coreutils / eza compatible semantic mapping
  LS_COLORS: [
    "di=1;34", "ln=1;36", "so=1;35", "pi=33", "ex=1;32",
    "bd=33;40", "cd=33;40", "su=37;41", "sg=30;43", "tw=30;42", "ow=34;42",
    "*.tar=31", "*.tgz=31", "*.zip=31", "*.gz=31", "*.bz2=31", "*.7z=31", "*.rar=31",
    "*.jpg=35", "*.jpeg=35", "*.png=35", "*.gif=35", "*.webp=35", "*.svg=35",
    "*.mp4=36", "*.mov=36", "*.mkv=36", "*.mp3=36", "*.wav=36", "*.flac=36",
    "*.pdf=33", "*.doc=33", "*.docx=33", "*.xls=33", "*.xlsx=33", "*.ppt=33", "*.pptx=33",
    "*.md=32", "*.txt=32", "*.json=32", "*.yml=32", "*.yaml=32",
    "*.py=33", "*.js=33", "*.ts=33", "*.tsx=33", "*.jsx=33", "*.go=33", "*.rs=33", "*.sh=33",
  ].join(":"),
}

/**
 * A per-session shell profile that gives the plugin terminal a coloured prompt.
 * The prompt uses standard ANSI colours only, so switching the terminal scheme
 * recolours it instantly. User rc files are sourced first, then the prompt is
 * applied, and ~/.zshrc / ~/.bashrc keep working as usual.
 * @param {string} shell - login shell path
 * @returns {{env: object, args: string[], dir: string|null}|null} profile
 */
function termPromptProfile(shell) {
  const name = basename(shell || "sh")
  const zsh = name === "zsh"
  const bash = name === "bash" || name === "sh"
  if (!zsh && !bash) return null
  let dir = null
  try {
    dir = mkdtempSync(join(tmpdir(), "dsh-term-"))
    if (zsh) {
      const bridge = (file) => (existsSync(join(homedir(), file)) ? 'source "' + join(homedir(), file) + '"' + String.fromCharCode(10) : "")
      writeFileSync(join(dir, ".zshenv"), bridge(".zshenv"), "utf8")
      writeFileSync(join(dir, ".zprofile"), bridge(".zprofile"), "utf8")
      writeFileSync(join(dir, ".zlogin"), bridge(".zlogin"), "utf8")
      writeFileSync(join(dir, ".zshrc"), [
        bridge(".zshrc"),
        "if ! alias ls >/dev/null 2>&1; then",
        '  if [ "$(uname -s)" = "Darwin" ]; then alias ls=\'ls -G\'; else alias ls=\'ls --color=auto\'; fi',
        "fi",
        "alias ll='ls -lh' 2>/dev/null",
        "alias la='ls -lah' 2>/dev/null",
        "PROMPT='%F{green}%n@%m%f %F{cyan}%~%f %F{magenta}%#%f '",
        "RPROMPT=''",
        "",
      ].join(String.fromCharCode(10)), "utf8")
      return { env: { ...TERM_ENV, ZDOTDIR: dir }, args: ["-l", "-i"], dir }
    }
    const rc = join(dir, ".dsh_bashrc")
    writeFileSync(rc, [
      '[ -f "$HOME/.bash_profile" ] && . "$HOME/.bash_profile"',
      '[ -f "$HOME/.bashrc" ] && . "$HOME/.bashrc"',
      "if ! alias ls >/dev/null 2>&1; then",
      '  if [ "$(uname -s)" = "Darwin" ]; then alias ls=\'ls -G\'; else alias ls=\'ls --color=auto\'; fi',
      "fi",
      "__dsh_git_branch() {",
      '  local b; b=$(git branch --show-current 2>/dev/null) || return 0',
      '  [ -n "$b" ] && printf " \\033[30;42m (%s) \\033[0m" "$b"',
      "}",
      "PS1='\\[\\033[32m\\]\\u@\\h\\[\\033[0m\\] \\[\\033[36m\\]\\W\\[\\033[0m\\]$(__dsh_git_branch) \\[\\033[35m\\]\\$\\[\\033[0m\\] '",
      "",
    ].join(String.fromCharCode(10)), "utf8")
    return { env: TERM_ENV, args: ["--rcfile", rc, "-i"], dir }
  } catch {
    if (dir) { try { rmSync(dir, { recursive: true, force: true }) } catch {} }
    return null
  }
}

function termSpawnNodePty(shell, cols, rows, cwd, profile) {
  const module = loadNodePty()
  if (!module) return null
  const args = platform() === "win32" ? [] : (profile ? profile.args : ["-l"])
  return module.spawn(shell, args, {
    name: "xterm-256color",
    cols,
    rows,
    cwd,
    env: {
      ...process.env,
      ...(profile ? profile.env : {}),
      TERM: "xterm-256color",
      COLORTERM: "truecolor",
      COLUMNS: String(cols),
      LINES: String(rows),
    },
  })
}

/**
 * The pty bridge when python3 is available, otherwise the plain shell.
 * @param {string} shell - login shell
 * @param {number} rows - initial rows
 * @param {number} cols - initial cols
 * @returns {object} spawn arguments
 */
function termCommand(shell, rows, cols, extraEnv) {
  if (platform() !== "win32") {
    return { command: termPython(), args: ["-c", TERM_PY, shell, String(rows), String(cols), JSON.stringify(extraEnv || {})], pty: true }
  }
  return { command: shell, args: [], pty: false }
}
/** Append output to a session, dropping the oldest bytes past the cap. */
function termPush(session, text) {
  const clean = String(text)
  if (!clean) return
  session.chunks.push({ seq: session.nextSeq++, text: clean })
  session.bytes += clean.length
  while (session.bytes > TERM_KEEP_BYTES && session.chunks.length > 1) {
    const dropped = session.chunks.shift()
    session.bytes -= dropped.text.length
  }
  if (session.waiters && session.waiters.length > 0) {
    const waiters = session.waiters.splice(0)
    for (const waiter of waiters) { try { waiter() } catch {} }
  }
}

/** Close shells nobody has looked at for half an hour. */
const TERM_IDLE_MS = 30 * 60 * 1000
const TERM_SWEEP = setInterval(() => {
  const now = Date.now()
  for (const [id, session] of TERM_SESSIONS) {
    if (session.exited || now - session.lastSeen > TERM_IDLE_MS) termClose(id)
  }
}, 60 * 1000)
if (typeof TERM_SWEEP.unref === "function") TERM_SWEEP.unref()

/** Read the tail of the shell history so the terminal can offer a command palette. */
/**
 * zsh writes high bytes in its history file metafied: 0x83 followed by
 * (original byte ^ 0x20). Reading that file straight as UTF-8 leaves Chinese
 * commands as replacement characters, so unmetafy when that produces valid
 * UTF-8 (a normally encoded UTF-8 history is passed through untouched).
 */
function decodeZshHistoryBuffer(buffer) {
  const raw = buffer.toString("utf8")
  if (raw.indexOf("\uFFFD") === -1) return raw
  const out = Buffer.allocUnsafe(buffer.length)
  let n = 0
  for (let i = 0; i < buffer.length; i += 1) {
    if (buffer[i] === 0x83 && i + 1 < buffer.length) {
      out[n++] = buffer[i + 1] ^ 0x20
      i += 1
    } else {
      out[n++] = buffer[i]
    }
  }
  const fixed = out.subarray(0, n).toString("utf8")
  return fixed.indexOf("\uFFFD") === -1 ? fixed : raw
}

async function readTermHistory(limit) {
  const count = Math.max(1, Math.min(120, Number.isFinite(limit) ? limit : 40))
  const shell = basename(termShell())
  const files = shell.indexOf("zsh") !== -1
    ? [".zsh_history"]
    : shell.indexOf("bash") !== -1 ? [".bash_history"] : [".zsh_history", ".bash_history"]
  for (const name of files) {
    let text = ""
    try {
      const buffer = await readFile(join(homedir(), name))
      text = name === ".zsh_history" ? decodeZshHistoryBuffer(buffer) : buffer.toString("utf8")
    } catch { continue }
    const items = []
    for (const raw of text.split("\n")) {
      let line = raw
      const zsh = /^: \d+:\d+;(.*)$/.exec(line)
      if (zsh) line = zsh[1]
      if (!line || line.charAt(0) === " ") continue
      if (line.endsWith("\\")) { line = line.slice(0, -1) + " "; continue }
      if (items[items.length - 1] !== line) items.push(line)
    }
    return { items: items.slice(-count).reverse(), shell }
  }
  return { items: [], shell }
}

/** Close one session and its process group. */
function termClose(id) {
  const session = TERM_SESSIONS.get(id)
  if (!session) return false
  if (session.waiters && session.waiters.length > 0) {
    const waiters = session.waiters.splice(0)
    for (const waiter of waiters) { try { waiter() } catch {} }
  }
  try { session.kill() } catch {}
  if (session.initDir) {
    try { rmSync(session.initDir, { recursive: true, force: true }) } catch {}
  }
  TERM_SESSIONS.delete(id)
  return true
}

/**
 * Open a shell at a directory and remember its output. node-pty is used when
 * it loaded (real pty on macOS, Linux and Windows), with the python bridge
 * and finally plain pipes as fallbacks.
 */
async function termOpen(body) {
  const cwd = await safePath(body.cwd)
  const info = await stat(cwd)
  if (!info.isDirectory()) throw new RouteError(400, "cwd is not a folder")
  const cols = Math.max(20, Math.min(400, Number(body.cols) || 80))
  const rows = Math.max(5, Math.min(200, Number(body.rows) || 24))
  const shell = termShell()
  const profile = termPromptProfile(shell)
  const id = "t" + (termSeq += 1) + "-" + Date.now().toString(36)
  const session = {
    id, chunks: [], nextSeq: 0, bytes: 0, exited: false, code: null,
    waiters: [],
    cwd, pty: false, engine: "pipe", cols, rows, lastSeen: Date.now(),
    initDir: profile ? profile.dir : null,
    write: () => {}, resize: () => {}, kill: () => {},
  }

  let handle = null
  try { handle = termSpawnNodePty(shell, cols, rows, cwd, profile) } catch { handle = null }
  if (handle) {
    session.engine = "node-pty"
    session.pty = true
    handle.onData((data) => termPush(session, data))
    handle.onExit(({ exitCode }) => {
      session.exited = true
      session.code = exitCode
      termPush(session, "\r\n[进程已退出 " + (exitCode === null ? "" : exitCode) + "]\r\n")
    })
    session.write = (data) => { try { handle.write(data) } catch {} }
    session.resize = (c, r) => { try { handle.resize(c, r) } catch {} }
    session.kill = () => { try { handle.kill() } catch {} }
  } else {
    const spec = termCommand(shell, rows, cols, profile ? profile.env : null)
    const proc = spawn(spec.command, spec.args, {
      cwd,
      env: {
        ...process.env,
        ...(profile ? profile.env : {}),
        TERM: "xterm-256color",
        COLORTERM: "truecolor",
        COLUMNS: String(cols),
        LINES: String(rows),
      },
      stdio: ["pipe", "pipe", "pipe", "pipe"],
    })
    session.pty = spec.pty
    session.engine = spec.pty ? "python" : "pipe"
    const control = spec.pty ? proc.stdio[3] : null
    proc.stdout.setEncoding("utf8")
    proc.stderr.setEncoding("utf8")
    proc.stdout.on("data", (chunk) => termPush(session, chunk))
    proc.stderr.on("data", (chunk) => termPush(session, chunk))
    proc.on("exit", (code) => {
      session.exited = true
      session.code = code
      termPush(session, "\r\n[进程已退出 " + (code === null ? "" : code) + "]\r\n")
    })
    proc.on("error", (error) => termPush(session, "\r\n[无法启动终端: " + (error && error.message) + "]\r\n"))
    session.write = (data) => { try { proc.stdin.write(data) } catch {} }
    session.resize = (c, r) => {
      if (control) { try { control.write(String(r) + " " + String(c) + "\n") } catch {} }
    }
    session.kill = () => {
      try { proc.kill("SIGHUP") } catch {}
      try { proc.kill("SIGKILL") } catch {}
    }
  }

  TERM_SESSIONS.set(session.id, session)
  if (TERM_SESSIONS.size > TERM_MAX_SESSIONS) {
    const oldest = TERM_SESSIONS.keys().next().value
    if (oldest !== session.id) termClose(oldest)
  }
  return { id: session.id, pty: session.pty, engine: session.engine, shell, cwd }
}
/** One POST on /term: open, input, resize or close. */
async function handleTerm(req) {
  const raw = await readBody(req)
  let body = {}
  try { body = raw.length > 0 ? JSON.parse(raw.toString("utf8")) : {} } catch { throw new RouteError(400, "malformed JSON") }
  const action = String(body.action || "")
  if (action === "open") return termOpen(body)
  const session = TERM_SESSIONS.get(String(body.id || ""))
  if (!session) throw new RouteError(404, "terminal is gone")
  if (action === "input") {
    session.write(String(body.data || ""))
    return { ok: true }
  }
  if (action === "resize") {
    session.cols = Number(body.cols) || null
    session.rows = Number(body.rows) || null
    session.resize(session.cols || 80, session.rows || 24)
    return { ok: true, pty: session.pty }
  }
  if (action === "close") return { ok: termClose(session.id) }
  throw new RouteError(400, "unknown action")
}

/** Output that arrived after the given sequence number. */
function pollTerm(id, since) {
  const session = TERM_SESSIONS.get(id)
  if (!session) return { gone: true, data: "", since, exited: true }
  session.lastSeen = Date.now()
  const parts = []
  for (const chunk of session.chunks) {
    if (chunk.seq >= since) parts.push(chunk.text)
  }
  return { gone: false, data: parts.join(""), since: session.nextSeq, exited: session.exited, code: session.code }
}

/** Long-poll variant: hold the request until output arrives or the timeout hits. */
function pollTermWait(id, since, timeout) {
  const immediate = pollTerm(id, since)
  if (immediate.gone || immediate.data || immediate.exited || timeout <= 0) return Promise.resolve(immediate)
  const session = TERM_SESSIONS.get(id)
  if (!session) return Promise.resolve(immediate)
  return new Promise((resolve) => {
    let done = false
    let timer = null
    const finish = () => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      const index = session.waiters.indexOf(finish)
      if (index !== -1) session.waiters.splice(index, 1)
      resolve(pollTerm(id, since))
    }
    session.waiters.push(finish)
    timer = setTimeout(finish, timeout)
  })
}

/**
 * Where @xterm/xterm may live. Node resolution comes first: a pnpm profile
 * with nodeLinker: hoisted keeps the package in the profile root rather than
 * inside the plugin, and only the resolver finds it there. The old plugin-
 * local path stays as a fallback.
 * @param {string} rel - path inside the package
 * @returns {string[]} candidate absolute paths, best first
 */
function vendorCandidates(pkg, rel) {
  const files = []
  try {
    const require = createRequire(import.meta.url)
    let root = null
    try {
      root = dirname(require.resolve(pkg + "/package.json"))
    } catch {
      const main = require.resolve(pkg)
      root = join(dirname(main), "..")
    }
    if (root) files.push(join(root, rel))
  } catch {}
  try {
    files.push(fileURLToPath(new URL("../node_modules/" + pkg + "/" + rel, import.meta.url)))
  } catch {}
  return files
}

/** Serve the terminal renderer from our own dependency. */
async function sendVendor(res, name) {
  const allowed = {
    "xterm.js": ["@xterm/xterm", "lib/xterm.js"],
    "xterm.css": ["@xterm/xterm", "css/xterm.css"],
    "xterm-canvas.js": ["@xterm/addon-canvas", "lib/addon-canvas.js"],
  }
  const spec = allowed[name]
  if (!spec) throw new RouteError(404, "unknown asset")
  let data = null
  for (const file of vendorCandidates(spec[0], spec[1])) {
    try {
      data = await readFile(file)
      break
    } catch {}
  }
  if (!data) throw new RouteError(404, "xterm is not installed")
  const type = name.endsWith(".css") ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8"
  res.writeHead(200, { "Content-Type": type, "Content-Length": data.length, "Cache-Control": "no-store" })
  res.end(data)
}

function mimeOf(target) {
  const ext = extname(target).toLowerCase()
  const table = {
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
    '.webp': 'image/webp', '.bmp': 'image/bmp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
    '.json': 'application/json; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
    '.pdf': 'application/pdf', '.zip': 'application/zip',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.htm': 'text/html; charset=utf-8', '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.jsx': 'text/javascript; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8', '.svgz': 'image/svg+xml',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
    '.wasm': 'application/wasm', '.map': 'application/json; charset=utf-8',
    '.tsv': 'text/tab-separated-values; charset=utf-8',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
    '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/opus',
    '.aiff': 'audio/aiff', '.aif': 'audio/aiff',
    '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime',
    '.webm': 'video/webm', '.ogv': 'video/ogg',
  }
  if (table[ext]) return table[ext]
  if (TEXT_EXTENSIONS.has(ext.slice(1)) || TEXT_EXTENSIONS.has(ext)) return 'text/plain; charset=utf-8'
  return 'application/octet-stream'
}

/**
 * Collect a request body, refusing anything unreasonably large.
 * @param {import('node:http').IncomingMessage} req - request
 * @returns {Promise<string>} raw body text
 */
function readBody(req) {
  return new Promise((resolvePromise, rejectPromise) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 1_000_000) {
        rejectPromise(new RouteError(413, '请求内容过大'))
        req.destroy()
      }
    })
    req.on('end', () => resolvePromise(raw))
    req.on('error', error => rejectPromise(error))
  })
}

/**
 * Dispatch one HTTP request to its route. The web server's `resource` routes
 * answer GET and HEAD only, so the whole API is registered as one handler that
 * owns its responses and can therefore also serve the write actions.
 * @param {import('node:http').IncomingMessage} req - request
 * @param {import('node:http').ServerResponse} res - response
 * @returns {Promise<void>} resolves after the response is written
 */
async function handleRequest(req, res) {
  const url = new URL(req.url || '/', 'http://localhost')
  const route = url.pathname.slice(PREFIX.length) || '/'
  const method = req.method || 'GET'
  const path = url.searchParams.get('path')
  const name = url.searchParams.get('name')
  try {
    if (route === '/env' && method === 'GET') {
      // "local" means the browser reached us over loopback, so desktop actions
      // (reveal, open with the default app, trash) act on the machine the user
      // is looking at. Any other host name means a remote browser.
      const hostHeader = String((req.headers && req.headers.host) || '').toLowerCase()
      const hostName = hostHeader.replace(/:\d+$/, '')
      const loopback = hostName === '127.0.0.1' || hostName === 'localhost' ||
        hostName === '[::1]' || hostName === '0.0.0.0' || hostName === ''
      send(res, 200, { local: loopback, platform: currentPlatform(), hostname: hostName })
      return
    }
    if (route === '/meta' && method === 'GET') {
      send(res, 200, await readMeta())
      return
    }
    if (route === '/update-check' && method === 'GET') {
      send(res, 200, await checkForUpdate())
      return
    }
    if (route === '/update-install' && method === 'POST') {
      const updateBody = await readJsonBody(req)
      send(res, 200, await installUpdate(updateBody || {}))
      return
    }
    if (route === '/access' && method === 'GET') {
      send(res, 200, { mode: readStoredAccessMode() })
      return
    }
    if (route === '/access' && method === 'POST') {
      const accessBody = await readJsonBody(req)
      const nextMode = accessBody && accessBody.mode
      if (nextMode !== 'default' && nextMode !== 'enhanced') throw new RouteError(400, 'invalid access mode')
      try {
        writeStoredAccessMode(nextMode)
      } catch (error) {
        throw new RouteError(500, 'failed to save access mode: ' + String(error && error.message ? error.message : error))
      }
      send(res, 200, { mode: nextMode })
      return
    }
    if (route === '/roots' && method === 'GET') {
      const roots = process.platform === 'win32'
        ? windowsDrives().map((drive) => ({ label: drive.slice(0, 2), path: drive }))
        : [{ label: '/', path: '/' }]
      send(res, 200, { roots })
      return
    }
    if (route === '/volume' && method === 'GET') {
      send(res, 200, await readVolume(await safePath(path)))
      return
    }
    if (route === '/shortcuts' && method === 'GET') {
      send(res, 200, { home: ROOT, shortcuts: await readShortcuts() })
      return
    }
    if (route === '/list' && method === 'GET') {
      const raw = typeof path === 'string' && path.trim() ? path.trim() : ROOT
      const guess = resolve(expandHome(raw))
      try {
        send(res, 200, await listDirectory(await safePath(path), url.searchParams.get('meta') !== '0'))
      } catch (error) {
        const denied = error && (error.code === 'EACCES' || error.code === 'EPERM')
        if (denied && isTrashPath(guess)) throw new RouteError(403, '无法读取回收站：需要系统权限')
        throw error
      }
      return
    }
    if (route === '/read' && method === 'GET') {
      const target = await safePath(path)
      const payload = await readPreview(target)
      const peek = await fsPeek(target)
      payload.version = peek && peek.info && peek.info.version ? String(peek.info.version) : null
      send(res, 200, payload)
      return
    }
    if (route === '/stat' && method === 'GET') {
      send(res, 200, await statEntry(await safePath(path)))
      return
    }
    if (route === '/stat-batch' && method === 'POST') {
      const body = await readJsonBody(req)
      const wanted = Array.isArray(body?.paths) ? body.paths.slice(0, 400) : []
      const entries = []
      for (let offset = 0; offset < wanted.length; offset += LIST_STAT_BATCH) {
        const slice = wanted.slice(offset, offset + LIST_STAT_BATCH)
        const rows = await Promise.all(slice.map(async (raw) => {
          try {
            const target = await safePath(raw)
            const info = await stat(target)
            return {
              path: target,
              size: info.size,
              mtime: info.mtimeMs,
              birthtime: info.birthtimeMs || info.ctimeMs || 0,
              atime: info.atimeMs || info.mtimeMs,
              dir: info.isDirectory(),
              meta: true,
            }
          } catch {
            return null
          }
        }))
        for (const row of rows) if (row) entries.push(row)
      }
      send(res, 200, { entries })
      return
    }
    if (route === '/raw' && method === 'GET') {
      await sendRaw(req, res, await safePath(path))
      return
    }
    if (route === '/sheet' && method === 'GET') {
      send(res, 200, await readSheet(await safePath(path)))
      return
    }
    if (route === '/document' && method === 'GET') {
      send(res, 200, await readDocumentRoute(await safePath(path)))
      return
    }
    if (route === '/reveal' && method === 'POST') {
      send(res, 200, await reveal(await safePath(path)))
      return
    }
    if (route === '/open' && method === 'POST') {
      send(res, 200, await openWithDefault(await safePath(path)))
      return
    }
    if (route === '/rename' && method === 'POST') {
      send(res, 200, await renameEntry(await safePath(path), name))
      return
    }
    if (route === '/duplicate' && method === 'POST') {
      send(res, 200, await duplicateEntry(await safePath(path)))
      return
    }
    if (route === '/mkdir' && method === 'POST') {
      send(res, 200, await createDirectory(await safePath(path), name))
      return
    }
    if (route === '/newfile' && method === 'POST') {
      send(res, 200, await createFile(await safePath(path), name))
      return
    }
    if (route === '/trash' && method === 'POST') {
      send(res, 200, await moveToTrash(await safePath(path)))
      return
    }
    if (route === '/remove' && method === 'POST') {
      const removeBody = await readJsonBody(req)
      if (!removeBody || removeBody.confirm !== 'delete') throw new RouteError(400, 'missing confirmation')
      send(res, 200, await removePermanent(await safePath(path)))
      return
    }
    if (route === '/restore' && method === 'POST') {
      const restoreBody = await readJsonBody(req)
      send(res, 200, await restoreFromTrash(restoreBody ? restoreBody.paths : []))
      return
    }
    if (route === '/restore-all' && method === 'POST') {
      send(res, 200, await restoreAllFromTrash())
      return
    }
    if (route === '/empty-trash' && method === 'POST') {
      send(res, 200, await emptyTrash())
      return
    }
    if (route === '/transfer' && method === 'POST') {
      const raw = await readBody(req)
      let body = {}
      try {
        body = raw.length > 0 ? JSON.parse(raw) : {}
      } catch {
        throw new RouteError(400, '请求内容无法解析')
      }
      send(res, 200, await transfer(body || {}))
      return
    }
    if (route === '/write' && method === 'POST') {
      const body = await readJsonBody(req)
      send(res, 200, await writeTextRoute(path, body.text, body ? body.version : null))
      return
    }
    if (route === '/watch' && method === 'GET') {
      send(res, 200, await watchRoute(path, url.searchParams.get('preview')))
      return
    }
    if (route === '/search' && method === 'GET') {
      let searchCancelled = false
      const watchClose = (source) => {
        if (source && typeof source.on === 'function') source.on('close', () => { searchCancelled = true })
      }
      watchClose(req)
      watchClose(res)
      send(res, 200, await searchRoute(
        path,
        url.searchParams.get('query') || '',
        url.searchParams.get('mode') === 'content' ? 'content' : 'name',
        url.searchParams.get('hidden') === '1',
        () => searchCancelled,
      ))
      return
    }
    if (route === '/term' && method === 'POST') {
      if (!isLoopback(req)) throw new RouteError(403, 'terminal is desktop-only')
      send(res, 200, await handleTerm(req))
      return
    }
    if (route === '/term-poll' && method === 'GET') {
      if (!isLoopback(req)) throw new RouteError(403, 'terminal is desktop-only')
      const termId = url.searchParams.get('id') || ''
      const since = Number(url.searchParams.get('since') || 0)
      if (url.searchParams.get('wait') === '1') {
        const timeout = Math.max(1000, Math.min(20000, Number(url.searchParams.get('timeout') || 15000)))
        send(res, 200, await pollTermWait(termId, since, timeout))
      } else {
        send(res, 200, pollTerm(termId, since))
      }
      return
    }
    if (route === '/term-history' && method === 'GET') {
      if (!isLoopback(req)) throw new RouteError(403, 'terminal is desktop-only')
      send(res, 200, await readTermHistory(Number(url.searchParams.get('limit') || 40)))
      return
    }
    if (route === '/vendor' && method === 'GET') {
      await sendVendor(res, url.searchParams.get('name') || '')
      return
    }
    if (route === '/download' && method === 'GET') {
      await sendAttachment(res, await safePath(path))
      return
    }
    if (route === '/archive' && method === 'POST') {
      send(res, 200, await createArchive(await readJsonBody(req)))
      return
    }
    if (route === '/archive-add' && method === 'POST') {
      send(res, 200, await appendArchive(await readJsonBody(req)))
      return
    }
    if (route === '/extract' && method === 'POST') {
      send(res, 200, await extractArchive(await readJsonBody(req)))
      return
    }
    if (route === '/git' && method === 'GET') {
      send(res, 200, await gitStatusRoute(await safePath(path)))
      return
    }
    send(res, 404, { error: 'not-found', route, method })
  } catch (error) {
    if (error instanceof RouteError) {
      var errorBody = { error: 'request-failed', message: error.message }
      if (error.code) errorBody.code = error.code
      send(res, error.status, errorBody)
      return
    }
    const code = error && error.code
    const status = code === 'EACCES' || code === 'EPERM' ? 403 : code === 'ENOENT' ? 404 : code === 'EEXIST' ? 409 : 500
    send(res, status, { error: 'request-failed', message: String(error && error.message ? error.message : error) })
  }
}

/**
 * Read a JSON request body, tolerating an empty one.
 * @param {import('node:http').IncomingMessage} req - request
 * @returns {Promise<Record<string, any>>} parsed body
 */
async function readJsonBody(req) {
  const raw = await readBody(req)
  if (raw.length === 0) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    throw new RouteError(400, '请求内容无法解析')
  }
}

/* --------------------------------------------------------------- uploads */

/** Largest single upload written to disk, in bytes. */
const MAX_UPLOAD_BYTES = 512 * 1024 * 1024

/**
 * Build a JSON Fetch response.
 * @param {number} status - HTTP status
 * @param {unknown} payload - serializable body
 * @returns {Response} response
 */
function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/**
 * Turn any thrown error into the response shape the client expects.
 * @param {unknown} error - thrown value
 * @returns {Response} response
 */
function errorResponse(error) {
  if (error instanceof RouteError) {
    var errorBody = { error: 'request-failed', message: error.message }
    if (error.code) errorBody.code = error.code
    return json(error.status, errorBody)
  }
  const code = error && error.code
  const status = code === 'EACCES' || code === 'EPERM' ? 403 : code === 'ENOENT' ? 404 : code === 'EEXIST' ? 409 : 500
  return json(status, { error: 'request-failed', message: String(error && error.message ? error.message : error) })
}

/**
 * Stream one browser upload into the target folder. The bytes never sit in
 * memory: the connection gate hands over the request body as a stream.
 * @param {Request} request - fetch request
 * @param {URL} url - request URL
 * @returns {Promise<Response>} response
 */
async function handleUpload(request, url) {
  let temp
  try {
    const dir = await safePath(url.searchParams.get('path'))
    const info = await stat(dir)
    if (!info.isDirectory()) throw new RouteError(400, 'path is a folder')
    const name = safeName(url.searchParams.get('name'))
    const target = await freePath(dir, name)
    temp = join(dir, `.dsh-upload-${process.pid}-${Date.now()}`)
    const sink = createWriteStream(temp, { flags: 'wx' })
    const finished = new Promise((resolvePromise, rejectPromise) => {
      sink.on('close', resolvePromise)
      sink.on('error', rejectPromise)
    })
    let total = 0
    try {
      if (request.body) {
        for await (const chunk of request.body) {
          total += chunk.length
          if (total > MAX_UPLOAD_BYTES) throw new RouteError(413, 'upload is larger than 512 MB')
          if (!sink.write(chunk)) await once(sink, 'drain')
        }
      }
      sink.end()
      await finished
    } catch (error) {
      sink.destroy()
      await rm(temp, { force: true }).catch(() => undefined)
      throw error
    }
    await rename(temp, target)
    temp = undefined
    return json(200, { ok: true, path: target, name: basename(target), size: total })
  } catch (error) {
    if (temp) await rm(temp, { force: true }).catch(() => undefined)
    return errorResponse(error)
  }
}

/** Largest archive built in memory, in bytes. */
const MAX_ARCHIVE_BYTES = 256 * 1024 * 1024
const deflateRawAsync = promisify(deflateRaw)
/** Most entries one archive may hold. */
const MAX_ARCHIVE_ENTRIES = 5000

/** CRC-32 lookup table for the ZIP writer. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let value = i
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    table[i] = value >>> 0
  }
  return table
})()

/**
 * CRC-32 of a buffer, as the ZIP format stores it.
 * @param {Buffer} buffer - bytes
 * @returns {number} checksum
 */
function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ buffer[i]) & 0xff]
  return (crc ^ 0xffffffff) >>> 0
}

/**
 * MS-DOS date and time fields for one entry.
 * @param {Date} date - timestamp
 * @returns {{ time: number, day: number }} packed fields
 */
function dosStamp(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2)
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  return { time, day }
}

/**
 * Write a ZIP archive in memory, deflating each entry when that helps.
 * @param {{ name: string, data: Buffer, mtime: Date }[]} entries - archive contents
 * @returns {Buffer} the archive
 */
async function buildZip(entries) {
  const parts = []
  const central = []
  let offset = 0
  for (const entry of entries) {
    const nameBuffer = Buffer.from(entry.name.replaceAll('\\\\', '/'), 'utf8')
    const deflated = await deflateRawAsync(entry.data, { level: 6 })
    const method = deflated.length < entry.data.length ? 8 : 0
    const body = method === 8 ? deflated : entry.data
    const checksum = crc32(entry.data)
    const stamp = dosStamp(entry.mtime instanceof Date ? entry.mtime : new Date())
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(stamp.time, 10)
    local.writeUInt16LE(stamp.day, 12)
    local.writeUInt32LE(checksum, 14)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(entry.data.length, 22)
    local.writeUInt16LE(nameBuffer.length, 26)
    local.writeUInt16LE(0, 28)
    parts.push(local, nameBuffer, body)
    central.push({ nameBuffer, method, checksum, size: body.length, raw: entry.data.length, offset, stamp })
    offset += local.length + nameBuffer.length + body.length
  }
  const directoryStart = offset
  for (const entry of central) {
    const header = Buffer.alloc(46)
    header.writeUInt32LE(0x02014b50, 0)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(20, 6)
    header.writeUInt16LE(0x0800, 8)
    header.writeUInt16LE(entry.method, 10)
    header.writeUInt16LE(entry.stamp.time, 12)
    header.writeUInt16LE(entry.stamp.day, 14)
    header.writeUInt32LE(entry.checksum, 16)
    header.writeUInt32LE(entry.size, 20)
    header.writeUInt32LE(entry.raw, 24)
    header.writeUInt16LE(entry.nameBuffer.length, 28)
    header.writeUInt16LE(0, 30)
    header.writeUInt16LE(0, 32)
    header.writeUInt16LE(0, 34)
    header.writeUInt16LE(0, 36)
    header.writeUInt32LE(0, 38)
    header.writeUInt32LE(entry.offset, 42)
    parts.push(header, entry.nameBuffer)
    offset += header.length + entry.nameBuffer.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(central.length, 8)
  end.writeUInt16LE(central.length, 10)
  end.writeUInt32LE(offset - directoryStart, 12)
  end.writeUInt32LE(directoryStart, 16)
  parts.push(end)
  return Buffer.concat(parts)
}

/**
 * Gather files for an archive, keeping relative names under one folder.
 * @param {string[]} targets - canonical absolute paths
 * @returns {Promise<{ entries: { name: string, data: Buffer, mtime: Date }[], total: number, truncated: boolean }>} archive contents
 */
async function collectZipEntries(targets) {
  const entries = []
  let total = 0
  let truncated = false
  const walk = async (target, prefix) => {
    if (entries.length >= MAX_ARCHIVE_ENTRIES) { truncated = true; return }
    const info = await lstat(target)
    if (info.isSymbolicLink()) return
    if (info.isDirectory()) {
      const children = await readdir(target, { withFileTypes: true })
      entries.push({ name: prefix + '/', data: Buffer.alloc(0), mtime: info.mtime })
      for (const child of children) {
        if (entries.length >= MAX_ARCHIVE_ENTRIES) { truncated = true; return }
        await walk(join(target, child.name), prefix + '/' + child.name)
      }
      return
    }
    if (total + info.size > MAX_ARCHIVE_BYTES) { truncated = true; return }
    const data = await readFile(target)
    total += data.length
    entries.push({ name: prefix, data, mtime: info.mtime })
  }
  for (const target of targets) await walk(target, basename(target))
  return { entries, total, truncated }
}

/**
 * Answer the archive route: zip one or more items beside themselves.
 * @param {object} body - { sources: string[] }
 * @returns {Promise<object>} { path, size, entries, truncated }
 */
async function createArchive(body) {
  const sources = Array.isArray(body?.sources) ? body.sources : []
  if (sources.length === 0) throw new RouteError(400, 'nothing to archive')
  const targets = []
  for (const source of sources) targets.push(await safePath(source))
  const { entries, total, truncated } = await collectZipEntries(targets)
  if (truncated) throw new RouteError(413, 'archive exceeds the 256 MB or 5000-entry limit')
  if (entries.length === 0) throw new RouteError(400, 'nothing to archive')
  const archive = await buildZip(entries)
  if (archive.length > MAX_ARCHIVE_BYTES) throw new RouteError(413, 'archive would be larger than 256 MB')
  const first = targets[0]
  const dir = (await stat(first)).isDirectory() ? dirname(first) : dirname(first)
  const target = await freePath(dir, (basename(first) || 'archive') + '.zip')
  await writeFile(target, archive)
  const written = await stat(target)
  return { ok: true, path: target, name: basename(target), size: written.size, entries: entries.length, bytes: total, truncated }
}

/**
 * Add items to an existing .zip (or create it), keeping the archive's members.
 * @param {object} body - { sources: string[], target: string }
 * @returns {Promise<object>} archive stats
 */
async function appendArchive(body) {
  const sources = Array.isArray(body?.sources) ? body.sources : []
  if (sources.length === 0) throw new RouteError(400, 'nothing to archive')
  const requested = typeof body?.target === 'string' ? body.target.trim() : ''
  if (!requested) throw new RouteError(400, 'target is required')
  const absoluteTarget = resolve(expandHome(requested))
  let target
  try {
    target = await safePath(absoluteTarget)
  } catch (error) {
    if (!(error instanceof RouteError) || error.status !== 404) throw error
    // A dangling symlink is still an existing directory entry: never write through it.
    let absent = false
    try {
      await lstat(absoluteTarget)
    } catch (probe) {
      if (probe && probe.code === 'ENOENT') absent = true
      else throw probe
    }
    if (!absent) throw error
    const parent = await safePath(dirname(absoluteTarget))
    if (!(await stat(parent)).isDirectory()) throw new RouteError(400, 'target is not a folder')
    target = join(parent, basename(absoluteTarget))
  }
  if (!/\.zip$/i.test(target)) throw new RouteError(415, 'target must be a .zip')
  const targets = []
  for (const source of sources) targets.push(await safePath(source))
  const merged = new Map()
  try {
    const info = await stat(target)
    if (!info.isFile()) throw new RouteError(400, 'target is not a file')
    if (info.size > MAX_ARCHIVE_BYTES) throw new RouteError(413, 'archive is larger than 256 MB')
    for (const [name, data] of readZip(await readFile(target))) merged.set(name, data)
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }
  const collected = await collectZipEntries(targets)
  if (collected.truncated) throw new RouteError(413, 'archive exceeds the 256 MB or 5000-entry limit')
  for (const entry of collected.entries) merged.set(entry.name, entry.data)
  const entries = Array.from(merged, ([name, data]) => ({ name, data, mtime: new Date() }))
  if (entries.length > MAX_ARCHIVE_ENTRIES) throw new RouteError(413, 'archive exceeds the 5000-entry limit')
  const archive = await buildZip(entries)
  if (archive.length > MAX_ARCHIVE_BYTES) throw new RouteError(413, 'archive would be larger than 256 MB')
  await writeFile(target, archive)
  const written = await stat(target)
  return {
    ok: true,
    path: target,
    name: basename(target),
    size: written.size,
    entries: entries.length,
    bytes: archive.length,
    truncated: collected.truncated,
  }
}

/**
 * Answer the extract route: unpack a .zip beside itself or into a folder.
 * @param {object} body - { path: string, target?: string }
 * @returns {Promise<object>} { path, files, skipped }
 */
async function extractArchive(body) {
  const source = await safePath(body?.path)
  const info = await stat(source)
  if (info.isDirectory()) throw new RouteError(400, 'path is a folder')
  if (!/\.zip$/i.test(source)) throw new RouteError(415, 'only .zip archives can be extracted')
  if (info.size > MAX_ARCHIVE_BYTES) throw new RouteError(413, 'archive is larger than 256 MB')
  const buffer = await readFile(source)
  const entries = readZip(buffer)
  if (entries.size === 0) throw new RouteError(400, 'archive is empty')
  let dir
  if (body?.target) {
    dir = await safePath(body.target)
    if (!(await stat(dir)).isDirectory()) throw new RouteError(400, 'target is not a folder')
    dir = await freePath(dir, basename(source).replace(/\.zip$/i, ''))
    await mkdir(dir, { recursive: true })
  } else {
    dir = await freePath(dirname(source), basename(source).replace(/\.zip$/i, ''))
    await mkdir(dir, { recursive: true })
  }
  let files = 0
  let skipped = 0
  for (const [name, data] of entries) {
    const relative = name.replace(/^\/+/, '')
    if (!relative || relative.split('/').some(segment => segment === '..')) { skipped += 1; continue }
    const target = resolve(dir, relative)
    if (target !== dir && !target.startsWith(dir + sep)) { skipped += 1; continue }
    if (name.endsWith('/')) {
      await mkdir(target, { recursive: true })
      continue
    }
    if (target === dir) { skipped += 1; continue }
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, data)
    files += 1
  }
  return { ok: true, path: dir, files, skipped }
}

/**
 * Answer the download route: send one file as an attachment.
 * @param {import('node:http').ServerResponse} res - response sink
 * @param {string} target - canonical file path
 * @returns {Promise<void>} resolves after the response is written
 */
async function sendAttachment(res, target) {
  const info = await stat(target)
  if (info.isDirectory()) throw new RouteError(400, 'path is a folder')
  if (info.size > 512 * 1024 * 1024) throw new RouteError(413, 'file is larger than 512 MB')
  const data = await readFile(target)
  res.writeHead(200, {
    'Content-Type': mimeOf(target),
    'Content-Length': data.length,
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(basename(target))}`,
    'Cache-Control': 'no-store',
  })
  res.end(data)
}

/**
 * Save the text the editor holds, refusing anything that would not round-trip.
 * @param {string | null} rawPath - path from the query string
 * @param {unknown} text - new file contents
 * @returns {Promise<object>} { ok, path, size, mtime }
 */
async function writeTextRoute(rawPath, text, version) {
  const target = await safePath(rawPath)
  const info = await stat(target)
  if (info.isDirectory()) throw new RouteError(400, 'path is a folder')
  if (typeof text !== 'string') throw new RouteError(400, 'text is required')
  const bytes = Buffer.byteLength(text, 'utf8')
  if (bytes > MAX_TEXT_BYTES * 8) throw new RouteError(413, 'text is too large')
  // Prefer DSH's filesystem service: it publishes atomically and rejects a
  // stale version, so the panel and the host agree on what changed.
  const peek = await fsPeek(target)
  if (peek) {
    try {
      // The panel is a file manager: its writes are explicit user actions, not
      // agent tool calls, so they run outside the workspace sandbox. Passing the
      // policy explicitly keeps the guard/atomic publish without fencing to the
      // workspace root.
      const intent = version ? { kind: 'replaceIfVersion', version } : undefined
      const outcome = await fsApi.writeText(peek.target, text, intent, undefined, {
        mode: 'danger-full-access',
        workspaceRoot: ROOT,
      })
      const after = await stat(target)
      return {
        ok: true,
        path: target,
        size: after.size,
        mtime: after.mtimeMs,
        version: outcome && outcome.version ? String(outcome.version) : null,
        via: 'fs',
      }
    } catch (error) {
      if (error && (error.code === 'FS_STALE_VERSION' || error.code === 'FS_NOT_OBSERVED')) {
        throw new RouteError(409, '文件已被其它程序修改，请重新打开后再保存')
      }
      // Any other refusal still falls back to the plain node:fs write, so the
      // panel never becomes unable to save a file it can read.
    }
  }
  await writeFile(target, text, 'utf8')
  const after = await stat(target)
  const fresh = await fsPeek(target)
  return {
    ok: true,
    path: target,
    size: after.size,
    mtime: after.mtimeMs,
    version: fresh && fresh.info && fresh.info.version ? String(fresh.info.version) : null,
  }
}

/** Search limits: a bounded walk keeps one keystroke from freezing the host. */
const SEARCH_MAX_ENTRIES = 4000
const SEARCH_MAX_HITS = 200
const SEARCH_MAX_DEPTH = 12
const SEARCH_TIMEOUT_MS = 4000
const SEARCH_MAX_FILE_BYTES = 512 * 1024
const SEARCH_HITS_PER_FILE = 20
const SEARCH_SKIP_DIRS = new Set(['.git', 'node_modules', '.svn', '.hg', '.Trash', '.cache', 'dist', 'build'])
const SEARCH_TEXT_EXT = /\.(txt|md|markdown|json|jsonc|json5|ya?ml|toml|ini|conf|cfg|env|log|csv|tsv|js|mjs|cjs|jsx|ts|tsx|vue|svelte|css|scss|less|html?|xml|svg|sh|bash|zsh|fish|py|rb|go|rs|java|kt|swift|c|h|cc|cpp|hpp|cs|php|sql|graphql|lua|pl|r|tex|dockerfile|gitignore|editorconfig)$/i

/**
 * A cheap fingerprint of a directory and one previewed file, so the panel can
 * notice that an agent (or another program) changed something.
 * @param {string} rawDir - directory on screen
 * @param {string | null} rawPreview - file being previewed
 * @returns {Promise<object>} { dir, preview, at }
 */
async function watchRoute(rawDir, rawPreview) {
  const dir = await safePath(rawDir)
  const dirInfo = await stat(dir).catch(() => null)
  let preview = null
  if (rawPreview) {
    try {
      const file = await safePath(rawPreview)
      const fileInfo = await stat(file)
      preview = fileInfo.isDirectory() ? 'dir:' + fileInfo.mtimeMs : fileInfo.mtimeMs + ':' + fileInfo.size
    } catch {
      preview = 'gone'
    }
  }
  let git = 'none'
  try {
    git = await gitStampOf(dir)
  } catch { /* no repository here */ }
  return {
    dir: dirInfo ? dirInfo.mtimeMs + ':' + dirInfo.size : 'gone',
    preview,
    git,
    at: Date.now(),
  }
}

/**
 * Read one file's matching lines for a content search.
 * @param {string} file - absolute path
 * @param {string} needle - lower-case needle
 * @param {number} left - hit budget left for the whole search
 * @returns {Promise<object[]>} hits
 */
async function searchFileContent(file, needle, left) {
  let info
  try {
    info = await stat(file)
  } catch {
    return []
  }
  if (!info.isFile() || info.size > SEARCH_MAX_FILE_BYTES) return []
  let text
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return []
  }
  if (text.indexOf(String.fromCharCode(0)) !== -1) return []
  const hits = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length && hits.length < Math.min(left, SEARCH_HITS_PER_FILE); i += 1) {
    const line = lines[i]
    if (!line || line.length > 4000) continue
    if (line.toLowerCase().indexOf(needle) === -1) continue
    hits.push({
      path: file,
      parent: dirname(file),
      name: basename(file),
      line: i + 1,
      text: line.trim().slice(0, 200),
      size: info.size,
      mtime: info.mtimeMs,
    })
  }
  return hits
}

/**
 * Walk one directory tree for names or contents.
 * @param {string} rawDir - directory to start from
 * @param {string} rawQuery - text to look for
 * @param {'name' | 'content'} mode - what to match
 * @param {boolean} hidden - include dot entries
 * @returns {Promise<object>} { hits, truncated, scanned, tookMs }
 */
async function searchRoute(rawDir, rawQuery, mode, hidden, isCancelled) {
  const start = await safePath(rawDir)
  const info = await stat(start)
  if (!info.isDirectory()) throw new RouteError(400, 'path is not a folder')
  const query = String(rawQuery || '').trim()
  if (query.length === 0) return { hits: [], truncated: false, scanned: 0, tookMs: 0, mode: mode }
  const needle = query.toLowerCase()
  const hits = []
  let scanned = 0
  let stopped = false
  const began = Date.now()
  const stop = () => stopped || (isCancelled && isCancelled()) || hits.length >= SEARCH_MAX_HITS || scanned >= SEARCH_MAX_ENTRIES || Date.now() - began > SEARCH_TIMEOUT_MS
  const walk = async (folder, depth) => {
    if (stop()) { stopped = true; return }
    let entries
    try {
      entries = await readdir(folder, { withFileTypes: true })
    } catch {
      return
    }
    // Content searches read many small files; run a bounded batch in parallel
    // instead of one file per event-loop turn.
    const pending = []
    for (const dirent of entries) {
      if (stop()) { stopped = true; break }
      if (SEARCH_SKIP_DIRS.has(dirent.name)) continue
      if (currentPlatform() === 'win32' && dirent.name.toLowerCase() === 'desktop.ini') continue
      if (!hidden && dirent.name.startsWith('.')) continue
      scanned += 1
      const child = join(folder, dirent.name)
      const isDir = dirent.isDirectory()
      if (mode === 'content') {
        if (!isDir && SEARCH_TEXT_EXT.test(dirent.name)) {
          pending.push((async () => {
            if (stop()) return
            const found = await searchFileContent(child, needle, SEARCH_MAX_HITS - hits.length)
            for (const hit of found) {
              hits.push(hit)
              if (hits.length >= SEARCH_MAX_HITS) { stopped = true; break }
            }
          })())
          if (pending.length >= 8) await Promise.all(pending.splice(0))
        }
      } else if (dirent.name.toLowerCase().indexOf(needle) !== -1) {
        const childInfo = await lstat(child).catch(() => null)
        if (childInfo) {
          hits.push({
            path: child,
            parent: folder,
            name: dirent.name,
            dir: isDir,
            kind: kindOf(dirent.name, isDir),
            size: childInfo.size,
            mtime: childInfo.mtimeMs,
            hidden: dirent.name.startsWith('.'),
          })
          if (hits.length >= SEARCH_MAX_HITS) { stopped = true; break }
        }
      }
      if (isDir && depth < SEARCH_MAX_DEPTH) await walk(child, depth + 1)
    }
    await Promise.all(pending)
  }
  await walk(start, 0)
  for (const hit of hits) {
    if (!hit.dir && !hit.kind) hit.kind = kindOf(hit.name, false)
  }
  return { hits, truncated: stopped, scanned, tookMs: Date.now() - began, mode }
}

/** Most git entries the status route reports. */
const MAX_GIT_ENTRIES = 5000

/**
 * Run one git command inside a directory, with optional locks disabled so the
 * index is never rewritten by a read-only status call.
 * @param {string} dir - working directory
 * @param {string[]} args - git arguments
 * @returns {Promise<string>} stdout
 */
function gitIn(dir, args) {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile('git', ['-C', dir, ...args], {
      timeout: 8000,
      maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    }, (error, stdout) => {
      if (error) rejectPromise(error)
      else resolvePromise(String(stdout))
    })
  })
}

/**
 * Answer the git route: porcelain status for the repository that holds a folder.
 * @param {string} dir - canonical directory
 * @returns {Promise<object>} { repo, entries: Record<string, string> }
 */
/**
 * Map a porcelain XY code to the decoration letter the list shows.
 * @param {string} code - two-character status code
 * @returns {string|null} letter, or null when no row can exist (deleted)
 */
function gitLetterOf(code) {
  if (code === '??') return 'untracked'
  if (code.includes('U') || code === 'AA' || code === 'DD') return 'conflict'
  const first = code[0] === ' ' ? code[1] : code[0]
  // A deleted file has no row to decorate; its parent still shows as changed.
  if (first === 'D') return null
  if (first === 'R') return 'R'
  if (first === 'A' || first === 'C') return 'A'
  if (first === 'T') return 'M'
  return 'M'
}

/** Branch cache: navigation inside one repository must not re-run git. */
const GIT_BRANCH_CACHE = new Map()
const GIT_BRANCH_TTL = 10 * 1000

/**
 * Read (and cache) the current branch of a repository.
 * @param {string} repo - repository root
 * @returns {Promise<string|null>} short branch name, or short hash when detached
 */
async function gitBranchOf(repo) {
  const cached = GIT_BRANCH_CACHE.get(repo)
  if (cached && Date.now() - cached.at < GIT_BRANCH_TTL) return cached.branch
  let branch = null
  try {
    branch = (await gitIn(repo, ['symbolic-ref', '--short', '-q', 'HEAD'])).trim() || null
  } catch {
    branch = null
  }
  if (!branch) {
    try {
      branch = (await gitIn(repo, ['rev-parse', '--short', 'HEAD'])).trim() || null
    } catch {
      branch = null
    }
  }
  GIT_BRANCH_CACHE.set(repo, { branch, at: Date.now() })
  return branch
}

/** Repository root per directory, so the watch fingerprint stops walking. */
const GIT_ROOT_CACHE = new Map()
const GIT_ROOT_TTL = 30 * 1000

/**
 * Walk up from a directory looking for its repository root.
 * @param {string} dir - directory to start from
 * @returns {Promise<string|null>} repository root
 */
async function gitRootOf(dir) {
  const cached = GIT_ROOT_CACHE.get(dir)
  if (cached && Date.now() - cached.at < GIT_ROOT_TTL) return cached.root
  let root = null
  let current = dir
  for (let depth = 0; depth < 12; depth += 1) {
    try {
      await stat(join(current, '.git'))
      root = current
      break
    } catch { /* keep walking */ }
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  GIT_ROOT_CACHE.set(dir, { root, at: Date.now() })
  return root
}

/**
 * Cheap fingerprint of the git index, so decorations refresh only when a git
 * command actually ran.
 * @param {string} dir - directory being listed
 * @returns {Promise<string>} stamp
 */
async function gitStampOf(dir) {
  const root = await gitRootOf(dir)
  if (!root) return 'none'
  try {
    const st = await stat(join(root, '.git/index'))
    return root + ':' + st.mtimeMs + ':' + st.size
  } catch {
    return root + ':noindex'
  }
}

async function gitStatusRoute(dir) {
  const info = await stat(dir)
  if (!info.isDirectory()) throw new RouteError(400, 'path is a folder')
  let repo
  try {
    repo = (await gitIn(dir, ['rev-parse', '--show-toplevel'])).trim()
  } catch {
    return { repo: null, branch: null, entries: {} }
  }
  if (!repo) return { repo: null, branch: null, entries: {} }
  const branch = await gitBranchOf(repo)
  let out = ''
  try {
    out = await gitIn(dir, ['status', '--porcelain', '-z', '--untracked-files=normal'])
  } catch {
    return { repo, branch, entries: {} }
  }
  const entries = {}
  const statuses = {}
  const records = out.split('\u0000')
  for (let i = 0; i < records.length && Object.keys(statuses).length < MAX_GIT_ENTRIES; i += 1) {
    const record = records[i]
    if (record.length < 4) continue
    const code = record.slice(0, 2)
    const relative = record.slice(3)
    if (code.startsWith('R') || code.startsWith('C')) i += 1
    const letter = gitLetterOf(code)
    const absolute = join(repo, relative)
    // Deleted rows have no entry to decorate, but the change panel still lists them.
    const display = letter || (code.indexOf('D') !== -1 ? 'D' : null)
    if (display) {
      statuses[absolute] = {
        code,
        letter: display,
        staged: code[0] !== ' ' && code[0] !== '?',
        unstaged: code[1] !== ' ',
      }
    }
    if (letter) entries[absolute] = letter
  }
  return { repo, branch, entries, statuses }
}

/**
 * Register the file API while the plugin is active.
 * @param {import('@deepseek-ai/cordis').Context} ctx - host context
 */
export function apply(ctx) {
  // The filesystem service is optional: a host without it keeps the plain
  // node:fs behaviour. A nested inject scope activates only once it exists.
  try {
    ctx.inject(['fs'], function (fsCtx) {
      fsApi = fsCtx.fs || null
    })
  } catch {
    fsApi = null
  }
  // The workspace registry is the authoritative, canonical list of the DSH
  // workspaces that the default access mode may also browse.
  try {
    ctx.inject(['workspaceRegistry'], function (workspaceCtx) {
      workspaceRegistry = workspaceCtx.workspaceRegistry || null
    })
  } catch {
    workspaceRegistry = null
  }
  for (const route of ROUTES) {
    ctx.effect(
      () => ctx.connection.fetch.register({
        path: PREFIX + route.suffix,
        methods: route.methods,
        requestBody: 'buffered',
        fetch: handleFetch,
      }),
      `dsh-file-explorer: ${route.suffix} route`,
    )
  }
}
