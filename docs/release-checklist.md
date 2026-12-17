# 发布清单

## 0. 开发完成后的提交顺序

1. 先更新版本号（package.json）和版本更新页话术（lib/client.js 的 VERSION_HISTORY），README 的版本示例同步。
2. 把版本号与「本次更新」话术发给用户确认。
3. 用户确认后，才提交到 develop；未确认前不要 commit。

发布与市场数据的经验，按顺序做，避免重复踩坑。

## 1. 发布前：验证产物，而不是本地

```bash
npm pack --dry-run | grep -E "package size|total files"   # 体积与文件数是否符合预期
npm publish --registry=https://registry.npmjs.org
# 发完必须回读，确认 tarball 里真的有该有的东西
cd /tmp && npm pack @maxbill/dsh-file-explorer@<版本> --registry=https://registry.npmjs.org
tar -xzf maxbill-dsh-file-explorer-<版本>.tgz && node -e "
  const pkg=require('./package/package.json');
  console.log(pkg.version, (pkg.files||[]).includes('vendor'), pkg.optionalDependencies);
"
```

本地测试通过不等于发出去的包是对的：2026-12-02 的 1.2.2 就因为只测了本地，发出去才发现少了 `vendor/` 与 `lib/` 的修复。

## 2. 未提交的改动，先提交再切分支

**绝不能**在有未提交改动时执行 `git checkout <分支> && git reset --hard origin/<分支>`。
1.2.2 的 `lib/` 修复与 `package.json` 改动就是这样被清掉的（vendor 二进制因为是 untracked 才活下来），结果发了一个「有二进制、没代码」的版本。

规则：
- 切分支或合并前先 `git status`，有改动就提交或 stash
- 发布提交用 `git add <明确的路径>`，避免把无关文件带进去
- 打完 tag 发现打错，改代码后要 `git tag -d` + 删除远端 tag 再重打；npm 已发布的版本不能覆盖，只能升版本 + `npm deprecate`

## 3. 市场数据的两条链路

| 数据 | 来源 | 生效条件 |
|:--|:--|:--|
| 网站 / 「发现」页 | `awesome-dsh-plugin.com/index.json` | PR 合并后随站点重建 |
| **插件市场卡片**（描述、首图） | npm 包 **`dsh-plugin-catalog`**（每天约北京 14:30 重建） | 先合并 PR，再等下一次 catalog 重建 |

所以改描述或首图后：
1. 提交 PR 到 awesome-dsh-plugin（描述在 `data/plugins/MaxBill__dsh-file-explorer.yml`）
2. 等维护者合并（习惯北京早上 ~6:50 批量合并）
3. 等每日 catalog 重建（UTC 02:23 起跑，实际约 06:2x–06:5x UTC 发布 = 北京 14:2x–14:5x）
4. jsdelivr 对新版本号会自动刷新，个别情况可 `https://purge.jsdelivr.net/npm/dsh-plugin-catalog/index.json`

## 4. 首图：screenshots.json 最多 8 张

市场的 `scripts/probe-screenshots.mjs`：

```js
const MAX_SHOTS = 8
if (list.length > MAX_SHOTS) return { problem: '...the cap is 8' }
```

超过 8 张会让**整份声明被拒绝**，回落到空的 legacy 数据 —— 市场卡片一张图都不显示，而且不会有任何报错。

- 新图要放第一位（卡片按顺序取）
- 换首图时把被取代的旧图删掉，不要「加一张」
- 图片 1440 宽左右即可

## 5. 发布顺序

1. 版本号 + 提交（develop）
2. PR → main，合并
3. **把 main 合回 develop**（见第 7 节，别忘）
4. `git tag -a v<版本>` + push
5. `npm publish --registry=https://registry.npmjs.org`
6. 回读 npm 上的 tarball 内容（见第 1 条）
7. gh release create v<版本> --title "v<版本> —— <主要升级描述>"（见第 6 节）
8. 旧版本有问题：npm deprecate @maxbill/dsh-file-explorer@<旧版> "<提示>"
9. awesome 列表：改 data/plugins/MaxBill__dsh-file-explorer.yml → node scripts/generate-readme.mjs → PR 到 awesome-dsh-plugin/awesome-dsh-plugin


## 6. GitHub Release 命名规范

标题统一为 **vX.X.X —— 主要升级描述**：

- 前缀必须带 v（与 tag 一致），三段版本号写全
- 分隔符用中文破折号 ——（两边各一个空格）
- 描述不超过 15 个字，只写这一版最主要的一件事
- 历史 release 缺描述的用 gh api -X PATCH .../releases/<id> -f name="..." 补齐

| 版本 | 标题 |
|:--|:--|
| v1.3.1 | v1.3.1 —— 终端保活与分类筛选 |
| v1.2.3 | v1.2.3 —— 内置 PTY 与终端空白修复 |
| v1.2.1 | v1.2.1 —— 面板内终端与标签 |
| v1.1.2 | v1.1.2 —— 预览时列宽修复 |
| v1.1.1 | v1.1.1 —— 搜索、预览与拖拽 |
| v1.0.1 | v1.0.1 —— 首个公开版本 |
| v0.24.0 | v0.24.0 —— 改用 scoped 包名 |
| v0.23.0 | v0.23.0 —— 打通 DSH 动作 |

## 7. 分支对齐（每次合并 PR 之后）

用「Create a merge commit」合并 PR 时，main 上会多出一个合并提交，develop 没有它，
于是 `main` 看起来领先 `develop`。**代码没有差异**，只是历史图形状不同。

每次 PR 合并后立刻对齐：

```sh
git fetch origin
git checkout develop
git merge --ff-only origin/main
git push origin develop
```

验证（两个都应为 0）：

```sh
git rev-list --count origin/develop..origin/main   # main 领先
git rev-list --count origin/main..origin/develop   # develop 领先
```

替代方案：PR 合并时选 **Rebase and merge**，main 历史里就是 develop 的提交，
不会产生合并提交，develop 永远不落后。
