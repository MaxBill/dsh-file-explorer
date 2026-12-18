<div align="center">

<img src="icon.svg" width="96" alt="文件管理器图标">

<h1>文件管理器</h1>

<p><a href="README.md">简体中文</a> | <a href="README.en.md">English</a></p>

<p><b>文件管理器：DSH 里的文件工作台</b><br>
文件浏览、预览、编辑、操作、开终端、把文件交给 Agent，一个面板全部搞定</p>

<p>
<a href="https://www.npmjs.com/package/@maxbill/dsh-file-explorer"><img src="https://img.shields.io/npm/v/@maxbill/dsh-file-explorer?style=flat-square&label=version&color=3b6cf6" alt="version"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-f59e0b?style=flat-square" alt="license"></a>
<img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-6366f1?style=flat-square" alt="platform">
<a href="https://github.com/MaxBill/dsh-file-explorer"><img src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-8b5cf6?style=flat-square" alt="dsh"></a>
<img src="https://img.shields.io/badge/node-%E2%89%A5%2020-22a06b?style=flat-square" alt="node">
</p>

<p align="center"><b>不是另一个文件窗口，而是 DSH 原生的文件工作台。</b></p>
</div>

<p>
浏览、预览、编辑、搜索、Git 状态和多标签终端都在同一个面板；图片、PDF、Office（含旧版 .xls / .doc）与音视频即点即看，文本、Markdown、CSV、JSON 可就地修改，常用文件操作、压缩解压和回收站也一应俱全。文件夹右键即可设为 DSH 工作区，文件拖进当前对话就变成 @ 引用或附件，直接交给 Agent 接着处理——不必复制路径，也不用来回切换访达和 DSH。macOS 与 Windows 均可用；默认访问主目录与 DSH 已登记的工作区，也可按需开启增强访问。</p>

<div align="center">
<p>
<a href="#安装方式">安装方式</a> ·
<a href="#特色功能">特色功能</a> ·
<a href="#功能预览">功能预览</a> ·
<a href="#常见问题">常见问题</a> ·
<a href="#问题反馈">问题反馈</a> ·
<a href="#免责声明">免责声明</a>
</p>

</div>

<p align="center"><img src="docs/screenshots/IMG_DSH_FILE_HOME_00.png" width="880" alt="文件管理器：左侧栏 + 列表视图 + git 角标 + 信息型状态栏 + 底部终端"></p>

<p align="center"><img src="docs/screenshots/IMG_DSH_FILE_HOME_01.png" width="880" alt="文件管理器：分类视图，按文件类型分组并显示每组占比与大小"></p>

<p align="center"><img src="docs/screenshots/IMG_DSH_FILE_HOME_02.png" width="880" alt="文件管理器：玻璃质感界面，透出桌面壁纸的蓝紫光晕与分类视图"></p>


<h3 id="安装方式" align="center">安装方式</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/icons/install-add.svg" width="30" height="30" alt=""><br><b>DSH 添加插件</b><br><sub>设置 → 插件 → 添加插件，输入 <code>@maxbill/dsh-file-explorer</code></sub></td>
<td align="center" width="33%"><img src="docs/icons/install-market.svg" width="30" height="30" alt=""><br><b>插件市场</b><br><sub>在 dshmarket 里搜索 <code>MaxBill/dsh-file-explorer</code></sub></td>
<td align="center" width="33%"><img src="docs/icons/install-cli.svg" width="30" height="30" alt=""><br><b>命令行</b><br><sub><code>dsh plugin --profile desktop add @maxbill/dsh-file-explorer</code></sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/install-github.svg" width="30" height="30" alt=""><br><b>GitHub 源</b><br><sub><code>dsh plugin --profile desktop add github:MaxBill/dsh-file-explorer</code></sub></td>
<td align="center" width="33%"><img src="docs/icons/install-catalog.svg" width="30" height="30" alt=""><br><b>插件索引源</b><br><sub>添加索引源 <code>https://cdn.jsdelivr.net/npm/dsh-plugin-catalog/index.json</code>，再到「发现」搜索 <code>MaxBill/dsh-file-explorer</code></sub></td>
<td align="center" width="33%"><img src="docs/icons/install-chat.svg" width="30" height="30" alt=""><br><b>会话指令</b><br><sub>对 DSH 说：帮我安装插件：<code>https://github.com/MaxBill/dsh-file-explorer</code></sub></td>
</tr>
</table>

> 💡 多数文件插件停在「能看文件」。这个多走一步：看完文件，右键就能把它变成 DSH 工作区，或丢进当前对话 —— 中间不用开访达、不用复制路径。

<h3 id="特色功能" align="center">特色功能</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-views.svg" width="30" height="30" alt=""><br><b>三种视图</b><br><sub>图标 / 列表 / 分类三种排布，列宽、排序与隐藏文件都记得住</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-preview.svg" width="30" height="30" alt=""><br><b>点开就预览</b><br><sub>图片 / PDF / Office（含旧版 .xls / .doc）/ 音视频直接看，空格快速预览</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-edit.svg" width="30" height="30" alt=""><br><b>就地编辑</b><br><sub>文本 / Markdown / CSV / JSON 小改一下，外部改动会先拦下</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-search.svg" width="30" height="30" alt=""><br><b>找得到</b><br><sub>当前目录筛选、递归子目录，还能按文件内容搜索并高亮</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-dsh.svg" width="30" height="30" alt=""><br><b>与 DSH 打通</b><br><sub>文件夹右键变工作区，文件拖进对话变 @ 引用或附件，直接交给 Agent</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-keys.svg" width="30" height="30" alt=""><br><b>快捷键顺手</b><br><sub>空格预览、F2 重命名、⌘L 地址栏、⌘C / ⌘V 复制粘贴，数字键 1 / 2 / 3 切换视图</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-terminal.svg" width="30" height="30" alt=""><br><b>内置终端</b><br><sub>面板底部开终端，多标签、会话保活；8 套配色、字号、光标与内边距可调</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-git.svg" width="30" height="30" alt=""><br><b>Git 状态角标</b><br><sub>修改 / 新增 / 删除直接标在文件名旁，文件夹也能看到改动</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-trash.svg" width="30" height="30" alt=""><br><b>回收站</b><br><sub>删除先进系统回收站，可浏览、还原或彻底清空，误删不慌</sub></td>
</tr>
</table>

