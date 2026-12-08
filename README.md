<div align="center">

<img src="icon.svg" width="96" alt="文件管理器图标">

<h1>文件管理器</h1>

<p><sub>dsh-file-explorer</sub></p>

<p><a href="README.md">简体中文</a> | <a href="README.en.md">English</a></p>

<p><b>文件管理器：DSH 里的文件工作台</b><br>
文件浏览、预览、编辑、操作、开终端、把文件交给 Agent（AI 助手），一个面板全部搞定</p>

<p>
<a href="https://www.npmjs.com/package/@maxbill/dsh-file-explorer"><img src="https://img.shields.io/npm/v/@maxbill/dsh-file-explorer?style=flat-square&label=version&color=3b6cf6" alt="version"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-f59e0b?style=flat-square" alt="license"></a>
<img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows-6366f1?style=flat-square" alt="platform">
<a href="https://github.com/MaxBill/dsh-file-explorer"><img src="https://img.shields.io/badge/DeepSeek%20Harness-plugin-8b5cf6?style=flat-square" alt="dsh"></a>
<img src="https://img.shields.io/badge/node-%E2%89%A5%2020-22a06b?style=flat-square" alt="node">
</p>

<p>
<a href="#安装方式">安装方式</a> ·
<a href="#特色功能">特色功能</a> ·
<a href="#功能预览">功能预览</a> ·
<a href="#常见问题">常见问题</a> ·
<a href="#问题反馈">问题反馈</a>
</p>

</div>

<p align="center"><img src="docs/hero-1.3.png" width="880" alt="文件管理器：左侧栏 + 列表视图 + git 角标 + 信息型状态栏 + 底部终端"></p>

<h3 id="安装方式" align="center"><img src="docs/icons/install-add.svg" width="22" height="22" alt=""> 安装方式</h3>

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

<h3 id="特色功能" align="center"><img src="docs/icons/feat-views.svg" width="22" height="22" alt=""> 特色功能</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-views.svg" width="30" height="30" alt=""><br><b>三种视图</b><br><sub>图标 / 列表 / 分类三种排布，列宽、排序与隐藏文件都记得住</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-preview.svg" width="30" height="30" alt=""><br><b>点开就预览</b><br><sub>图片 / PDF / Office / 音视频直接看，空格快速预览</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-edit.svg" width="30" height="30" alt=""><br><b>就地编辑</b><br><sub>文本 / Markdown / CSV / JSON 小改一下，外部改动会先拦下</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-search.svg" width="30" height="30" alt=""><br><b>找得到</b><br><sub>当前目录筛选、递归子目录，还能按文件内容搜索并高亮</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-dsh.svg" width="30" height="30" alt=""><br><b>与 DSH 打通</b><br><sub>文件夹右键变工作区，文件拖进对话变 @ 引用或附件，直接交给 Agent</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-keys.svg" width="30" height="30" alt=""><br><b>快捷键顺手</b><br><sub>空格预览、F2 重命名、⌘L 地址栏、⌘C / ⌘V 复制粘贴，数字键 1 / 2 / 3 切换视图</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/icons/feat-terminal.svg" width="30" height="30" alt=""><br><b>内置终端</b><br><sub>面板底部开终端，多标签、会话保活，不用切窗口</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-git.svg" width="30" height="30" alt=""><br><b>Git 状态角标</b><br><sub>修改 / 新增 / 删除直接标在文件名旁，文件夹也能看到改动</sub></td>
<td align="center" width="33%"><img src="docs/icons/feat-trash.svg" width="30" height="30" alt=""><br><b>回收站</b><br><sub>删除先进系统回收站，可浏览、还原或彻底清空，误删不慌</sub></td>
</tr>
</table>

> 💡 从浏览、预览、编辑，到开终端、看 Git 状态、把文件交给 Agent —— 九个常用动作都收在同一个面板里，不用在访达和 DSH 之间来回切。

<h3 id="功能预览" align="center"><img src="docs/icons/feat-preview.svg" width="22" height="22" alt=""> 功能预览</h3>

