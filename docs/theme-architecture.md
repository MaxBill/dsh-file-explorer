2026-12-17 玻璃动画恢复 blur：方案A会在切换目录时让玻璃从 blur 变平再恢复，肉眼看到背景闪色。已移除 dfx-nav-animating 的 backdrop-filter:none 规则及其根类；实测 flip2d 动画期间/结束后 listpane 的 backdrop-filter 始终为 blur(30px) saturate(1.8)，动画 class 仍正常清除。

2026-12-17 性能优化 1–10：① entryMeta 经 remembered 保留，切回不再全量 stat-batch；同一目录 2.5s 内返回跳过静默 /list。② load 保存上一个 AbortController 并中止，旧请求不再跑完。③ preview/details 加序号+AbortController，清除/卸载时中止，晚到响应不覆盖新选区。④ 导航动画 600ms 后清 navMotion，仅动画开启时才改 seq/key；will-change 不再常驻。⑤ 曾按方案A在玻璃动画期间暂停 side/listpane/preview 的 backdrop-filter，因切换目录时背景亮度/饱和度闪变已撤销：玻璃动画期间保持原 blur；动画结束仍清 navMotion。⑥ panelIn 计时 720→600ms 对齐最长动画。⑦ stat-batch 跳过已有 meta、startTransition 提交并同步 remembered。⑧ 当前目录的文件夹预览直接复用 listing.entries，不再重发 /list。⑨ IntersectionObserver + visibilitychange：插件被隐藏时暂停 /watch，显示后立即恢复。⑩ 删除无实际作用的 renderLimit 状态和递增 effect。QA：fresh 返回 list0/stat0；TTL 过期后 list1/stat0；preview 快选最终标题正确且 abort2；flip2d 动画中/后 listpane backdrop-filter 始终是 blur(30px) saturate(1.8)，动画 class 600ms 后清除；隐藏 5s watch0、显示后恢复1；动画关闭导航正常；tips28；测试 6 unit +70 host。

2026-12-17 玻璃状态栏圆角：玻璃主题所有卡片共享 16px 圆角，30px 高的状态栏（尤其左下角）因此显得弧度过大。只对 .dfx-root.dfx-glass-strong .dfx-foot 覆写 border-radius: 10px；其它卡片仍保持 16px。实测 computed footRadius=10px，高度31px。

2026-12-17 终端历史中文乱码：zsh 的 .zsh_history 用 metafied 形式保存高位字节（0x83 + 原字节^0x20）。之前直接 readFile(..., "utf8") 把中文路径读成替换字符。新增 decodeZshHistoryBuffer：只有直接 UTF-8 解码出现 U+FFFD 时才 unmetafy，再 UTF-8 解码；普通 UTF-8 历史原样保留。host-api 增加两条测试（metafied 中文命令、普通 UTF-8 原样）；实测 /term-history?limit=120：120 条，0 条 U+FFFD/旧乱码，中文项为 ls /Users/maxbill/数据/工作数据。

2026-12-17 多终端标签切换根治：宿主只允许 3 个 TERM_SESSIONS，创建第 4 个起会把旧标签的 shell 静默关掉；切到旧标签时 term-poll 返回 gone，active.id 置空，再切回该标签会先 replay 旧 log 的 prompt、又自动开新 shell 打印新 prompt，zsh 的 PROMPT_SP 因而显示反白的 % 并出现两行。已将上限提高到 24，并给 gone 分支加了清屏/清 log 后自动重开新 shell；切标签时清 xterm 选区，点击标签后 focus textarea，切回插件时保持原活动标签（仅当前 cwd 不匹配才 termEnsureTab）。此外每个旧 effect 的 15 秒 term-poll 不会被取消，多切 6 个标签会把浏览器的 6 个连接占满、导致输入 POST 排队；现在 cleanup 用 AbortController 取消旧轮询。实测 6 标签：切回标签 1 只有一行 prompt、焦点在 textarea，echo tab1alive 立即执行并显示输出。

