<div align="center">

<img src="icon.svg" width="96" alt="File Explorer icon">

<h2>File Explorer · dsh-file-explorer</h2>

<p><a href="README.md">简体中文</a> | <a href="README.en.md">English</a></p>

<p><b>File Explorer: the file workbench inside DSH</b><br>
Browse, preview, edit, organise, open a terminal, and hand files to your agent — one panel does it all</p>

<p>
<a href="https://www.npmjs.com/package/@maxbill/dsh-file-explorer"><img src="https://img.shields.io/npm/v/@maxbill/dsh-file-explorer?style=flat-square&label=version&color=3b6cf6" alt="version"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square" alt="license"></a>
<a href="#6-platform-support"><img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey?style=flat-square" alt="platform"></a>
<a href="https://github.com/MaxBill/dsh-file-explorer"><img src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-6f42c1?style=flat-square" alt="dsh"></a>
<img src="https://img.shields.io/badge/node-%E2%89%A5%2020-339933?style=flat-square" alt="node">
</p>

<p>
<a href="#2-install-and-uninstall">Install</a> ·
<a href="#3-highlights">Highlights</a> ·
<a href="#4-feature-list">Features</a> ·
<a href="#5-previewable-file-types">Preview types</a> ·
<a href="#8-faq">FAQ</a>
</p>

</div>

<p align="center"><img src="docs/hero-1.3.png" width="880" alt="File Explorer: left sidebar, list view, git badges, status bar and the terminal docked below"></p>

<table>
<tr>
<td align="center">🗂️<br><b>Three views</b><br><sub>Icons, list or grouped — column widths, sorting and hidden files are remembered</sub></td>
<td align="center">👀<br><b>Click to preview</b><br><sub>Images, PDF, Office, audio and video, plus a quick look with Space</sub></td>
<td align="center">✏️<br><b>Edit in place</b><br><sub>Text / Markdown / CSV / JSON; changes made outside the panel are caught</sub></td>
</tr>
<tr>
<td align="center">🔍<br><b>Find anything</b><br><sub>Filter the current folder, search subdirectories, or search file contents</sub></td>
<td align="center">🤝<br><b>Wired into DSH</b><br><sub>A folder becomes a workspace, a document goes into the conversation</sub></td>
<td align="center">🖱️<br><b>Drag to organise</b><br><sub>Drag onto a folder to move, drag in from the OS, drag out to save</sub></td>
</tr>
</table>

> 💡 Most file plugins stop at “you can look at files”. This one goes one step further: once you have found the file, right-click turns it into a DSH workspace or drops it into the current conversation — no Finder detour, no copying paths.

**Install in 30 seconds**

`dsh plugin --profile desktop add @maxbill/dsh-file-explorer`

---

### Contents

