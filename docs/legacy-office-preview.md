# 旧版 Office 预览（.xls / .doc）

PREVIEW_BY_EXT 把 .xls 交给现有 sheet 预览、.doc 交给现有 doc 预览；不新增 UI 路径。

## 接入方式

- host /sheet 和 /document 只按扩展名分支：.xls / .doc 走旧格式解析，.xlsx/.xlsm 与 .docx/.docm 仍走原来的零依赖 OOXML 解析。
- 依赖只在第一次预览旧格式时动态 import()，并缓存 Promise；普通浏览、启动和其他预览不会加载它们。
  - xls-reader（0 依赖，约 316 KB unpacked）读 BIFF8 .xls，再用 cellToString(cell, { dateFormat: 'compact' }) 转成字符串；返回和 .xlsx 一样的 { sheets: [{ name, rows }], truncated, maxRows }。
  - word-extractor（约 74 KB）读 .doc 的正文；连续、都含 tab 的行会被视为 Word 表格折成 { type: 'table', rows }，其余行折成 { type: 'p', text }；返回和 .docx 一样的 { blocks, truncated, maxBlocks }。
- 旧格式沿用 .xlsx 的限制：文件 ≤ 32 MB、最多 12 个 sheet、前 500 行 / 60 列；.doc 最多 4000 段，表格最多 200 行。
- .xls 支持 Excel 97-2003 的 BIFF8 工作簿；不支持更早的 BIFF5 和加密工作簿。.doc 的字体、颜色、标题样式等版式不会还原，只展示提取出的文本与简单表格。
- 依赖：package.json 增加 xls-reader@^1.0.0、word-extractor@^1.0.4。没有新增常驻监听器或启动时初始化；首次解析的模块加载为毫秒级。

## 验证

- 真实样本：静安栏目导入.xls → 3 个 sheet、84 行、10 列表头完整（Sheet2 / Sheet3 为空表）。
- 生成的 Word 97 .doc（含中文、两段正文、2×2 表格）→ 3 段文本 + 1 个表格块。
- 回归：既有 xlsx / docx 的 /sheet / /document payload 均保持原数据结构；npm test 68 checks、node --test test/ 5 tests 通过。
