<div align="center">

<img src="icon.svg" width="96" alt="文件管理器图标">

<h2>文件管理器 · dsh-file-explorer</h2>

<p><a href="README.md">简体中文</a> | <a href="README.en.md">English</a></p>

<p><b>文件管理器：DSH 里的文件工作台</b><br>
文件浏览、预览、编辑、操作、开终端、把文件交给 Agent（AI 助手），一个面板全部搞定</p>

<p>
<a href="https://www.npmjs.com/package/@maxbill/dsh-file-explorer"><img src="https://img.shields.io/npm/v/@maxbill/dsh-file-explorer?style=flat-square&label=version&color=3b6cf6" alt="version"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square" alt="license"></a>
<a href="#六平台支持"><img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey?style=flat-square" alt="platform"></a>
<a href="https://github.com/MaxBill/dsh-file-explorer"><img src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-6f42c1?style=flat-square" alt="dsh"></a>
<img src="https://img.shields.io/badge/node-%E2%89%A5%2020-339933?style=flat-square" alt="node">
</p>

<p>
<a href="#二安装与卸载">安装</a> ·
<a href="#三特色功能">特色</a> ·
<a href="#四全部功能列表">功能</a> ·
<a href="#五可预览的文件类型">预览类型</a> ·
<a href="#八常见问题faq">FAQ</a>
</p>

</div>

<p align="center"><img src="docs/hero-1.3.png" width="880" alt="文件管理器：左侧栏 + 列表视图 + git 角标 + 信息型状态栏 + 底部终端"></p>

<table>
<tr>
<td align="center">🗂️<br><b>三种视图</b><br><sub>图标 / 列表 / 分类三种排布，列宽、排序与隐藏文件都记得住</sub></td>
<td align="center">👀<br><b>点开就预览</b><br><sub>图片、PDF、Office、音视频都能直接看，空格还能快速预览</sub></td>
<td align="center">✏️<br><b>就地编辑</b><br><sub>文本 / Markdown / CSV / JSON 小改一下，外部改动会先拦下</sub></td>
</tr>
<tr>
<td align="center">🔍<br><b>找得到</b><br><sub>当前目录筛选、递归子目录，还能按文件内容搜索并高亮</sub></td>
<td align="center">🤝<br><b>与 DSH 打通</b><br><sub>文件夹一键变工作区，文档一键进当前对话，省掉访达</sub></td>
<td align="center">🖱️<br><b>拖拽即整理</b><br><sub>拖到文件夹移动、从系统拖入导入、拖出窗口保存原文件</sub></td>
</tr>
</table>

> 💡 多数文件插件停在「能看文件」。这个多走一步：看完文件，右键就能把它变成 DSH 工作区，或丢进当前对话 —— 中间不用开访达、不用复制路径。

**30 秒装上**

`dsh plugin --profile desktop add @maxbill/dsh-file-explorer`

---
### 目录