2026-12-17 终端切回焦点：TerminalDock 从其他界面重挂载后 activeElement 落在 BODY，用户直接打字自然无反应（点击终端本身仍能聚焦/输入，实测点击后 echo 正常）。重挂载沿用已有 xterm 时，80ms 后若焦点仍是 body 就调用 terminal.focus()；初次创建不抢焦点，用户已点其他控件也不抢。实测切回后 activeElement=textarea，无需点击即可输入并执行 echo。

2026-12-17 终端切回重排修复：切到别的 DSH 界面时，终端宿主的 clientWidth/clientHeight 变为 0，termGrid 的 Math.max(20/4) 会把 xterm 和 PTY 临时改到 20×4 列，返回时再扩回，zsh 重新绘制 prompt 导致多一行和残留选区。现在 termGrid 在宿主尺寸为 0 时返回 null，所有 resize/refit 路径都跳过；隐藏前 screen width 1281px→（修复前）140px，修复后仍 1281px。另修复 pendingTail 中断后按旧数据重放导致的重复提示符（改为 reset + 重放 tab log），并在重挂载/隐藏/窗口失焦时清掉 xterm 选区。

2026-12-17 终端标签收尾：宽度调宽回接近原样（flex-basis 150px、min-width 132px，正常约169px、拥挤约151px）；连续相邻同名自动显示 base、base 2、base 3……（只改显示标签，不写入 tab.name；关闭或重命名后自动重排）。实测 6 个同名标签显示 1（无后缀）~6；关闭中间一个后重新编号无空号。

2026-12-17 终端标签溢出补充：溢出时标签条左右各显示一枚 22px 箭头（边界不可用时 disabled）；箭头每次滚约 72% 可视宽度并带平滑滚动；在标签条上直接滚鼠标滚轮会转成横向滚动（preventDefault）；窗口缩放后也会把当前标签收回可视区。已验证 12 标签：pre/next 可点击，底部 disabled 状态正确，wheel 将 scrollLeft 从 0 推到 160。

2026-12-17 终端标签溢出 A+C：标签放入可横向滚动的 dfx-term-tabscroll，右侧历史/清屏/设置/全屏/隐藏及新建 + 全部固定为 dfx-term-actions；标签宽度可压缩（flex-basis 150px、min-width 132px；正常约169px，拥挤压到约151px），仍有溢出时滚滚动。当前标签切换/新建/关闭后自动滚进可见区，溢出时左右边缘按滚动位置渐隐（mask-image）。实测 12 个标签：scrollWidth 1367 > client 1095，已滚动到当前标签，右侧 6 个动作按钮全在栏内，切回第一个标签后 scrollLeft 回到 0。

2026-12-17 图标视图收尾：不改 9 列网格、不改图标尺寸、不加选中侧线。仅保留既有 .dfx-tile-name 的 CSS 2 行 line-clamp，并移除 clampLabel 的字符预算预截断（让 2 行由 CSS/宽度统一裁剪）；tile 的 hover title 始终以完整 entry.name 开头，Git 状态/回收站原位置附加在其后。实测 41 个 tile 仍为 9 列，所有名称在 2 行以内，title 均含完整文件名。

2026-12-17 搜索空态收口：右侧预览开启时，左空态只留「没有匹配项」+ 当前查询说明 + 搜索范围/内容 meta，不再放重复按钮；右 Search Guide 改为「扩大搜索范围」两张操作卡 + 清除搜索，并移除重复的「0 个结果」标题。预览关闭时仍保留左侧 compact chip actions，避免失去入口。实测按钮从 5 个（含重复）收敛为 3 个；有结果时的搜索指南不变。

2026-12-17 文件夹预览封面修正：文件夹图库只取位图照片，排除 SVG / ICO 图标的封面资格（folderGalleryImages，最多 9 张）。之前会把 icon.svg 当 16:9 封面经 object-fit:cover 放大成巨型文件夹图标，看起来像坏掉的预览；排除后若无位图照片则走原本的「没有图片预览」占位（92px 图标 + 文案）。单独预览 SVG 图片不受影响。