<table>
<tr>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="三种视图"><br><sub>三种视图</sub></td>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="点开就预览"><br><sub>点开就预览</sub></td>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="就地编辑"><br><sub>就地编辑</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="找得到"><br><sub>找得到</sub></td>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="与 DSH 打通"><br><sub>与 DSH 打通</sub></td>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="快捷键顺手"><br><sub>快捷键顺手</sub></td>
</tr>
<tr>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="内置终端"><br><sub>内置终端</sub></td>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="Git 状态角标"><br><sub>Git 状态角标</sub></td>
<td align="center" width="33%"><img src="docs/hero-1.3.png" width="100%" alt="回收站"><br><sub>回收站</sub></td>
</tr>
</table>

<h3 id="常见问题" align="center"><img src="docs/icons/sec-faq.svg" width="22" height="22" alt=""> 常见问题</h3>

<table>
<tr>
<td align="center" width="50%"><b>A：问题</b></td>
<td align="center" width="50%"><b>Q：回答</b></td>
</tr>
<tr>
<td width="50%"><b>A：</b>为什么只能浏览主目录，打不开 <code>/etc</code>、<code>/tmp</code> 等系统目录？</td>
<td width="50%"><b>Q：</b>安全边界：浏览根固定为 <code>$HOME</code>，越界请求直接读取失败提示</td>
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

<h3 id="问题反馈" align="center"><img src="docs/icons/sec-feedback.svg" width="22" height="22" alt=""> 问题反馈</h3>

<table>
<tr>
<td align="center" width="50%"><img src="docs/icons/info-repo.svg" width="26" height="26" alt=""><br><b>项目仓库</b><br><a href="https://github.com/MaxBill/dsh-file-explorer">github.com/MaxBill/dsh-file-explorer</a></td>
<td align="center" width="50%"><img src="docs/icons/info-issue.svg" width="26" height="26" alt=""><br><b>问题反馈</b><br><a href="https://github.com/MaxBill/dsh-file-explorer/issues">github.com/MaxBill/dsh-file-explorer/issues</a></td>
</tr>
</table>

<p align="center"><b>提交 issue 时请附上</b></p>

<table>
<tr>
<td align="center" width="50%"><img src="docs/icons/info-system.svg" width="24" height="24" alt=""><br><b>系统与浏览器</b><br><sub>macOS / Windows / Linux 及版本、浏览器版本</sub></td>
<td align="center" width="50%"><img src="docs/icons/info-version.svg" width="24" height="24" alt=""><br><b>版本信息</b><br><sub>插件版本（更多 → 选项）与 DSH 版本</sub></td>
</tr>
<tr>
<td align="center" width="50%"><img src="docs/icons/info-steps.svg" width="24" height="24" alt=""><br><b>复现步骤</b><br><sub>哪一步、点了什么、期望什么、实际什么</sub></td>
<td align="center" width="50%"><img src="docs/icons/info-shot.svg" width="24" height="24" alt=""><br><b>报错截图</b><br><sub>能说明问题的那一帧最好</sub></td>
</tr>
</table>

<h3 id="免责声明" align="center"><img src="docs/icons/sec-legal.svg" width="22" height="22" alt=""> 免责声明</h3>

1. 本项目是社区开源项目，与 DeepSeek / DeepSeek Harness 官方无隶属、合作或背书关系；文中涉及的产品名称与商标归其各自所有者所有。
2. 本插件按「现状」提供，不附带任何明示或暗示的担保；使用本插件的风险由使用者自行承担，对于因使用或无法使用本插件所造成的任何直接或间接损失，作者不承担责任。
3. 本插件可执行删除、移动、覆盖等文件操作，删除可能不可恢复。请在使用前自行备份重要数据；对因使用本插件造成的数据丢失或损坏，作者不承担责任。
4. 本项目以 Apache-2.0 许可证发布，该许可证中的免责与责任限制条款同样适用。
5. 使用者应遵守所在国家/地区的法律法规以及目标系统的使用条款，不得将本插件用于任何非法用途。