[介绍](#一插件介绍) · [安装](#二安装与卸载) · [特色](#三特色功能) · [功能](#四全部功能列表) · [预览类型](#五可预览的文件类型) · [平台](#六平台支持) · [安全](#七安全边界) · [FAQ](#八常见问题faq) · [反馈](#九问题反馈) · [开发](#十附录开发与维护)

---

### 一、插件介绍

**它是什么**：一个装进 DeepSeek Harness 的文件管理器。装上后左侧栏多一个「文件管理器」入口，点开在主栏占一整块面板，浏览器里就能完成日常的文件浏览、预览、整理与传输。

**它解决什么**：DSH 里经常要「把某个目录给 agent 用」或「把某份文档发给 agent 看」。原本的动线是：开访达 → 找到文件 → 复制路径 → 回 DSH → 添加工作区 / 拖附件。这个插件把这几步缩短成面板里的右键和拖拽。

**它的定位**：

- **本地优先**：读写的是宿主这台机器的磁盘，浏览根固定为当前用户主目录（`$HOME`），不是云盘、不是远端。
- **只做文件管理**：不做终端、编辑器、Git 客户端；预览与编辑为了解决「看清楚 + 小改一下」，复杂编辑仍建议用专业工具。
- **与 DSH 同构**：路径解析、鉴权、会话、工作区都复用 DSH 自己的能力（`ctx.connection`、`ctx.fs`、`ctx.workspaces`），不另建一套。

**它不做什么**（免得装完再失望）：

- **不出主目录**：浏览根固定为当前用户主目录 `$HOME`，`/etc`、`/tmp`、别人的家目录都看不到（越界直接 403）。想管别的目录，放进主目录或做符号链接。
- **不做终端 / 代码编辑器 / Git 客户端**：预览是为了「看清楚」，编辑是为了「小改一下」；复杂改动请用专业工具。
- **不接管系统文件关联**：双击仍按操作系统默认程序打开，插件不修改任何系统设置。
- **Windows / Linux 分支已实现但未实机验收**（见[第六节](#六平台支持)）。

**它长什么样**：左侧目录树区 + 右侧预览/详情区，中间是列表。三种视图（图标 / 列表 / 分类）、实时搜索、拖拽、右键菜单一应俱全。

> 🧩 **和 DSH 自带的文件侧栏不冲突**：自带侧栏是「按工作区看代码」的树；这里是「按目录管文件」的面板 —— 能预览、能整理、能把文件夹变成工作区、把文档变成附件。两个可以同时开着用。

---

### 二、安装与卸载

插件包名 **`@maxbill/dsh-file-explorer`**（npm 上 `dsh-file-explorer` 已被他人占用，因此走 scope）。三种装法任选其一。

#### ① 从 GitHub（免 npm）

```sh
git clone https://github.com/MaxBill/dsh-file-explorer.git ~/.dsh/plugins/dsh-file-explorer
dsh plugin --profile desktop add link:$HOME/.dsh/plugins/dsh-file-explorer
```

#### ② 从 npm

已发布：[https://www.npmjs.com/package/@maxbill/dsh-file-explorer](https://www.npmjs.com/package/@maxbill/dsh-file-explorer)

```sh
dsh plugin --profile desktop add @maxbill/dsh-file-explorer
```

> 国内若把 registry 设成了 CNPM 镜像，装依赖时显式带官方源亦可：
> `npm i @maxbill/dsh-file-explorer --registry=https://registry.npmjs.org/`

#### ③ 手动写进 profile

```jsonc
// ~/.dsh/profiles/<profile>/package.json
{
  "dependencies": { "@maxbill/dsh-file-explorer": "link:../../plugins/dsh-file-explorer" },
  "dsh": { "profile": { "bundles": [ "@maxbill/dsh-file-explorer" ] } }
}
```

然后在该 profile 目录执行 `pnpm install`，重启 DSH。

#### 安装后怎么确认

- 左侧栏出现「**文件管理器**」入口，点开是面板而不是空白标签页。
- 面板底部的状态栏显示当前目录条目数；右侧工具栏能切换视图。
- 浏览器里改了插件代码（`lib/client.js`）需要 **⌘R / Ctrl+R 重载页面** 才生效；宿主端（`lib/index.js`）改动要重启 DSH。
- Loader 里的**条目 id 仍是 `dsh-file-explorer`**（`cordis.patch.yml` 的 `id:`），加载的模块名才是 scoped 包名。

#### 升级

重新执行一次安装命令（`dsh plugin --profile desktop add @maxbill/dsh-file-explorer`）或更新 dependency 后 `pnpm install`，再重启 DSH。版本号见 [npm](https://www.npmjs.com/package/@maxbill/dsh-file-explorer) 与 [Releases](https://github.com/MaxBill/dsh-file-explorer/releases)，两者 tag 一致。

#### 卸载

从 `dsh.profile.bundles` 与 `dependencies` 中删掉 `@maxbill/dsh-file-explorer`，再跑一次 `pnpm install`，重启 DSH。插件不在磁盘上留下缓存或配置（界面偏好存在浏览器 localStorage，清站点数据即可）。

#### 装好后 60 秒上手

1. **打开面板**：左侧栏点「文件管理器」，进到任意一个项目目录。
2. **把目录交给 agent**：右键文件夹 → **添加为工作区**；之后在 DSH 里新建会话，agent 的读写、终端、检索都落在它下面。
3. **把文件发给 agent**：右键一份文档 → **添加到会话**（内容进输入框）或 **引用到输入框**（只插 `@路径`，省 token）。
4. **顺手看一眼**：选中文件按 `空格` 快速预览；右侧面板点「编辑」小改后 `⌘S` 保存。

四个动作都试过，基本就摸清这个插件的用法了。

---

### 三、特色功能

#### 1. 与 DSH 打通：五个「接着干活」的动作

- **添加为工作区** —— 文件夹右键：该目录立刻出现在 DSH 工作区列表，新会话的读写 / 终端 / 检索都落在它下面
- **添加到会话** —— 文件右键（图片 / 文本 / PDF / Word / Excel / PPT）：文件作为**内容**进当前对话的输入框，等同拖入附件
- **引用到输入框** —— 文件右键：只插入 `@/绝对/路径`，内容**不进上下文**，agent 需要时自己读 —— 省 token，也不受附件大小限制
- **拖进会话** —— 选中后拖出列表：面板底部浮出「松手加入当前会话」，文件和文件夹分别以附件 / `@路径` 落地
- **一键切工作区** —— 工具栏左侧：列出本机全部工作区与当前项，选一个面板直接跳过去；末尾可「把当前文件夹添加为工作区」

![添加为工作区](docs/workspace-menu.png) ![添加到会话](docs/session-menu.png)

*文件夹右键 → 添加为工作区 · 文档右键 → 添加到会话*

![拖着文件进会话](docs/drag-session.png) ![工作区下拉](docs/workspace-switch.png)

*拖着文件进会话 · 工具栏一键切工作区*

#### 2. 预览覆盖广，且不依赖第三方解析库

- **XLSX / DOCX 由宿主自己解析**（zip + XML），不引第三方库，不联网、不做格式转换。
- **Markdown**：标题、粗斜体、行内代码、链接、列表（含任务清单）、**表格（含列对齐）**、引用、代码块（带语言标签）、分割线、图片。
- **JSON**：格式化源码视图 —— 行号栏、分支折叠（`[ … ]`）、缩进导轨、键 / 字符串 / 数字 / 布尔 / null 分色；工具栏「复制 / 展开全部 / 折叠全部」；解析失败退回源码并说明原因。
- **图片 / PDF / HTML / 音视频**：图片直连 `/raw` 不转 base64；PDF 用浏览器阅读器；HTML 只显示源码（不执行页面脚本，本地页面不会被渲染）；音视频用原生播放器。
- **空格快速预览（Quick Look）**：选中任意条目按空格，居中浮层直接看内容，再按空格 / `Esc` 关闭，点外部也关。

![空格快速预览](docs/quick-look.png)

*空格快速预览：选中文件按空格，浮层直接看内容；按 Esc 或点外部关闭*

![Excel 预览](docs/preview-sheet.png)

*右侧面板直接看 XLSX：按工作表分页签，首行作表头，不用装 Office*

![面板内编辑](docs/editor.png)

*面板内编辑*

#### 3. 搜索：当前目录 / 递归 / 内容

- 搜索框右侧两个开关：**递归子目录**、**按内容搜索**（返回 `文件:行号` + 该行文本）。
- 结果**沿用当前视图**：图标视图出磁贴、列表视图出带「类型 / 大小 / 修改时间」的行、分类视图按类型分组，不另做一套样式。
- 命中关键词高亮；内容命中在磁贴上加行号角标、在行内加一行等宽片段；列表上方一行徽章显示数量 / 模式 / 是否截断与扫描耗时。
- 预算：目录 4000 项、命中 200 条、4 秒、单文件 512 KB，自动跳过 `.git`、`node_modules` 等。

![递归与内容搜索](docs/search.png)

*内容搜索：命中行号 + 等宽片段 + 关键词高亮，结果沿用当前视图*

#### 4. 拖拽三向互通

- **面板内拖到文件夹行** —— **移动**（拖到空白处 = 移到当前目录；禁止拖进自己的子目录）
- **从系统拖文件进面板** —— **导入**到当前目录，带进度（本机也生效，不再只在远程出现）
- **桌面端把文件行拖出窗口** —— 交给访达 / 资源管理器**保存原文件**（Chromium 的 `DownloadURL`；不支持时降级为路径文本）

#### 5. 实时刷新：外部改了也能看见

- 每 **1.6 秒**比对一次廉价指纹（目录 mtime + 条目数、预览文件 mtime + 大小），页面隐藏时暂停。
- 目录变了 → 列表自动刷新并保留选中项；预览中的文件变了 → 出现「**已变更 · 重新加载**」提示，不会覆盖你正在编辑的草稿。

#### 6. 面板内编辑 + 冲突保护

- 文本 / Markdown / CSV / JSON 可点「编辑」直接改，`⌘S` 保存，脏标记提示未保存，保存按钮左侧显示行数。
- 写入走 DSH 的 `ctx.fs`（原子写 + 版本守卫）：文件被外部改过时宿主返回 **409**，编辑器给「重新加载 / 覆盖保存」二选一，不静默覆盖。
- 二进制扩展名（zip / 图片 / 音视频等）不给编辑入口，避免把无法往返的字节写回去。

#### 7. 左侧栏工作台 · git 角标 · 信息型状态栏

- **左侧栏** —— 常用（桌面 / 文稿 / 下载 / 图片 / 音乐 / 影片，只列真实存在的）、收藏（文件夹右键即可加入）、工作区三组；宽度可拖（190–360，双击复位），记在浏览器里，每个面板独立。
- **git 角标** —— 列表 / 图标 / 分类三种视图都给改动文件打点：修改（黄）、新增（灰蓝）、重命名（蓝）、未跟踪（绿）、冲突（红）；**目录**只要里面有任何改动就显示灰点（一次预计算，不做逐行扫描）。
- **自动刷新** —— 宿主 /watch 顺带返回仓库 .git/index 的指纹，索引一变就静默重拉 git status，不用切目录；大仓库按 git status 耗时自适应降频（5s → 15s → 60s），页面隐藏时暂停。
- **分支显示** —— 状态栏显示 ⎇ develop · 8，悬停看仓库路径，点击复制分支名。
- **信息型状态栏** —— 左：17 项 · 8 文件夹 / 9 文件、文件合计大小、所在磁盘剩余空间；中：已选数量与总大小、剪贴板（带来源目录，点击清空）、搜索命中数与时延；右：git、当前视图与排序、⌘K / 空格 快捷键提示（点一次永久隐藏）。

![左侧栏与状态栏](docs/hero-1.3.png)

*左侧栏三组入口 + 右侧状态栏（目录构成、合计、剩余空间、git 分支、快捷键提示）*

#### 8. 依赖很少、没有构建步骤

- 宿主端是普通 ESM（`lib/index.js`），浏览器端是手写的 `window.__ModuleLoader__` 工厂模块（`lib/client.js`），**没有打包步骤**，改完重载页面即生效。
- 前端唯一的第三方依赖是终端渲染器 **@xterm/xterm**：宿主按需从 `node_modules` 交给页面，不打进 client 模块。
- 真 PTY 用的 **node-pty** 预编译（macOS arm64/x64、Windows x64）已随插件打包在 `vendor/node-pty`，安装时不用再下载或编译；加载失败时回退到 `python3` 中继，再不行退到管道。
- XLSX / DOCX / ZIP 的解析都在宿主用 Node 标准库完成；终端用宿主自带的 `/usr/bin/python3` 建 PTY，不需要编译原生模块。

---

### 四、全部功能列表

> 浏览与导航 · 预览详情编辑 · 文件操作 · 搜索 · DSH 集成 · 外观设置 · 快捷键 · 右键菜单

#### 4.1 浏览与导航

- **三种视图** —— 图标（104px 网格，名字最多两行、中文按双倍宽度截断）、列表（名称 / 类型 / 大小 / 修改时间，列宽可拖、双击恢复）、分类（按类型分组，彩色概览条 + 分组计数与总大小，可折叠）
- **左侧栏** —— 常用 / 收藏 / 工作区三组，宽度可拖；常用只列真实存在的系统目录，收藏支持文件夹右键加入，工作区一键跳转
- **面包屑** —— 显示完整路径层级，可点击任意一级跳转
- **地址栏** —— 双击面包屑或 `⌘L` 变成输入框，支持绝对路径、相对路径、`~`、`..`；`Esc` 取消；越出主目录被拒绝
- **上一级 / 主目录 / 刷新** —— 工具栏三个按钮，`Backspace` 等价「上一级」
- **排序** —— 名称 / 类型 / 大小 / 修改时间，文件夹恒在前；**筛选** 按名称实时筛当前目录
- **隐藏文件** —— 一键显示 / 隐藏以点开头的条目
- **状态栏** —— 左：条目数与文件夹/文件拆分、文件合计大小、磁盘剩余空间；中：已选数量与总大小、剪贴板与来源、搜索命中数与耗时；右：git 分支与变更数、当前视图与排序、快捷键提示
- **记忆** —— 隐藏文件开关、视图、分组样式、右侧面板模式、语言、动画、列宽、上次目录都存在浏览器里

![图标视图](docs/icon-view.png) ![分类视图](docs/grouped.png)

*图标视图 · 分类视图*

#### 4.2 预览、详情与编辑

- **右侧面板** —— 按扩展名分流渲染（见[第五节](#五可预览的文件类型)），默认收起，工具栏最右按钮展开
- **详情模式** —— 名称 / 类型 / 大小 / 位置 / 创建时间 / 修改时间 / 权限；文件夹额外给条目数
- **Quick Look** —— 空格弹出居中浮层，复用自己的渲染器，不额外读盘两次
- **面板内编辑** —— 文本 / Markdown / CSV / JSON；`⌘S` 保存；行数、脏标记；409 冲突二选一
- **用默认应用打开** —— macOS `open` / Windows `start` / Linux `xdg-open`；远程访问时隐藏
- **在访达中显示** —— macOS `open -R` / Windows `explorer /select,` / Linux FileManager1（服务缺失时退回打开所在目录）

#### 4.3 文件操作

- **新建** —— 文件夹 / 文件（空文件），重名自动避让
- **重命名** —— `F2`，预选不含扩展名的部分
- **复制副本** —— 在同目录生成 `名称 副本`
- **剪切 / 复制 / 粘贴** —— 面板自带剪贴板，跨目录可用（`⌘C` / `⌘X` / `⌘V`）
- **多选** —— `⌘` 点按增减、`⇧` 点按选一段；批量操作按整个选区执行
- **删除** —— 移到系统废纸篓，先确认，可找回（`Delete` 或 `⌘⌫`）
- **撤销** —— 删除、重命名、移动、新建都能撤销（最近 20 步），`⌘Z` 或 **更多 → 撤销**
- **下载** —— 文件落到浏览器下载目录
- **压缩 / 解压** —— 「压缩为 ZIP」在同目录生成同名包；`.zip` 可「解压到此处」，拒绝跳出目标目录的条目；ZIP 由宿主 `zlib` 拼装
- **上传** —— **仅远程访问时出现**，流式写入宿主磁盘（不进内存），带进度，单文件上限 512 MB
- **拖拽** —— 移动 / 导入 / 拖出窗口（见特色功能 4）
- **Git 角标** —— 仓库内显示已修改 / 未跟踪 / 已暂存 / 已删除 / 冲突彩色圆点，悬停看状态；只读 `git status --porcelain`，`GIT_OPTIONAL_LOCKS=0`，绝不碰索引
- **实时刷新** —— 外部改动自动出现在列表；预览变更给出重新加载提示

#### 4.4 搜索

- **当前目录筛选** —— 输入即筛，不请求宿主
- **递归子目录** —— 扩到整棵子树，结果列表带 `名称 / 父目录 / 大小`
- **内容搜索** —— 返回 `文件:行号` + 该行文本，行号角标 + 等宽片段 + 命中高亮
- **结果复用视图** —— 图标 / 列表 / 分类三种视图直接渲染结果，点击选中、双击跳到所在目录并选中（内容命中直接打开预览）
- **预算与提示** —— 数量徽章、截断标记、扫描项数与耗时；空态给出「换个关键词 / 打开递归」提示

#### 4.5 与 DSH 的集成

- **添加为工作区** —— 文件夹右键，写入 DSH 工作区列表
- **添加到会话** —— 图片 / 文本 / PDF / Word / Excel / PPT 右键，作为附件进输入框
- **引用到输入框** —— 只插入 `@路径`，不占上下文
- **拖进会话** —— 选中拖出列表，落点为附件或 `@路径`
- **工作区切换** —— 工具栏左侧下拉，读 `ctx.workspaces` 实时快照

#### 4.6 外观与设置

- **切换动画** —— 滑动（默认）/ 淡入 / 缩放 / 上浮 / 回弹；原地刷新只淡入；系统「减弱动态效果」时自动关闭
- **多语言** —— 中文 / English，默认「自动」跟随系统
- **设置中心** —— **更多 → 选项**，六组页面（通用 / 外观 / 浏览 / 预览 / 工具 / 关于）：搜索设置、三套布局预设、分组折叠、自动保存与「恢复默认」；窗口随屏幕自适应（≤720px 才重排）
- **启动行为** —— 打开位置（上次 / 主目录 / 工作区）、恢复上次视图、恢复侧栏与面板、启动时自动打开面板
- **版本更新** —— 检查更新、一键安装、版本历史与启动自动检查（读 npm registry）
- **关于** —— 品牌卡、项目信息、链接与致谢，直接读 `package.json`

#### 4.7 键盘快捷键

> 以下快捷键在**文件列表获得焦点时**生效；输入框内、编辑器内不触发（`⌘S` 例外，只在编辑器里生效）。

- **视图** —— `⌘1` / `⌘2` / `⌘3`（Windows 用 `Ctrl+1` / `2` / `3`）
- **地址栏** —— `⌘L`
- **移动与打开** —— `↑` / `↓` 移动选择，`Enter` 打开或预览，`空格` 快速预览，`Backspace` 上一级
- **选择** —— `⌘A` 全选，`⌘⇧A` 全部取消，`⌘⌥A` 反选
- **剪贴板** —— `⌘C` / `⌘X` / `⌘V`
- **文件** —— `F2` 重命名，`Delete`（或 `⌘⌫`）移到废纸篓
- **撤销与保存** —— `⌘Z` 撤销上一步，`⌘S` 编辑器内保存
- **退出** —— `Esc` 关闭浮层 / 菜单 / 清空选择

#### 4.8 右键菜单

| 位置 | 条目 |
|:--|:--|
| 文件 / 文件夹 | 预览（文件夹为「打开」）、显示详情、用默认应用打开、在访达中显示、重新命名…、复制副本、拷贝、剪切、复制路径、复制相对路径、复制名称、下载（仅文件）、压缩为 ZIP、解压到此处（仅 `.zip`）、移到废纸篓 |
| 文件额外 | **添加到会话**（图片 / 文本 / PDF / Word / Excel / PPT）、**引用到输入框** |
| 文件夹额外 | **添加为工作区** |
| 空白处 | 新建文件夹…、新建文件…、粘贴、在访达中显示当前文件夹、刷新 |

#### 4.9 终端

- **入口**：工具栏「排序」之后的「终端」按钮；文件夹右键「在终端打开」，直接在该目录起一个 shell。
- **位置**：停在文件区与状态栏之间，拖动顶部把手可调高度，**最高不超过窗口一半**，高度记在浏览器里。
- **页签**：标题栏就是标签栏 —— 每个终端一个标签（名字取目录名，完整路径在悬停提示里），**双击标签名可以改名**；点 × 关掉这个终端、点 + 再开一个；标签之间点一下就切换，切走的终端在后台继续跑。
- **能力**：真 PTY —— 插件自带 `node-pty` 预编译（macOS / Windows 的 ConPTY），其它平台用 `python3` 的 `pty.fork` 中继，都可跑彩色输出与 `vim` / `top` 这类全屏程序，拖动高度会同步窗口大小；输出按 120 ms 轮询拉取，输入按 12 ms 合并发送。
- **外观**：字号 13、行高 1.5，配色跟随界面深浅自动切换，不提供额外设置。
- **会话**：点 × 关闭终端才结束 shell；切到会话再切回来会接回同一个 shell，屏幕内容保留；半小时无人查看的终端自动回收。
- **限制**：仅桌面端可用（远程访问时按钮与菜单项隐藏）；同时最多保留 3 个会话。

---

### 五、可预览的文件类型

| 类型 | 扩展名 | 渲染方式 | 上限 |
|:--|:--|:--|:--|
| 图片 | `png` `jpg` `jpeg` `gif` `webp` `bmp` `ico` `svg` | `<img>` 直连 `/raw`，不转 base64 | 8 MB |
| PDF | `pdf` | 浏览器自带阅读器，可翻页缩放，附「在新窗口打开」 | 浏览器决定 |
| Markdown | `md` `markdown` | 标题 / 粗斜体 / 行内代码 / 链接 / 列表（含任务清单）/ 表格（含列对齐）/ 引用 / 代码块（语言标签）/ 分割线 / 图片 | 512 KB |
| JSON | `json` | 格式化源码视图：行号、折叠、缩进导轨、语法分色；复制 / 展开全部 / 折叠全部；失败退回源码 | 512 KB |
| 表格 | `csv` `tsv` | 首行表头，支持引号内逗号 | 200 行 |
| Excel | `xlsx` `xlsm` | 宿主解析 zip+XML，按工作表分页签，首行表头 | 500 行（列按工作表实际列数） |
| Word | `docx` `docm` | 宿主解析：标题 / 正文 / 项目符号 / 表格按文档顺序还原，只取文字 | 4000 个块；表格 200 行 × 40 列 |
| HTML | `html` `htm` | 以源码方式显示（可编辑），不内嵌渲染页面 | 512 KB |
| 音频 | `mp3` `wav` `m4a` `flac` `ogg` `opus` `aiff` | 原生播放器 | 浏览器决定 |
| 视频 | `mp4` `mov` `webm` `ogv` | 原生播放器 | 浏览器决定 |
| 文本 / 代码 | 其余文本类 | 等宽只读 | 512 KB |
| 其他 | 二进制、未支持格式 | 元信息 + 「用默认应用打开」 | — |

**可编辑**：文本 / Markdown / CSV / JSON（`.txt` `.md` `.csv` `.json` 等文本扩展名）。
**不可编辑**：zip、图片、音视频、XLSX、DOCX 等无法完整往返的格式 —— 按钮不出现，避免损坏文件。

---

### 六、平台支持

| 能力 | macOS | Windows | Linux |
|:--|:--:|:--:|:--:|
| 浏览 / 预览 / 编辑 / 上传 / 下载 / 压缩解压 | ✅ 已实测 | ⚠️ 未实机验收 | ⚠️ 未实机验收 |
| 用默认应用打开 | ✅ `open` | ✅ `cmd /c start` | ✅ `xdg-open` |
| 在文件管理器中显示 | ✅ `open -R` | ✅ `explorer /select,` | ✅ FileManager1（服务缺失退回打开目录） |
| 移到废纸篓 | ✅ `~/.Trash` | ✅ 系统回收站（PowerShell，失败退回 `~/.Trash`） | ✅ freedesktop（`.trashinfo`，可还原） |
| 回收站内浏览 / 还原 | ✅ | ✅ 解析 `$I` 元数据，显示原文件名与原位置 | ✅ 读取 `.trashinfo` |
| 地址栏路径 | ✅ POSIX | ✅ 盘符与 UNC | ✅ POSIX |
| 上传整个文件夹 | ✅ | ✅ | ✅ `webkitdirectory`（Chrome / Edge / Firefox；Safari 退化为选文件） |
| 终端 | ✅ 真 PTY（内置 node-pty / python3） | ✅ ConPTY（内置 node-pty） | ✅ 真 PTY（python3） |

> ⚠️ **Windows 与 Linux 尚未实机完整验收**。两条分支按各自官方约定实现（Explorer 的 `/select,`、回收站的 `SendToRecycleBin`、freedesktop 的 `files`+`info` 目录结构），并在 `npm test` 里用「平台计划」用例模拟验证命令与路径拼接，但没有在真机点过一遍。

**环境要求**：DSH 桌面版（Web 界面）；Python 不需要，Node ≥ 20（随 DSH 运行时提供）；浏览器需支持现代 ES 与 CSS 变量（Chrome / Edge / Safari 近两年版本均可）。

**验证环境**：DSH 桌面版 **0.2.2-rc.5** · macOS · Chrome / Safari。

#### 远程访问时的差异

通过 LAN 或隧道用浏览器访问时，**在宿主上执行且需要桌面会话**的动作会自动隐藏，状态栏显示「远程访问 · 本机操作已隐藏」：

- 在访达 / 资源管理器中显示（含空白处菜单与预览面板底部按钮）
- 用默认应用打开
- 移到废纸篓（连带工具栏「删除」与 `Delete` 快捷键）

**上传**反过来只在远程出现 —— 它才是把本机文件送到宿主的通道。浏览、预览、编辑、下载、压缩解压、Git 角标、添加到会话、引用到输入框、添加为工作区都保留。

判定方式：宿主 `/env` 返回请求来源，Host 为回环地址即视为本机；浏览器与宿主系统不一致（常见于 SSH 端口转发）也按远程处理。

---

### 七、安全边界

**路径**

- 所有路径先 `realpath()` 再校验，`..` 与符号链接都逃不出浏览根目录（当前用户主目录），越界返回 `403`。
- 重命名、新建只用单段名字（`basename` 校验），不允许带分隔符。

**鉴权**

- 宿主端 **30 条路由**全部注册在 DSH 的 `connection` 服务上（`ctx.connection.fetch.register`），鉴权、Host / Origin 校验、浏览器登录态由宿主统一把关，插件不自己实现认证。

**写入**

- 优先走 DSH 的 `ctx.fs`（原子写 + 版本守卫）。面板是文件管理器，写入是用户的显式操作，因此调用时显式声明 `danger-full-access` 策略、不受工作区沙箱限制。
- 文件在打开后被外部改过时返回 **409**，编辑器给「重新加载 / 覆盖保存」而不是静默覆盖。
- `ctx.fs` 不可用或仍拒绝时退回普通 `node:fs` 写入，保证「能读到的文件就一定能保存」。

**传输与解压**

- ZIP 解压会拒绝任何试图跳出目标目录的条目（`..`、绝对路径、符号链接穿越）。
- 上传流式落盘（不整块进内存），单文件上限 **512 MB**；下载只读。

**HTML 文件**

- 预览面板只显示源码并允许编辑，不执行页面脚本，也不加载页面引用的资源；要看渲染效果，用「用默认应用打开」或下载后在浏览器里打开。

**预览与列表限额**

- **列表条目** —— 单目录 2000 项，超出时页脚提示
- **文本预览 / 内容搜索单文件** —— 512 KB
- **图片预览** —— 8 MB
- **Excel / Word / CSV** —— 500 行 / 4000 块（表格 200 行）/ 200 行
- **搜索** —— 4000 个目录项、200 条命中、4 秒
- **上传** —— 512 MB

**终端**

- 终端执行的是宿主机器上的命令，等同在宿主上开一个 shell；只在浏览器来自本机（回环地址）时提供，远程访问一律 403。
- 关闭终端或面板时结束对应进程；同时最多保留 3 个会话。

**Git**

- 只读 `git status --porcelain`，设 `GIT_OPTIONAL_LOCKS=0`，绝不写索引、不改工作区。

**数据去向**

- 插件不联网、不上传、不调用外部 API；所有解析（XLSX / DOCX / ZIP）都在宿主进程内用 Node 标准库完成。
- 界面偏好只写浏览器 localStorage，不落盘到用户目录。

---

### 八、常见问题（FAQ）

#### 打开面板是空白 / 一直转圈？

多半是宿主端没起来或版本不一致。先 `⌘R` 重载页面；还不行就看 DSH 宿主日志里有没有 `/api/file-explorer` 的报错，并确认插件版本与 DSH 版本匹配（面板 **更多 → 关于** 可看版本）。

#### 为什么看不到 `/etc`、`/tmp` 或别的用户目录？

浏览根固定为当前用户主目录（`$HOME`），这是刻意设计的边界：任何路径都会先 `realpath` 再校验，越界返回 403。需要在别处工作时，把目录放进主目录，或建一个符号链接指向它。

#### 改了插件代码，界面没变化？

客户端（`lib/client.js`）改动：`⌘R` 重载页面即可。宿主端（`lib/index.js`）改动：必须重启 DSH 进程。

#### 远程访问时，「用默认应用打开 / 在访达中显示 / 删除」不见了？

这三个动作要在宿主的桌面上执行，浏览器不在本机时会自动隐藏，状态栏会显示「远程访问 · 本机操作已隐藏」。反过来，**上传**只在这种场景出现（把本机文件送到宿主）。

#### 某个文件点开预览是「元信息」，或者提示太大？

先看[第五节](#五可预览的文件类型)的支持列表：二进制与未支持的 Office 格式只给元信息 + 「用默认应用打开」。文本超过 512 KB、图片超过 8 MB 会截断或只给提示；Excel 最多 500 行、CSV 200 行。

#### 删掉的文件去哪了？还能找回吗？

进的是**系统废纸篓**（macOS `~/.Trash`、Windows 回收站、Linux freedesktop 废纸篓），可以从系统里还原；面板内也可以直接 `⌘Z` 撤销这一步删除。

#### 为什么本机访问时看不到「上传」按钮？

文件就在同一块磁盘上，用「新建 / 粘贴」或直接拖拽更直接；「上传」是给远程场景准备的通道，所以只在那时出现。

---

### 九、问题反馈

- 仓库：[https://github.com/MaxBill/dsh-file-explorer](https://github.com/MaxBill/dsh-file-explorer)
- 问题反馈：[https://github.com/MaxBill/dsh-file-explorer/issues](https://github.com/MaxBill/dsh-file-explorer/issues)

提交 issue 时请附上：

1. **系统**（macOS / Windows / Linux 及版本）与浏览器版本；
2. **插件版本**（面板 **更多 → 关于** 里可看）与 DSH 版本；
3. **复现步骤**（哪一步、点了什么、期望什么、实际什么）；
4. **报错信息**：宿主日志或浏览器控制台（F12 → Console）里的红色报错；
5. **截图**（能说明问题的那一帧最好）。

已知限制：Windows / Linux 未实机验收（见[第六节](#六平台支持)）；DSH 自带的「文件变更」与「检查点」功能不在此插件内。常见疑问先看[第八节 FAQ](#八常见问题faq)。

> ⭐ **如果这个插件帮你省了几步**，欢迎到 [GitHub](https://github.com/MaxBill/dsh-file-explorer) 点个星；用起来别扭的地方也欢迎直接开 issue。

---

### 十、附录：开发与维护

#### 开发

```sh
npm test        # 宿主端 HTTP 接口测试，在 $HOME 下的临时目录里做，结束后清理
```

没有构建步骤：`lib/index.js` 是普通 ESM，`lib/client.js` 是手写的 `window.__ModuleLoader__` 工厂模块；改客户端代码后 ⌘R 重载页面即可。

| 文件 | 作用 |
|:--|:--|
| `lib/index.js` | Host 端：把 `/api/file-explorer` 的 25 条路由注册到 DSH `connection` 服务，路径统一 `realpath` 收敛在 `$HOME` |
| `lib/client.js` | 浏览器端：注册左侧栏图标与 `main` 面板；只依赖宿主提供的 `react` 与按需加载的 xterm |
| `cordis.patch.yml` | Bundle patch，把 Loader 条目 `dsh-file-explorer` 插入 |
| `assets/icons/` | 12 个可直接取用的双色 SVG（`node scripts/export-icons.mjs` 从 `SHAPES` 导出） |
| `test/host-api.test.mjs` | 宿主接口测试（含三平台命令计划） |

#### 发布到 npm（维护者）

本机 registry 常被设成 **CNPM 镜像**（`registry.npmmirror.com`）——镜像只做加速，**不能注册、不能登录、不能发布**。官方源需要单独登录：

```sh
npm login --registry=https://registry.npmjs.org/   # 账号需拥有 @maxbill scope
npm publish                                        # publishConfig.registry 已指向官方源
npm view @maxbill/dsh-file-explorer version --registry=https://registry.npmjs.org/
```

`publishConfig` 同时声明 `access: "public"` 与官方 `registry`，镜像配置不会被误用；发布前确认 `version` 与 GitHub Release 的 tag 一致。

#### 分支模型

- `main`：稳定分支，只通过 PR 从 `develop` 合并（已开分支保护，禁止强推与删除）。
- `develop`：日常开发，跑完测试再合。

```sh
git switch develop
# ...改代码、提交、跑测试...
git push origin develop
gh pr create --base main --head develop

# 合并后对齐
git switch develop && git fetch origin && git reset --hard origin/main
```

#### 开发者与许可

- **作者** —— **MaxBill**（[GitHub](https://github.com/MaxBill)）
- **仓库** —— [https://github.com/MaxBill/dsh-file-explorer](https://github.com/MaxBill/dsh-file-explorer)
- **问题反馈** —— [https://github.com/MaxBill/dsh-file-explorer/issues](https://github.com/MaxBill/dsh-file-explorer/issues)
- **许可** —— [Apache License 2.0](LICENSE) © 2026 MaxBill

---

<sub>Apache-2.0 © 2026 MaxBill · <a href="https://github.com/MaxBill/dsh-file-explorer">GitHub</a> · <a href="https://github.com/MaxBill/dsh-file-explorer/issues">Issues</a></sub>
