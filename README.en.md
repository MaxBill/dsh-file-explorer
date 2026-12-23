<div align="center">

<img src="icon.svg" width="96" alt="File Explorer icon">

<h1>File Explorer</h1>

<p><a href="README.md">简体中文</a> | <a href="README.en.md">English</a></p>

<p><b>File Explorer: the file workspace inside DSH</b><br>
Browse, preview, edit, manage and open a terminal on your files, and hand them to the Agent — all in one panel</p>

<p>
<a href="https://www.npmjs.com/package/@maxbill/dsh-file-explorer"><img src="https://img.shields.io/npm/v/@maxbill/dsh-file-explorer?style=flat-square&label=version&color=3b6cf6" alt="version"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-f59e0b?style=flat-square" alt="license"></a>
<img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-6366f1?style=flat-square" alt="platform">
<a href="https://github.com/MaxBill/dsh-file-explorer"><img src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-8b5cf6?style=flat-square" alt="dsh"></a>
<img src="https://img.shields.io/badge/node-%E2%89%A5%2020-22a06b?style=flat-square" alt="node">
</p>

<p align="center"><b>Not another file window, but the native file workspace inside DSH.</b></p>
</div>

<p>
Browse, preview, edit, search, check Git status and open a multi-tab terminal in one panel; images, PDFs, Office files (including legacy .xls / .doc) and media are one click away, text, Markdown, CSV and JSON can be edited in place, and everyday file actions, archive/extract and the Trash are built in too. Right-click a folder to make it a DSH workspace, or drag a file into the current conversation as an @ reference or attachment and hand it straight to the Agent — no copying paths and no jumping between Finder and DSH. Available on macOS and Windows; default access covers your home folder and registered DSH workspaces, with an optional Enhanced mode.</p>

<div align="center">
<p>
<a href="#install">Install</a> ·
<a href="#features">Features</a> ·
<a href="#preview">Preview</a> ·
<a href="#faq">FAQ</a> ·
<a href="#feedback">Feedback</a> ·
<a href="#disclaimer">Disclaimer</a>
</p>

</div>

<p align="center"><img src="docs/screenshots/IMG_DSH_FILE_HOME_00.png" width="880" alt="File Explorer: sidebar, list view, git badges, info status bar and docked terminal"></p>

<p align="center"><img src="docs/screenshots/IMG_DSH_FILE_HOME_01.png" width="880" alt="File Explorer: grouped view, files grouped by type with per-group share and size"></p>

<p align="center"><img src="docs/screenshots/IMG_DSH_FILE_HOME_02.png" width="880" alt="File Explorer: glass material showing the desktop wallpaper through the grouped view"></p>


<h3 id="install" align="center">Install</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/icons/install-add.svg" width="30" height="30" alt=""><br><b>DSH plugin page</b><br><sub>Settings → Plugins → Add plugin, enter <code>@maxbill/dsh-file-explorer</code></sub></td>
<td align="center" width="33%"><img src="docs/icons/install-market.svg" width="30" height="30" alt=""><br><b>Plugin market</b><br><sub>Search for <code>MaxBill/dsh-file-explorer</code> in dshmarket</sub></td>
<td align="center" width="33%"><img src="docs/icons/install-cli.svg" width="30" height="30" alt=""><br><b>Command line</b><br><sub><code>dsh plugin --profile desktop add @maxbill/dsh-file-explorer</code></sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/install-github.svg" width="30" height="30" alt=""><br><b>GitHub source</b><br><sub><code>dsh plugin --profile desktop add github:MaxBill/dsh-file-explorer</code></sub></td>
<td align="center" width="33%"><img src="docs/icons/install-catalog.svg" width="30" height="30" alt=""><br><b>Plugin index</b><br><sub>Add index source <code>https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json</code>, then search <code>MaxBill/dsh-file-explorer</code> in Discover</sub></td>
<td align="center" width="33%"><img src="docs/icons/install-chat.svg" width="30" height="30" alt=""><br><b>Chat command</b><br><sub>Tell DSH: install this plugin: <code>https://github.com/MaxBill/dsh-file-explorer</code></sub></td>
</tr>
</table>

> 💡 Most file plugins stop at "you can see files". This one goes further: right-click a folder to make it a DSH workspace, or drop a file into the current chat — no Finder, no copying paths.

<h3 id="features" align="center">Features</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-views.svg" width="30" height="30" alt=""><br><b>Three views</b><br><sub>Icons / list / grouped layouts; column widths, sorting and hidden files are remembered</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-preview.svg" width="30" height="30" alt=""><br><b>Preview instantly</b><br><sub>Images / PDF / Office (including legacy .xls / .doc) / audio and video, plus Space for quick look</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-edit.svg" width="30" height="30" alt=""><br><b>Edit in place</b><br><sub>Small tweaks to text / Markdown / CSV / JSON; external changes are caught first</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-search.svg" width="30" height="30" alt=""><br><b>Find anything</b><br><sub>Filter the current folder, recurse into subfolders, search file contents with highlights</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-dsh.svg" width="30" height="30" alt=""><br><b>DSH integration</b><br><sub>Right-click a folder to make it a workspace; files dropped into chat become @ references or attachments and go straight to the Agent</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-keys.svg" width="30" height="30" alt=""><br><b>Shortcuts</b><br><sub>Space to preview, F2 to rename, ⌘L for the address bar, ⌘C / ⌘V to copy and paste, 1 / 2 / 3 to switch views</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-terminal.svg" width="30" height="30" alt=""><br><b>Built-in terminal</b><br><sub>A docked terminal with tabs and keep-alive sessions; 8 colour schemes plus font size, cursor and padding</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-git.svg" width="30" height="30" alt=""><br><b>Git badges</b><br><sub>Modified / added / deleted marks right next to names, folders included</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-trash.svg" width="30" height="30" alt=""><br><b>Trash</b><br><sub>Deletes go to the system trash; browse, restore or empty it, so a slip does not hurt</sub></td>
</tr>
</table>