[Introduction](#1-introduction) · [Install](#2-install-and-uninstall) · [Highlights](#3-highlights) · [Features](#4-feature-list) · [Preview types](#5-previewable-file-types) · [Platforms](#6-platform-support) · [Security](#7-security-boundaries) · [FAQ](#8-faq) · [Feedback](#9-feedback) · [Development](#10-appendix-development-and-maintenance)

---

### 1. Introduction

**What it is** — a file manager that lives inside DeepSeek Harness. Once installed, the left sidebar gains a `File Explorer` entry; opening it fills the main column with a full panel, so browsing, previewing, tidying and transferring files all happen in the browser.

**What it solves** — inside DSH you constantly want to “give the agent this directory” or “show the agent this document”. The usual loop is: open Finder → find the file → copy the path → come back to DSH → add a workspace or drag an attachment. This plugin collapses those steps into right-click and drag.

**Where it stands**:

- **Local first** — it reads and writes the disk of the host machine you are running DSH on. The browse root is the current user's home directory (`$HOME`); no cloud, no remote host.
- **File management only** — it is not a terminal, an editor or a Git client. Preview and editing exist to “see it clearly” and “change it a little”; anything bigger belongs in a real tool.
- **Native to DSH** — path resolution, authentication, sessions and workspaces reuse DSH's own services (`ctx.connection`, `ctx.fs`, `ctx.workspaces`), rather than inventing a parallel implementation.

**What it deliberately does not do** (so that nothing surprises you after installing):

- **It never leaves your home directory.** The browse root is `$HOME`; `/etc`, `/tmp` and other users' home directories are not reachable (attempts return 403). To work elsewhere, put the directory inside your home or symlink it.
- **It is not a terminal, a code editor or a Git client.** Previews are for looking; editing is for small fixes. Use the proper tool for real changes.
- **It does not take over file associations.** Double-click still opens files with the system default application; the plugin never changes system settings.
- **The Windows / Linux branches exist but have not been verified on real machines** (see [section 6](#6-platform-support)).

**What it looks like** — a directory tree on the left, a preview / details pane on the right, and the file list in the middle. Three views (icons / list / grouped), live search, drag and drop, and a full context menu.

> 🧩 **It does not clash with DSH's built-in file tree.** The built-in tree shows code “by workspace”; this panel manages files “by directory” — it previews, tidies, turns folders into workspaces and documents into attachments. Run both side by side.

---

### 2. Install and uninstall

The package is **`@maxbill/dsh-file-explorer`** (`dsh-file-explorer` was already taken on npm, hence the scope). Pick whichever install route suits you.

#### ① From GitHub (no npm)

```sh
git clone https://github.com/MaxBill/dsh-file-explorer.git ~/.dsh/plugins/dsh-file-explorer
dsh plugin --profile desktop add link:$HOME/.dsh/plugins/dsh-file-explorer
```

#### ② From npm

Published: [https://www.npmjs.com/package/@maxbill/dsh-file-explorer](https://www.npmjs.com/package/@maxbill/dsh-file-explorer)

```sh
dsh plugin --profile desktop add @maxbill/dsh-file-explorer
```

> If your registry is set to a CNPM mirror, you can still install dependencies from the official registry explicitly:
> `npm i @maxbill/dsh-file-explorer --registry=https://registry.npmjs.org/`

#### ③ Write it into a profile by hand

```jsonc
// ~/.dsh/profiles/<profile>/package.json
{
  "dependencies": { "@maxbill/dsh-file-explorer": "link:../../plugins/dsh-file-explorer" },
  "dsh": { "profile": { "bundles": [ "@maxbill/dsh-file-explorer" ] } }
}
```

Then run `pnpm install` in that profile directory and restart DSH.

#### How to verify the install

- A **File Explorer** entry appears in the left sidebar, and clicking it shows the panel (not a blank tab).
- The status bar at the bottom shows the entry count of the current directory, and the right-hand toolbar switches views.
- Client-side changes (`lib/client.js`) need a page reload (**⌘R / Ctrl+R**); host-side changes (`lib/index.js`) need a DSH restart.
- The Loader entry id is still **`dsh-file-explorer`** (`id:` in `cordis.patch.yml`); only the module name is scoped.

#### Upgrading

Run the install command again (`dsh plugin --profile desktop add @maxbill/dsh-file-explorer`), or bump the dependency and run `pnpm install`, then restart DSH. The version is shown on [npm](https://www.npmjs.com/package/@maxbill/dsh-file-explorer) and in [Releases](https://github.com/MaxBill/dsh-file-explorer/releases); both use the same tag.

#### Uninstalling

Remove `@maxbill/dsh-file-explorer` from `dsh.profile.bundles` and `dependencies`, run `pnpm install` again and restart DSH. The plugin leaves no cache or config on disk (UI preferences live in browser localStorage — clearing site data is enough).

#### Your first 60 seconds

1. **Open the panel** — click *File Explorer* in the sidebar and walk into any project directory.
2. **Hand a directory to the agent** — right-click a folder → **Add as workspace**. New DSH sessions now read, write, run and search inside it.
3. **Hand a document to the agent** — right-click a file → **Add to conversation** (contents go into the composer) or **Reference in composer** (inserts just `@path`, saving tokens).
4. **Take a quick look** — select a file and press `Space` for Quick Look; click *Edit* in the right-hand pane, make a small change and press `⌘S`.

Do those four things once and you know the whole plugin.

---

### 3. Highlights

#### 1. Five “keep working” actions that connect to DSH

- **Add as workspace** — right-click a folder: it appears in DSH's workspace list immediately, and every new session reads / runs / searches underneath it
- **Add to conversation** — right-click a file (image / text / PDF / Word / Excel / PPT): its **contents** go into the composer, exactly like dropping an attachment
- **Reference in composer** — right-click a file: only `@/absolute/path` is inserted, the contents stay **out of context**; the agent reads it when it needs to. Saves tokens, no attachment size limit
- **Drag into the conversation** — select and drag out of the list: the panel shows “release to add to this conversation”, and files / folders land as an attachment / `@path` respectively
- **Switch workspaces in one click** — the toolbar drop-down lists every workspace on this machine plus the current one; the last entry adds the current folder as a workspace

![Add as workspace](docs/workspace-menu.png) ![Add to conversation](docs/session-menu.png)

*Right-click a folder → Add as workspace · right-click a document → Add to conversation*

![Dragging into a conversation](docs/drag-session.png) ![Workspace drop-down](docs/workspace-switch.png)

*Dragging a file into the conversation · one-click workspace switch*

#### 2. Broad preview coverage with no third-party parsers

- **XLSX / DOCX are parsed by the host itself** (zip + XML): no third-party library, no network, no format conversion.
- **Markdown** — headings, bold / italic, inline code, links, lists (including task lists), **tables (with column alignment)**, quotes, fenced code (with language labels), rules and images.
- **JSON** — a formatted source view: line numbers, branch folding (`[ … ]`), indent guides, and distinct colours for keys / strings / numbers / booleans / null. Toolbar: copy / expand all / collapse all. If parsing fails it falls back to the source and explains why.
- **Images / PDF / HTML / audio / video** — images stream straight from `/raw` (never base64); PDF uses the browser's own reader; HTML is shown as source only, so a local page never runs inside the preview; audio and video use native players.
- **Quick Look on Space** — select any entry and press `Space`: a centred overlay shows the content; Space or `Esc` closes it, clicking outside does too.

![Quick Look](docs/quick-look.png)

*Quick Look: press Space on a file to see it in an overlay; Esc or a click outside closes it*

![Excel preview](docs/preview-sheet.png)

*XLSX in the right-hand pane: one tab per worksheet, first row as the header, no Office install needed*

![Editing in the panel](docs/editor.png)

*Editing in the panel*

#### 3. Search: current directory / recursive / content

- Two toggles to the right of the search box: **search subdirectories** and **search file contents** (returns `file:line` plus that line's text).
- Results **reuse the current view**: icon view produces tiles, list view produces rows with type / size / modified, grouped view groups by type — no second set of styles.
- Matches are highlighted; for content hits a line badge appears on the tile and a monospace snippet in the row; a badge bar above the list shows count / mode / whether the result was truncated and how long the scan took.
- Budgets: 4000 directory entries, 200 hits, 4 seconds, 512 KB per file; `.git`, `node_modules` and friends are skipped automatically.

![Recursive and content search](docs/search.png)

*Content search: line numbers + monospace snippet + highlighting, rendered in the current view*

#### 4. Drag and drop in three directions

- **Drag a row onto a folder in the panel** — **moves** it (dropping on empty space moves it to the current directory; dropping a folder into its own descendant is refused)
- **Drag a file from the OS into the panel** — **imports** it into the current directory with progress (works locally too, not just over a remote connection)
- **Drag a row out of the window** — hands the original file to Finder / Explorer (Chromium's `DownloadURL`; falls back to the path as text when unsupported)

#### 5. Live refresh: external changes show up

- Every **1.6 s** it compares a cheap fingerprint (directory mtime + entry count, preview file mtime + size); paused while the page is hidden.
- Directory changed → the list refreshes and keeps the selection; the previewed file changed → a “**changed · reload**” notice appears, and your draft is never overwritten.

#### 6. In-panel editing with conflict protection

- Text / Markdown / CSV / JSON can be edited in place; `⌘S` saves, a dirty marker flags unsaved work, and the line count sits next to the save button.
- Writes go through DSH's `ctx.fs` (atomic write + version guard): if the file changed on disk after you opened it, the host returns **409** and the editor offers *reload* or *overwrite* — never a silent overwrite.
- Binary extensions (zip / images / media …) have no edit button, so bytes that cannot round-trip are never written back.

#### 7. Left sidebar, git badges and an informative status bar

- **Left sidebar** — three groups: common folders (Desktop / Documents / Downloads / Pictures / Music / Movies, only those that exist), favourites (right-click any folder to pin it) and workspaces. Drag its edge to resize (190–360, double-click resets); the width is remembered per browser.
- **Git badges** — modified (amber), added (slate), renamed (blue), untracked (green), conflict (red), plus a grey dot on folders that contain changes (precomputed once, never a per-row scan).
- **Live refresh** — the host /watch route also reports the repository .git/index fingerprint; when the index changes the decorations reload quietly, no folder switch needed. Big repositories adapt: 5 s → 15 s → 60 s based on how long git status took, paused while the page is hidden.
- **Branch** — the status bar shows the branch and change count (⎇ develop · 8); hover for the repository path, click to copy the branch name.
- **Status bar** — left: item count split into folders/files, total file size, free space on the volume; middle: selection count and size, clipboard with its source folder (click to clear), search hits and duration; right: git, current view and sort, and the ⌘K / Space hints (dismiss once and they stay gone).

#### 8. Very few dependencies, still no build step

- The host side is plain ESM (`lib/index.js`); the browser side is a hand-written `window.__ModuleLoader__` factory module (`lib/client.js`). **There is no bundling step** — change it, reload the page, done.
- The only third-party front-end dependency is the terminal renderer **@xterm/xterm**; the host hands it to the page on demand instead of bundling it.
- The **node-pty** binaries behind the real pty ship inside the plugin (`vendor/node-pty`, prebuilt for macOS arm64/x64 and Windows x64), so installing downloads nothing extra and compiles nothing; if they fail to load, the `python3` bridge is used, and plain pipes are the last resort.
- XLSX / DOCX / ZIP parsing happens in the host on Node's standard library; the terminal gets a pty from the machine's own `/usr/bin/python3`, so nothing native is compiled.

---

### 4. Feature list

> Browsing and navigation · preview, details and editing · file operations · search · DSH integration · appearance · shortcuts · context menu

#### 4.1 Browsing and navigation

- **Three views** — icons (104 px grid, names wrap to two lines, CJK counted as double width), list (name / type / size / modified, draggable column widths, double-click to reset), grouped (grouped by type, coloured overview bar + per-group count and total size, collapsible)
- **Breadcrumbs** — the full path hierarchy; click any level to jump there
- **Address bar** — double-click the breadcrumbs or press `⌘L` to turn them into an input that accepts absolute paths, relative paths, `~` and `..`; `Esc` cancels; paths outside the home directory are refused
- **Up / home / refresh** — three toolbar buttons; `Backspace` is the same as *up*
- **Sorting** — name / type / size / modified, folders always first; **filter** narrows the current directory as you type
- **Hidden files** — one toggle shows or hides dot-files
- **Status bar** — left: item count split into folders/files, total file size, free space; middle: selection count and size, clipboard with its source, search hits and duration; right: git branch and change count, current view and sort, keyboard hints
- **Memory** — hidden-file toggle, view, grouping style, right-pane mode, language, animation, column widths and last directory all persist in the browser

![Icon view](docs/icon-view.png) ![Grouped view](docs/grouped.png)

*Icon view · grouped view*

#### 4.2 Preview, details and editing

- **Right pane** — renders by extension (see [section 5](#5-previewable-file-types)); collapsed by default, opened from the rightmost toolbar button
- **Details mode** — name / type / size / location / created / modified / permissions; folders also report their entry count
- **Quick Look** — Space opens a centred overlay that reuses the same renderer, so no file is read twice
- **In-panel editing** — text / Markdown / CSV / JSON; `⌘S` saves; line count and dirty marker; a 409 conflict offers two choices
- **Open with default app** — macOS `open` / Windows `start` / Linux `xdg-open`; hidden over a remote connection
- **Reveal in file manager** — macOS `open -R` / Windows `explorer /select,` / Linux FileManager1 (falls back to opening the containing directory when the service is missing)

#### 4.3 File operations

- **New** — folder / file (empty), with automatic name avoidance on collision
- **Rename** — `F2`, pre-selecting everything except the extension
- **Duplicate** — creates “name copy” in the same directory
- **Cut / copy / paste** — the panel has its own clipboard and works across directories (`⌘C` / `⌘X` / `⌘V`)
- **Multi-select** — `⌘`-click to toggle, `⇧`-click for a range; batch operations act on the whole selection
- **Delete** — moves to the system trash after a confirmation, and is recoverable (`Delete` or `⌘⌫`)
- **Undo** — delete, rename, move and create can all be undone (last 20 steps) with `⌘Z` or **More → Undo**
- **Download** — the file lands in the browser's download directory
- **Compress / extract** — *Compress to ZIP* writes a sibling archive; `.zip` files can be *Extract here*; entries that try to escape the target directory are refused; archives are assembled by the host with `zlib`
- **Upload** — **only appears over a remote connection**; streams to the host disk (never buffered in memory) with progress, up to 512 MB per file
- **Drag and drop** — move / import / drag out of the window (see highlight 4)
- **Git badges** — inside a repository, coloured dots for modified / untracked / staged / deleted / conflicted, with a status tooltip. Read-only `git status --porcelain` with `GIT_OPTIONAL_LOCKS=0`; the index is never touched
- **Live refresh** — external changes appear in the list; a previewed file offers a reload prompt

#### 4.4 Search

- **Filter the current directory** — filters as you type, no host request
- **Recursive** — expands to the whole subtree; rows carry `name / parent / size`
- **Content search** — returns `file:line` plus the line text, with a line badge, a monospace snippet and match highlighting
- **Results reuse the view** — icons / list / grouped render the results directly; click to select, double-click to jump to the containing directory (a content hit opens the preview)
- **Budgets and feedback** — count badge, truncation marker, scanned entries and elapsed time; the empty state suggests a different keyword or enabling recursion

#### 4.5 DSH integration

- **Add as workspace** — right-click a folder, written into DSH's workspace list
- **Add to conversation** — right-click an image / text / PDF / Word / Excel / PPT file, sent as an attachment into the composer
- **Reference in composer** — inserts only `@path`, costing no context
- **Drag into the conversation** — drag the selection out of the list; it lands as an attachment or `@path`
- **Workspace switching** — the toolbar drop-down reads a live snapshot from `ctx.workspaces`

#### 4.6 Appearance and settings

- **Transition animations** — slide (default) / fade / zoom / rise / bounce; in-place refreshes only fade; automatically off when the system asks for reduced motion
- **Languages** — Chinese / English, default *Auto* (follows the system)
- **Settings centre** — **More → Options**, six groups (general / appearance / browsing / preview / tools / about): search, three layout presets, collapsible sections, auto-save and reset; the window adapts to small screens (reflows only below 720px)
- **Startup behaviour** — open location (last / home / workspace), restore last view, restore sidebar and pane, open the panel on launch
- **Updates** — check for updates, one-click install, version history and auto-check on launch (npm registry)
- **About** — version, author, build date and repository, read straight from `package.json`

#### 4.7 Keyboard shortcuts

> These work while the **file list has focus**; they do not fire inside inputs or the editor (`⌘S` being the exception — it only works in the editor).

- **Views** — `⌘1` / `⌘2` / `⌘3` (Windows: `Ctrl+1` / `2` / `3`)
- **Address bar** — `⌘L`
- **Move and open** — `↑` / `↓` to move the selection, `Enter` to open or preview, `Space` for Quick Look, `Backspace` to go up
- **Selection** — `⌘A` all, `⌘⇧A` none, `⌘⌥A` invert
- **Clipboard** — `⌘C` / `⌘X` / `⌘V`
- **Files** — `F2` renames, `Delete` (or `⌘⌫`) moves to the trash
- **Undo and save** — `⌘Z` undoes the last step, `⌘S` saves in the editor
- **Dismiss** — `Esc` closes an overlay, a menu, or clears the selection

#### 4.8 Context menu

| Where | Entries |
|:--|:--|
| File / folder | Preview (*Open* for folders), show details, open with default app, reveal in file manager, rename…, duplicate, copy, cut, copy path, copy relative path, copy name, download (files only), compress to ZIP, extract here (`.zip` only), move to trash |
| Files, extra | **Add to conversation** (image / text / PDF / Word / Excel / PPT), **Reference in composer** |
| Folders, extra | **Add as workspace** |
| Empty space | New folder…, new file…, paste, reveal current folder in file manager, refresh |

#### 4.9 Terminal

- **Where**: a Terminal button right after Sort in the toolbar, and Open in terminal on a folder context menu, which starts a shell in that directory.
- **Layout**: it docks between the file list and the status bar; drag its top grip to change the height, capped at half the window, and the height is remembered.
- **Tabs**: the header is a tab strip — one tab per shell, named after its folder (the full path is in the tooltip), and **double-clicking a tab name renames it**. The × closes that terminal and + opens another one; clicking a tab switches to it, and the shells you switch away from keep running.
- **What it runs**: a real pty — the bundled **node-pty** (macOS and Windows ConPTY), otherwise a `pty.fork` bridge through the host's `python3`. Colours and full-screen programs such as `vim` and `top` work, and dragging the dock passes the new size to the shell. Output is polled every 120 ms; keystrokes are batched every 12 ms.
- **Look**: 13 px font with a 1.5 line height, and the palette follows the app between light and dark; there are no extra settings.
- **Sessions**: only the close button ends the shell. Switching to a conversation and back reattaches the same shell and keeps what was on screen, and a terminal nobody has looked at for half an hour is reclaimed.
- **Limits**: desktop only (the button and menu item are hidden over a remote connection), at most three sessions.

---

### 5. Previewable file types

| Type | Extensions | How it renders | Limit |
|:--|:--|:--|:--|
| Images | `png` `jpg` `jpeg` `gif` `webp` `bmp` `ico` `svg` | `<img>` straight from `/raw`, no base64 | 8 MB |
| PDF | `pdf` | The browser's built-in reader, page and zoom controls, plus *open in a new window* | Browser-defined |
| Markdown | `md` `markdown` | Headings / bold-italic / inline code / links / lists (with task lists) / tables (with alignment) / quotes / fenced code (language labels) / rules / images | 512 KB |
| JSON | `json` | Formatted source view: line numbers, folding, indent guides, syntax colours; copy / expand / collapse all; falls back to source on failure | 512 KB |
| Tables | `csv` `tsv` | First row as header, quoted commas supported | 200 rows |
| Excel | `xlsx` `xlsm` | Parsed by the host (zip + XML), one tab per worksheet, first row as header | 500 rows (all worksheet columns) |
| Word | `docx` `docm` | Parsed by the host: headings / body / bullets / tables in document order, text only | 4000 blocks; tables 200 rows × 40 columns |
| HTML | `html` `htm` | Shown as source text (editable); the page is never rendered | 512 KB |
| Audio | `mp3` `wav` `m4a` `flac` `ogg` `opus` `aiff` | Native player | Browser-defined |
| Video | `mp4` `mov` `webm` `ogv` | Native player | Browser-defined |
| Text / code | any other text type | Monospace, read-only | 512 KB |
| Everything else | binaries and unsupported formats | Metadata plus *open with default app* | — |

**Editable**: text / Markdown / CSV / JSON (`.txt`, `.md`, `.csv`, `.json` and other text extensions).
**Not editable**: zip, images, media, XLSX, DOCX and anything else that cannot round-trip byte-for-byte — the button simply is not shown, so files cannot be damaged.

---

### 6. Platform support

| Capability | macOS | Windows | Linux |
|:--|:--:|:--:|:--:|
| Browse / preview / edit / upload / download / zip | ✅ verified | ⚠️ not verified on a real machine | ⚠️ not verified on a real machine |
| Open with default app | ✅ `open` | ✅ `cmd /c start` | ✅ `xdg-open` |
| Reveal in file manager | ✅ `open -R` | ✅ `explorer /select,` | ✅ FileManager1 (falls back to opening the directory) |
| Move to trash | ✅ `~/.Trash` | ✅ Recycle Bin via PowerShell, falling back to `~/.Trash` | ✅ freedesktop (`.trashinfo`, restorable) |
| Browse / restore inside the trash | ✅ | ✅ parses `$I` metadata for original names and locations | ✅ reads `.trashinfo` |
| Address bar paths | ✅ POSIX | ✅ drive letters and UNC | ✅ POSIX |
| Upload a whole folder | ✅ | ✅ | ✅ `webkitdirectory` (Chrome / Edge / Firefox; Safari degrades to picking files) |
| Terminal | ✅ real pty (node-pty / python3) | ✅ ConPTY (with node-pty; pipes otherwise) | ✅ real pty (node-pty / python3) |

> ⚠️ **Windows and Linux have not been verified end to end on real machines.** Both branches follow the platform conventions (Explorer's `/select,`, the PowerShell recycle-bin call, freedesktop's `files` + `info` layout) and are covered by “platform plan” test cases in `npm test` that check command and path construction — but nobody has clicked through them on real hardware.

**Requirements**: the DSH desktop app (web UI); no Python; Node ≥ 20 (provided by the DSH runtime); a browser with modern ES and CSS variable support (any Chrome / Edge / Safari from the last two years).

**Verified on**: DSH desktop **0.2.2-rc.5** · macOS · Chrome / Safari.

#### What changes when you access it remotely

When you use DSH from another machine over the LAN or a tunnel, actions that **run on the host and need a desktop session** are hidden automatically and the status bar shows “remote · local actions hidden”:

- Reveal in Finder / Explorer (including the empty-space menu and the button in the preview pane)
- Open with default app
- Move to trash (along with the *Delete* toolbar button and the `Delete` shortcut)

**Upload** is the reverse: it only appears remotely, because it is the channel that sends files *from your machine to the host*. Browsing, previewing, editing, downloading, zip handling, Git badges, add to conversation, reference in composer and add as workspace all stay.

The decision is made from the request's origin: a loopback Host counts as local; a browser whose platform differs from the host's OS (common with SSH port forwarding) is treated as remote.

---

### 7. Security boundaries

**Paths**

- Every path is `realpath()`-ed and then validated; `..` and symlinks cannot escape the browse root (the user's home directory). Escapes return **403**.
- Rename and create accept a single path segment only (`basename` validated), so separators are rejected.

**Authentication**

- All **30 host routes** are registered on DSH's `connection` service (`ctx.connection.fetch.register`). Authentication, Host / Origin checks and the browser session are enforced by the host; the plugin implements no auth of its own.

**Writes**

- Writes prefer DSH's `ctx.fs` (atomic write + version guard). This panel *is* a file manager and every write is an explicit user action, so the call declares the `danger-full-access` policy and is not limited by the workspace sandbox.
- If the file changed on disk after opening, the host returns **409** and the editor offers *reload* / *overwrite* instead of silently replacing it.
- When `ctx.fs` is unavailable or still refuses, it falls back to plain `node:fs`, so “a file you can read is a file you can save”.

**Transfer and extraction**

- ZIP extraction refuses any entry that tries to leave the target directory (`..`, absolute paths, symlink traversal).
- Uploads stream to disk (never fully in memory) with a **512 MB** per-file limit; downloads are read-only.

**HTML files**

- The pane shows the source and lets you edit it; scripts are never executed and nothing the page references is loaded. Use "open with default app" (or download it) to see it rendered in a browser.

**Preview and listing limits**

- **Directory entries** — 2000 per directory; the footer says when it is capped
- **Text preview / content search per file** — 512 KB
- **Image preview** — 8 MB
- **Excel / Word / CSV** — 500 rows / 4000 blocks (tables 200 rows) / 200 rows
- **Search** — 4000 entries, 200 hits, 4 seconds
- **Upload** — 512 MB

**Terminal**

- The terminal runs commands on the host machine, exactly like a shell there. It is only offered when the browser reached us over loopback; a remote browser gets 403.
- Closing the terminal or the panel ends the process, and at most three sessions are kept.

**Git**

- Read-only `git status --porcelain` with `GIT_OPTIONAL_LOCKS=0`; the index is never written and the working tree is never touched.

**Where data goes**

- The plugin makes no network requests, uploads nothing and calls no external API; every parser (XLSX / DOCX / ZIP) runs inside the host process on Node's standard library.
- UI preferences are written to browser localStorage only — nothing is stored in your home directory.

---

### 8. FAQ

#### The panel is blank or keeps spinning?

Usually the host side is not running, or the versions do not match. Reload the page with `⌘R` first; if that does not help, look for `/api/file-explorer` errors in the DSH host log and check that the plugin version matches your DSH version (see **More → About** in the panel).

#### Why can't I see `/etc`, `/tmp` or another user's home directory?

The browse root is fixed to the current user's home directory (`$HOME`). That is deliberate: every path is `realpath()`-ed and validated first, and escapes return 403. To work elsewhere, put the directory inside your home or create a symlink to it.

#### I changed the plugin code but nothing happened?

Client changes (`lib/client.js`): reload the page with `⌘R`. Host changes (`lib/index.js`): restart the DSH process.

#### Over a remote connection, “open with default app / reveal in Finder / delete” disappeared?

Those three actions run on the host's desktop, so they are hidden when the browser is not on that machine; the status bar shows “remote · local actions hidden”. Conversely, **upload** appears only in that situation (sending files from your machine to the host).

#### A file only shows “metadata”, or the preview says it is too large?

Check the support list in [section 5](#5-previewable-file-types): binaries and unsupported Office formats only get metadata plus *open with default app*. Text over 512 KB and images over 8 MB are truncated or announced instead of rendered; Excel stops at 500 rows and CSV at 200.

#### Where do deleted files go, and can I get them back?

They go to the **system trash** (macOS `~/.Trash`, the Windows Recycle Bin, the freedesktop trash on Linux) and can be restored from there. Inside the panel you can also press `⌘Z` to undo that deletion.

#### Why is there no “Upload” button when I am on the same machine?

The files are already on that disk, so *new file* / *paste* / dragging are more direct. Upload exists for the remote case, so it only appears there.

---

### 9. Feedback

- Repository: [https://github.com/MaxBill/dsh-file-explorer](https://github.com/MaxBill/dsh-file-explorer)
- Issues: [https://github.com/MaxBill/dsh-file-explorer/issues](https://github.com/MaxBill/dsh-file-explorer/issues)

When opening an issue, please include:

1. **System** (macOS / Windows / Linux and version) and browser version;
2. **Plugin version** (see **More → About** in the panel) and DSH version;
3. **Steps to reproduce** (which step, what you clicked, what you expected, what happened);
4. **Error output** — red errors in the host log or the browser console (F12 → Console);
5. **A screenshot** (the frame that shows the problem is best).

Known limitations: Windows / Linux are not verified on real machines (see [section 6](#6-platform-support)); DSH's own *file changes* and *checkpoints* features are not part of this plugin. For common questions, start with the [FAQ](#8-faq).

> ⭐ **If this plugin saves you a few steps**, a star on [GitHub](https://github.com/MaxBill/dsh-file-explorer) is appreciated — and if something feels awkward, please open an issue.

---

### 10. Appendix: development and maintenance

#### Development

```sh
npm test        # host HTTP API tests, run in a temp directory under $HOME and cleaned up afterwards
```

There is no build step: `lib/index.js` is plain ESM and `lib/client.js` is a hand-written `window.__ModuleLoader__` factory module. After changing client code, reload the page with ⌘R.

| File | Purpose |
|:--|:--|
| `lib/index.js` | Host side: registers the 25 `/api/file-explorer` routes on DSH's `connection` service, with every path `realpath`-ed into `$HOME` |
| `lib/client.js` | Browser side: registers the sidebar icon and the `main` panel; needs only the host's `react` plus a lazily loaded xterm |
| `cordis.patch.yml` | Bundle patch that inserts the Loader entry `dsh-file-explorer` |
| `assets/icons/` | 12 ready-to-use two-tone SVGs (`node scripts/export-icons.mjs` exports them from `SHAPES`) |
| `test/host-api.test.mjs` | Host API tests (including the three-platform command plans) |

#### Publishing to npm (maintainers)

A machine's registry is often set to a **CNPM mirror** (`registry.npmmirror.com`) — mirrors only accelerate reads; you cannot register, log in or publish through them. The official registry needs its own login:

```sh
npm login --registry=https://registry.npmjs.org/   # the account needs the @maxbill scope
npm publish                                        # publishConfig.registry already points at the official registry
npm view @maxbill/dsh-file-explorer version --registry=https://registry.npmjs.org/
```

`publishConfig` declares both `access: "public"` and the official `registry`, so a mirror configuration cannot be used by accident. Before publishing, make sure `version` matches the GitHub Release tag.

#### Branch model

- `main` — stable; only merged from `develop` through a pull request (branch protection is on: no force-push, no deletion).
- `develop` — day-to-day work; merge after the tests pass.

```sh
git switch develop
# ...change code, commit, run tests...
git push origin develop
gh pr create --base main --head develop

# after merging, align
git switch develop && git fetch origin && git reset --hard origin/main
```

#### Author and licence

- **Author** — **MaxBill** ([GitHub](https://github.com/MaxBill))
- **Repository** — [https://github.com/MaxBill/dsh-file-explorer](https://github.com/MaxBill/dsh-file-explorer)
- **Issues** — [https://github.com/MaxBill/dsh-file-explorer/issues](https://github.com/MaxBill/dsh-file-explorer/issues)
- **Licence** — [Apache License 2.0](LICENSE) © 2026 MaxBill

---

<sub>Apache-2.0 © 2026 MaxBill · <a href="https://github.com/MaxBill/dsh-file-explorer">GitHub</a> · <a href="https://github.com/MaxBill/dsh-file-explorer/issues">Issues</a></sub>
