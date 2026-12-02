# 往 awesome-dsh-plugin 提交条目

我们的列表条目在 `data/plugins/MaxBill__dsh-file-explorer.yml`，通过 fork + PR 提交。踩过的坑记在这里。

## 推送前必做

1. **YAML 只留一个结尾引号**
   替换 `description.en` / `description.zh` 时，单引号字符串的结尾只能有一个 `'`。
   写成 `...压缩解压。''` 会让 CI 报 `invalid YAML — deficient indentation`。
   本地先验：`node -e "require('js-yaml').load(require('fs').readFileSync('data/plugins/MaxBill__dsh-file-explorer.yml','utf8'))"`

2. **README 必须与 data/plugins 一致**
   CI 会检查 README 有没有和数据不符的改动。改完 yml 跑：
   ```
   node scripts/generate-readme.mjs
   ```
   会重新生成 README.md 与 README.zh.md，只动我们这一行。

3. **分支先 rebase 到最新 upstream/main**
   上游一天能合几百个 PR，分支几天就落后几百个提交，PR 会变成 `CONFLICTING`。
   推荐做法：把分支重置到 `upstream/main`，只保留一条干净的提交，再强推：
   ```
   git fetch upstream main
   git reset --hard upstream/main
   # 改 yml、生成 README、提交
   git push --force origin HEAD:upstream-entry
   ```

4. **推完等 check 变绿**
   ```
   gh pr view <号> --repo awesome-dsh-plugin/awesome-dsh-plugin --json mergeable,statusCheckRollup
   ```
   要看到 `mergeable: MERGEABLE` 且 `conclusion: SUCCESS`，否则维护者不会合。

## 提交流程

1. 在 fork 上建分支（如 `upstream-entry`），只改 `data/plugins/MaxBill__dsh-file-explorer.yml`
2. 跑 `node scripts/generate-readme.mjs`
3. 提交（中文提交信息），推到 fork
4. `gh pr create --repo awesome-dsh-plugin/awesome-dsh-plugin --head <fork>:upstream-entry`
5. 后续更新同一个分支，PR 会自动带上新提交