> 💡 From browsing, previewing and editing to terminals, Git status and handing files to the Agent — nine everyday actions live in one panel, with no jumping between Finder and DSH.

<h3 id="preview" align="center">Feature preview</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_01.png" width="100%" alt="Three views"><br><sub>Three views</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_02.png" width="100%" alt="Preview instantly"><br><sub>Preview instantly</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_03.png" width="100%" alt="Edit in place"><br><sub>Edit in place</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_04.png" width="100%" alt="Find anything"><br><sub>Find anything</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_05.png" width="100%" alt="DSH integration"><br><sub>DSH integration</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_06.png" width="100%" alt="Shortcuts"><br><sub>Shortcuts</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_07.png" width="100%" alt="Built-in terminal"><br><sub>Built-in terminal</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_08.png" width="100%" alt="Git badges"><br><sub>Git badges</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_09.png" width="100%" alt="Trash"><br><sub>Trash</sub></td>
</tr>
</table>

<h3 id="faq" align="center">FAQ</h3>

<table>
<tr>
<td align="center" width="50%"><b>Question</b></td>
<td align="center" width="50%"><b>Answer</b></td>
</tr>
<tr>
<td width="50%"><b>A:</b> Can’t open a DSH workspace, another drive, or folders such as <code>/etc</code> or <code>/tmp</code>?</td>
<td width="50%"><b>Q:</b> By default you can browse your home folder + workspaces registered in DSH (plus Trash). Go to Settings → Startup → Plugin startup settings and switch to “Enhanced” to reach every folder the OS allows; applies immediately after confirmation</td>
</tr>
<tr>
<td width="50%"><b>A:</b> The plugin market or index cannot find it?</td>
<td width="50%"><b>Q:</b> Make sure the search name is <code>MaxBill/dsh-file-explorer</code></td>
</tr>
<tr>
<td width="50%"><b>A:</b> Is Linux supported?</td>
<td width="50%"><b>Q:</b> Linux support exists, but has not been fully verified on real hardware. If you run into problems, report them in Issues</td>
</tr>
</table>

<h3 id="feedback" align="center">Feedback</h3>

<table>
<tr>
<td colspan="2" align="center" valign="top"><img src="docs/icons/info-repo.svg" width="26" height="26" alt=""><br><b>Repository</b><br><a href="https://github.com/MaxBill/dsh-file-explorer">github.com/MaxBill/dsh-file-explorer</a><br><sub>Source, docs, releases and changelog</sub></td>
<td colspan="2" align="center" valign="top"><img src="docs/icons/info-issue.svg" width="26" height="26" alt=""><br><b>Issues</b><br><a href="https://github.com/MaxBill/dsh-file-explorer/issues">github.com/MaxBill/dsh-file-explorer/issues</a><br><sub>Bug reports, feature requests or usage questions</sub></td>
</tr>
<tr>
<td colspan="4" align="center"><b>When opening an issue, please include</b></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-system.svg" width="24" height="24" alt=""><br><b>System and browser</b><br><sub>macOS / Windows / Linux version and browser version<br>e.g. macOS 14.6 / Chrome 130</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-version.svg" width="24" height="24" alt=""><br><b>Version info</b><br><sub>Plugin version (More → Options) and DSH version<br>e.g. plugin 1.4.10 / DSH 1.x</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-steps.svg" width="24" height="24" alt=""><br><b>Steps to reproduce</b><br><sub>Which step, what you clicked, what you expected, what happened</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-shot.svg" width="24" height="24" alt=""><br><b>Screenshot</b><br><sub>The frame that best shows the problem</sub></td>
</tr>
</table>

<h3 id="disclaimer" align="center">Disclaimer</h3>

1. This is a community open-source project. It is not affiliated with, endorsed by, or partnered with DeepSeek / DeepSeek Harness, and all product names and trademarks belong to their respective owners.
2. The plugin is provided free of charge as open source. I do my best to keep it stable in common environments, but cannot promise it fits every system or configuration — please try it in a test folder first.
3. It can delete, move and overwrite files, and some deletions are irreversible. Please back up important data before use; to the extent permitted by law, the author accepts no liability for any data loss or damage arising from its use.
4. Released under the Apache-2.0 license; its warranty and liability limitations apply.
5. Please comply with the laws of your region and the terms of the systems you use, and do not use the plugin for unlawful purposes.