> 💡 从浏览、预览、编辑，到开终端、看 Git 状态、把文件交给 Agent —— 九个常用动作都收在同一个面板里，不用在访达和 DSH 之间来回切。

<h3 id="功能预览" align="center">功能预览</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_01.png" width="100%" alt="三种视图"><br><sub>三种视图</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_02.png" width="100%" alt="点开就预览"><br><sub>点开就预览</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_03.png" width="100%" alt="就地编辑"><br><sub>就地编辑</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_04.png" width="100%" alt="找得到"><br><sub>找得到</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_05.png" width="100%" alt="与 DSH 打通"><br><sub>与 DSH 打通</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_06.png" width="100%" alt="快捷键顺手"><br><sub>快捷键顺手</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_07.png" width="100%" alt="内置终端"><br><sub>内置终端</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_08.png" width="100%" alt="Git 状态角标"><br><sub>Git 状态角标</sub></td>
<td align="center" width="33%"><img src="docs/screenshots/IMG_DSH_FILE_09.png" width="100%" alt="回收站"><br><sub>回收站</sub></td>
</tr>
</table>

<h3 id="常见问题" align="center">常见问题</h3>

<table>
<tr>
<td align="center" width="50%"><b>问题</b></td>
<td align="center" width="50%"><b>回答</b></td>
</tr>
<tr>
<td width="50%"><b>A：</b>打不开 DSH 工作区、其他盘符或 <code>/etc</code>、<code>/tmp</code> 等目录？</td>
<td width="50%"><b>Q：</b>默认访问主目录 + DSH 已登记的工作区（另含回收站）；到「设置 → 启动与恢复 → 插件启动设置」切到「增强」即可访问系统权限内的全部目录，重新打开文件管理器生效</td>
</tr>
<tr>
<td width="50%"><b>A：</b>插件市场 / 索引源搜不到该插件？</td>
<td width="50%"><b>Q：</b>请确认搜索名称是：<code>MaxBill/dsh-file-explorer</code></td>
</tr>
<tr>
<td width="50%"><b>A：</b>是否支持 Linux 系统环境？</td>
<td width="50%"><b>Q：</b>有对 Linux 环境的适配，但尚未实机完整验收，如有使用问题可以在 Issues 反馈</td>
</tr>
</table>

<h3 id="问题反馈" align="center">问题反馈</h3>

<table>
<tr>
<td colspan="2" align="center" valign="top"><img src="docs/icons/info-repo.svg" width="26" height="26" alt=""><br><b>项目仓库</b><br><a href="https://github.com/MaxBill/dsh-file-explorer">github.com/MaxBill/dsh-file-explorer</a><br><sub>源码、文档、Release 与更新记录</sub></td>
<td colspan="2" align="center" valign="top"><img src="docs/icons/info-issue.svg" width="26" height="26" alt=""><br><b>问题反馈</b><br><a href="https://github.com/MaxBill/dsh-file-explorer/issues">github.com/MaxBill/dsh-file-explorer/issues</a><br><sub>提交 Bug、功能建议或使用问题</sub></td>
</tr>
<tr>
<td colspan="4" align="center"><b>提交 issue 时请附上</b></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-system.svg" width="24" height="24" alt=""><br><b>系统与浏览器</b><br><sub>macOS / Windows / Linux 及版本、浏览器版本<br>例：macOS 14.6 / Chrome 130</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-version.svg" width="24" height="24" alt=""><br><b>版本信息</b><br><sub>插件版本（更多 → 选项）与 DSH 版本<br>例：插件 1.4.9 / DSH 1.x</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-steps.svg" width="24" height="24" alt=""><br><b>复现步骤</b><br><sub>哪一步、点了什么、期望什么、实际什么</sub></td>
<td align="center" valign="top" width="25%"><img src="docs/icons/info-shot.svg" width="24" height="24" alt=""><br><b>报错截图</b><br><sub>能说明问题的那一帧最好</sub></td>
</tr>
</table>

<h3 id="免责声明" align="center">免责声明</h3>

1. 本项目是社区开源作品，与 DeepSeek / DeepSeek Harness 官方没有隶属、合作或背书关系；文中涉及的产品名称与商标归其各自所有者所有。
2. 插件以开源方式免费提供。我会尽量保证它在常见环境下稳定可用，但无法承诺适配所有系统与配置；建议先在测试目录里试用。
3. 插件包含删除、移动、覆盖等文件操作，其中删除通常不可恢复。请务必在操作前备份重要数据；在法律允许的范围内，作者不对由此产生的数据丢失或损坏承担责任。
4. 本项目采用 Apache-2.0 许可证，许可证中的免责与责任限制条款同样适用。
5. 使用时请遵守所在国家/地区的法律法规以及目标系统的使用条款，请勿用于任何非法用途。