2026-12-17 Excel / 文档预览表头玻璃适配：.dfx-root.dfx-glass-strong .dfx-table th 不再使用实心 bg-layer-2 白色，background: transparent（与 td 相同），并去掉 backdrop-filter（即使 background 透明，blur/saturate 也会形成可见的色带）；实测 th / td 背景都是 rgba(0,0,0,0)，backdrop-filter: none。tablewrap 是滚动容器、表头随表格滚动，因此无叠字问题。默认主题保留原实底表头。

2026-12-17 文本预览玻璃模式：.dfx-root.dfx-glass-strong .dfx-pre 改为透明背景 + 透明边框，普通文本、HTML 源码和 markdown 代码块直接铺在预览玻璃上，和 JSON 预览的透明表面一致；默认主题仍保留原白底。

2026-12-17 有用的说明文字对比度：列表第二行（类型·大小·搜索路径）、设置副标题、设置行说明、预设说明、分组 hint、保存状态与搜索 guide / 空态 hint 的颜色由 label-tertiary 提升为 label-secondary；装饰性 tertiary 保持不变。实测浅色根节点 secondary 为 #61666b（原 tertiary 为 #81858c）。

2026-12-17 列间距均匀：宽屏三列 大小 / 修改时间 / 创建时间 改为等宽（各 minmax(120px,.78fr)），名称 2fr；实测各181px，文件名仍 0 截断。

2026-12-17 宽屏列宽优化：关闭右侧预览时补回「大小」列 → 名称 / 大小 / 修改时间 / 创建时间（2fr / .45fr / .95fr / .95fr）。预览打开时隐藏大小与创建时间，保留 名称 / 修改时间。验证：宽屏 25 个渲染行无文件名截断。

设置-启动与恢复文案：把「恢复侧栏与面板」改为「打开左侧面板」（提示：启动时沿用上次的侧栏与预览状态），把「启动时打开面板」改为「打开右侧面板」（提示：DSH 启动时展开文件管理器）；功能开关的 state 和逻辑不变。

2026-12-17 列表日期列修正：创建时间与修改时间恢复为独立列（不再只放在文件名第二行）。右侧预览关闭时显示 名称 / 大小 / 修改时间 / 创建时间 四列；预览打开时隐藏大小与创建时间，保留 名称 / 修改时间。日期列 12.5px、左对齐、nowrap 单行显示；关闭预览时名称 2fr，大小 / 修改时间 / 创建时间各 .78fr（三列等宽），打开预览时按 1fr / 120px 分配 名称 / 修改时间。

2026-12-17 全页面体验体检落地：
- 非分组列表改为「文件名优先」两行行：名称列吃满 1fr，第二行显示类型/大小/搜索路径。列表保留 修改时间 列；关闭右侧预览时显示 名称、大小、修改时间、创建时间 四列（用「大小」填掉原来的宽屏空白）。打开预览时隐藏大小和创建时间，只剩名称 + 修改时间。日期列 12.5px、左对齐、nowrap 单行；关闭预览时列权重 名称 2fr / 大小、修改时间、创建时间各 .78fr（三列等宽），打开预览时 名称 1fr / 修改时间 120px；列间距 8px。列表行高随密度 standard 46 / comfortable 56 / compact 36，并与虚拟化 rowH 同步。
- 搜索成为独立状态：query / 搜索范围 / 模式变化时 clearSelection + 清空旧 preview；有查询且未选结果时右栏显示搜索 guide（结果数、搜索范围/内容、清除搜索）；点选搜索结果会 fillPane；空结果提供可点击的「包含子文件夹」「搜索文件内容」。修掉 FileRow 中误用组件作用域 listing 导致的 query 崩溃。
- 设置：三张布局预设搬到「显示与布局」（由显示与排序改名，原页无排序项），删除主题里的「界面/显示方式」重复行；主题副标题改「颜色、文字与玻璃材质」；显示方式行改「显示方式」；单分组同名标题（含快捷键自定义块）不再重复。保留既有 glassWall 选择。
- 小修：v1.4.7 更新说明去掉重复「新增」前缀；补齐搜索 guide 英文翻译；隐藏文件名保持 dim。

设置-主题：「强调色」的 DSH 跟随按钮与「文字风格」的 auto 选项，显示文字从「跟随 DSH」改为「默认」；行为不变。外观模式的「跟随 DSH」保持不变。

