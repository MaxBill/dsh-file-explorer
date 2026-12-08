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
