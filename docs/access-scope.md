# 文件访问范围（默认 / 增强）

设置入口：文件管理器 → 更多 → 选项 → 启动与恢复 → **插件启动设置**。

- **默认（推荐）**：主目录（`$HOME`）+ DSH 工作区；系统回收站仍按原有逻辑可访问。DSH 工作区来自 host 的 `ctx.workspaceRegistry.list()`，它的 `path` 是 `fs.realpath` 规范化过的 canonical 路径，每次请求读取，新增/删除后即时生效。
- **增强（需确认）**：系统允许访问的全部目录。仍然走 `realpath`，写操作不改；只是不再要求目标位于主目录或工作区下。Windows 盘符 / UNC 同样走平台路径判断。
- 首版设置存在 client 的 `dsh-file-explorer:prefs.accessMode`（`default` | `enhanced`）。面板挂载时在布局 effect 里同步 `dsh-file-explorer-access=enhanced` cookie（Path=/api/file-explorer），卸载时清掉；因此**切换后要重新打开文件管理器才生效**。host 从 cookie 读模式并用 AsyncLocalStorage 放进请求 context，所有 `safePath` 调用（读、写、上传、下载、预览、搜索、Git、终端 cwd 等）共用同一个访问判断。
- `safePath`：先用 `expandHome` 支持 `~` 与 `~/`（也识别 Windows 反斜杠分隔符），再 `resolve`、`realpath`；按平台语义（`path.relative`，Windows 大小写不敏感）判断 canonical 目标是否位于允许根内。`..` 和符号链接逃逸都会被 realpath 后拦截；别名路径（如 macOS 的 /tmp → /private/tmp）只要能规范化到允许根就放行。缺失路径在允许根外仍返回 403，在允许根内返回 404。
- `insideRoot` 是唯一的访问判断；`ROOT` 仍是 `homedir()`，用于默认位置、常用位置和 `~`。列表的 `root` 改为当前盘的文件系统根（`path.parse(dir).root`），`parent` 在盘根为 null；地址栏的 `~` 与相对输入仍然基于 `homePathRef`，不能用 filesystem root 替代。
- 保护：`isBoundaryRoot` 禁止重命名 / 删除 / 移动 / 回收 / 复制 `$HOME` 与文件系统根（以及 HOME_REAL）。
- `/roots` 现在返回 POSIX 的 `/` 或 Windows 的盘符根；`/shortcuts` 仍用 `HOME` 提供常用目录。
- 测试：`test/host-api.test.mjs` 覆盖默认 403、enhanced cookie 读写、DSH workspace 允许 / 撤销、symlink 逃逸、前缀兄弟目录、根目录保护，以及 cookie 解析。