玻璃背景最终口径：保留 暖阳 / 暗夜 / 静光；删除 春灼 和 雾灰 的选项与 CSS（暖阳原 CSS 已从 HEAD 恢复），默认 glassWall 改为 warm。旧值迁移：所有已删除的浅色背景（含 chunzhuo、plain 及更早的 yuhe 等）都回退到 warm。

玻璃背景进一步收束：浅色水彩家族只留 1 个代表 春灼（薄荷+玫瑰），移除 晴遥、暖阳 的选项与 CSS。最终 4 项：春灼 / 雾灰 / 暗夜 / 静光 —— 分别对应 有色玻璃 / 无色雾面 / 深色玻璃 / 图像玻璃。旧 prefs 的 晴遥/暖阳 等已删 ids 迁移回 春灼。

玻璃背景精简（按配色分组只留代表）：保留 春灼 / 晴遥 / 暖阳 / 雾灰 / 暗夜 / 静光；移除 芋荷、江绯、云笺、蜜晚 的选项和 CSS 定义。旧 prefs 迁移：yuhe→chunzhuo、jiangfei→qingyao、yunjian/miwan→warm。

会话切换后保留文件选中状态：模块级 remembered 增加 selectionPath/selectionPaths/anchorPath，列表重挂载时用 remembered.listing 里的对应 entry 初始化 selected/selectedPaths/anchor，paneEntry 也指向该选中项；选中状态变化时同步回 remembered；load 完成且焦点未指定时，如果 remembered 选中路径仍存在则恢复（同时校验多选路径）。

设置-主题-界面：去掉「显示方式」小标题（cap）并把界面控件改回直接 segCtl，与「文字风格」同样自然宽度的紧凑分段按钮、同字号/内边距，不再撑满 396px。预设卡片之外的密度和图标尺寸控件继续保持移除。

设置-主题：界面行移除了单独的「列表密度」（宽松/标准/紧凑）和「图标尺寸」（小/标准/大）分段控件；密度与图标尺寸现在只由上方「简洁 / 标准 / 信息密集」预设卡片控制，界面行只保留「显示方式」并保留原 396px 宽度，提示文案改为「显示方式；密度与图标尺寸由上方预设控制」。

暗夜玻璃菜单文字色修复：如果 fontStyle 不是 auto（例如 ink），`body.dfx-font-ink :is(.dfx-root, .dfx-menu, ...)` 会直接在菜单元素上声明 label token，覆盖从 root 继承的暗夜色。现在对 .dfx-root.dfx-wall-night 下的 .dfx-menu/.dfx-popup/.dfx-overlay .dfx-dialog 等重新声明 #e8f0ff/#b8c8de/#8ea3bd !important，ink 字体下菜单与顶栏都是 rgb(232,240,255)。

玻璃模式字体统一：.dfx-tool 原来用 label-secondary，而 .dfx-menu-item 用 label-primary，导致顶部工具条与下拉菜单文字深浅不一。玻璃主题下 .dfx-tool 改为 label-primary（与菜单一致），禁用项仍用 opacity: .38，快捷键 hint 保留 tertiary。

暗夜再稍微提亮一档：灰蓝纱 (67,73,91,.74 → 47,53,71,.74) 调到 (78,84,102,.76 → 57,63,81,.76)；顶部背景采样由 (71,76,98) 提升到 (76,81,104)。

暗夜提亮：参考用户截图中 macOS Dock 的蓝灰底色，将暗夜壁纸叠上 158deg 的 rgba(67,73,91,.74)→rgba(47,53,71,.74) 灰蓝纱，从近黑海军蓝变为更浅的 slate blue-gray；深色玻璃与浅色文字结构不变。

新增玻璃背景「暗夜」（id=night）：用用户给的小图烘焙 760×428 的深海军蓝模糊壁纸（cover 铺满、固定满底图、忽略窗口透明度），沿用静光的满底图架构；暗夜玻璃色板为深蓝层级、浅色文字，类型筛选 chip 与分组图标单独提亮保证深底可读。

非静光玻璃的蒙白再减一档（透明度50%时 pane 50→34、tint46→29、menu62→49、foot50→36），sheen .24→.16 并去掉宽幅白纱，仅留噪声 + 窄斜光带；主玻璃面增加方向性边缘光：顶/左亮边、底/右暗边 + 多层 inset rim。静光仍走 !important 的 16/18/40/22%，不受影响。

除静光外的玻璃背景（春灼/芋荷/晴遥/云笺/江绯/蜜晚/暖阳/雾灰）叠加静光同款的细颗粒噪声、斜向柔光带和冷白薄纱；全局玻璃 sheen 也降到静光同档（.24→0），顶部不再过白。静光仍有自己的 .26/.30/.24 冷白 veil。

静光壁纸色彩淡化：在 .dfx-root.dfx-glass-strong.dfx-wall-still::before 的背景上叠一层 26%/30%/24% 的冷白渐变纱；均值饱和度 0.126→0.096，明度 0.746→0.777，文字对比度保持。

搜索设置按钮右上角的蓝色小圆点已移除；图标保持原来的中性色，不再额外改成蓝色。

分类视图的网格模式已适配玻璃：.dfx-group--grid 的文件 chip 不再实心白底，改为玻璃 tint（静光 16% 白）+ 发丝边框 + 顶部细高光 + 轻投影；hover 用类型色 soft，选中用品牌色 14% 底 + 34% 边框。

玻璃模式输入框边界：面包屑（路径）和搜索框恢复 1px、13% label-primary 的极淡边框并 box-sizing:border-box；视图切换仍无边框。focus / 进入地址编辑时仍用品牌色高亮。

玻璃沉浸优化：静光玻璃背景的白色 sheen 降到 .24→0；玻璃模式下面包屑、搜索框、视图切换取消常驻白底/边框/内阴影，只保留顶栏这一层玻璃；它们只在 hover/focus 时出现淡底，选中视图用品牌色轻底 + 图标色。

PDF 预览使用内嵌 PDF 查看器并铺满预览区域；原来的「在新窗口打开」文字链已移除（查看器自带下载/打印，链接是重复入口）。

压缩包（zip/rar/7z/tar/gz…）没有预览器，按扩展名直接归为 unsupported；不会走文本读取与 512KB 大小上限，因此显示「不支持的预览文件」而不是文件过大。

统一预览的顶部工具条（行数 + 格式化/源码切换 + 编辑）也使用同一套圆角：分段控件放进无边框柔色轨道，选中项为白底小圆角浮块；编辑按钮改为同高 28px 的描边白底胶囊，悬停才出现品牌色。

# 主题架构（Theme Styles）

文件管理器的外观由 `themeStyle` 选择主题预设。当前预设为 `default` 与 `glass`；旧的 `glass` 布尔式开关仍作为兼容镜像存在，但不再决定行为。

## 状态模型

| 字段 | 取值 | 含义 |
|---|---|---|
| `theme` | `auto` / `light` / `dark` | 浅色 / 深色模式；与主题风格正交 |
| `themeStyle` | `default` / `glass` | 布局与材质预设 |
| `glassWall` / `glassImageId` / `glassTransparency` | 原样保留 | 只有 `themeStyle === "glass"` 时读取 / 显示 |
| `fontStyle` | 原有六种 | 只改文字色阶；默认 / 玻璃主题共同生效 |

`themeStyleOf()` 会把非法值（包括已移除的旧预设值）归到 `default`；`themeStyleDefOf(prefs)` 返回对应预设。旧的 `glass` 字段在读取时迁移为 `themeStyle`，写入 `themeStyle` 时同步维护旧镜像。

## 预设注册表

`THEME_STYLE_DEFS` 在 `lib/client.js`：

```js
default: { id: "default", layout: "classic", material: "flat",  glassSettings: false }
glass:   { id: "glass",   layout: "classic", material: "glass", glassSettings: true  }
```

- `layout`：布局命名空间（根节点 `data-dfx-layout`）；CSS 按它组织页面结构。
- `material`：材质能力；只有 `glass` 会启用旧玻璃 class、窗口透底、玻璃菜单与终端。
- `glassSettings`：是否渲染玻璃背景 / 背景图片 / 背景透明度设置项。
- 当前 `glassOn(prefs)` 等价于 `themeStyleDefOf(prefs).material === "glass"`。
- `THEME_STYLE_IDS`：串行化时使用的预设 id 顺序，现为 `default`、`glass`。
- `THEME_STYLE_CHOICES`：设置中心里的选项，当前为「默认」「玻璃」。

## 根节点标记

`lib/client.js` 在根节点写入：

- `data-dfx-theme`：当前 `themeStyle`（`default` / `glass`）
- `data-dfx-layout`：当前预设的 layout（当前均为 `classic`）
- `data-dfx-material`：当前预设的 material（`flat` / `glass`）

根节点同时挂 `dfx-glass-strong`、`dfx-wall-*` 等材质 class（仅 glass 预设开启），并保持 `theme` 的深浅色逻辑不变。

## 字体风格

`fontStyle` 仍是六种文字色阶（跟随 DSH / 墨蓝 / 纯墨 / 暖灰 / 海盐青 / 藕荷紫）。它只改文字颜色，不改字体，对默认和玻璃主题共同生效。

## 维护规则

1. 新增或切换主题只改 `THEME_STYLE_DEFS`、`THEME_STYLE_IDS`、`THEME_STYLE_CHOICES` 与 `glassOn()` 的材质判断。
2. 玻璃设置只在 `glassSettings: true` 的预设中出现；不要让隐藏的玻璃配置丢失。
3. 新主题若需要新布局，只在根节点下增加一个 `layout === "<id>"` 的节点区域，复用现有 actions 和状态；业务逻辑不能复制第二份。
4. 回归时优先确认 `default` 与 `glass` 的原有外观和所有玻璃设置项。

## 玻璃背景预置

玻璃主题的「玻璃背景」选项来自 GLASS_WALL_CHOICES（春灼、芋荷、晴遥、云笺、江绯、蜜晚、暖阳、雾灰、静光）。新增的「静光」id 为 still，只设置玻璃的 --dfx-wall-bg 为预烘焙的模糊壁纸 + 原静光渐变；不改任何布局，也不恢复静光主题预设。选择它时 themeStyle 仍是 glass。

静光玻璃背景还会把该预设的玻璃白雾压低（tint 16% / pane 18% / foot 22%），并沿用原静光的蓝色墨阶；这些只作用于 dfx-wall-still，不改变其他玻璃背景或布局。

静光玻璃背景不受「背景透明度」影响：该预设会跳过窗口玻璃的透明度 token（windowGlassOn=false），并把底图设为不透明，以保持原静光的完整色感；其他玻璃背景仍照常使用透明度设置。

## 统一预览与属性面板

右侧面板不再有「预览 / 详情」两套模式，「右侧面板默认内容」设置项已移除。每个条目统一显示：顶部文件信息，中间可滚动预览（文件夹显示 16:9 封面 + 三列 4:3 缩略图（封面和缩略图带 2–3px 哑光内衬 + 高对比度细边框，浅色图片也能分辨边界）；没有图片时用列表同款蓝色文件夹图标和「没有图片预览」提示），底部是带展开按钮的属性卡片区：默认只显示 类型 / 大小 / 位置，点击「展开全部」后在同一网格追加 创建时间 / 修改时间 / 最近访问 / 权限（有 Git/链接时也会追加）；名称已在标题中，不再重复。图片预览的 body 使用 flex 布局，图片用 margin:auto 水平/垂直居中（不挤占属性区）；较小的图片不再贴左上角。图片预览使用 border-box 的 max-width: 100%（画廊封面/缩略图同样），避免宽度 100% 再加 1px 边框产生 2px 的横向溢出滚动条。

空文件夹（没有图片）与无法预览的文件共用同一种满高占位卡片：文件列表同款彩色类型图标 + 下方一行说明文字（「没有图片预览」/「不支持的预览文件」/「文件过大，未生成预览」），背景按类型色微染并带柔和径向光晕。进入文本编辑时，整个属性区和顶部 meta 行都隐藏，把高度让给编辑器。
