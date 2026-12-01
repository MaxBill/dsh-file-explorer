# 用 ego-browser 调试面板

界面改动不用手动截图：起一个测试宿主，用 `ego-browser` 驱动浏览器，点开面板、执行操作、把截图存下来。

## 1. 起测试宿主

面板需要一个带插件的 DSH 实例，不要动正在用的那个：

```bash
PID=$(lsof -nP -iTCP:3199 -sTCP:LISTEN -t 2>/dev/null | head -1)
[ -n "$PID" ] && kill -9 "$PID"
export DSH_HOME=/tmp/fe-compose
rm -f /tmp/host.log
nohup "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  --profile fe-check --no-open --port 3199 > /tmp/host.log 2>&1 &
for i in $(seq 1 30); do sleep 1; grep -q 'dsh web: http' /tmp/host.log && break; done
grep -o 'http://127.0.0.1:3199/?token=[A-Za-z0-9_-]*' /tmp/host.log | tail -1
```

**必须用带 token 的 URL**：裸 `http://127.0.0.1:3199/` 会显示 `dsh web authentication required`。

## 2. 一次调试脚本的样子

```bash
ego-browser nodejs <<'EOF'
const task = await taskSpace("dsh-file-explorer dev");
const page = task.page("p1");
await page.goto("http://127.0.0.1:3199/?token=<TOKEN>", { timeout: 40000 });
await page.waitForTimeout(4500);

// 关掉首次进入的对话框
await page.evaluate(() => {
  const d = document.querySelector('[role="dialog"]');
  if (d) Array.from(d.querySelectorAll('button')).pop()?.click();
});

// 打开面板
await page.click('loc=css:button[aria-label="文件管理器"]', { label: "open file manager" });
await page.waitForSelector(".dfx-root", { state: "visible", timeout: 10000 });

// 断言 + 截图
const state = await page.evaluate(() => ({
  rows: document.querySelectorAll(".dfx-rows > *").length,
  tools: Array.from(document.querySelectorAll(".dfx-tool")).map((b) => b.textContent.trim()),
}));
await page.screenshot({ path: "/tmp/ego-dsh.png" });
console.log({ state });

await task.finish({ keep: [] });
EOF
```

## 3. 常用操作

| 目的 | 写法 |
|:--|:--|
| 看结构 / 找元素 | `await page.snapshot()`，元素带 `ref=N` 和 `loc=css:…` |
| 点元素 | `page.click('@10')` 或 `page.click('loc=css:button[aria-label="排序"]', { label: "open sort" })` |
| 等状态 | `page.waitForSelector('.dfx-term', { state: 'visible' })` |
| 读页面状态 | `page.evaluate(() => ({ … }))`（回调只在页面里跑） |
| 截图 | `page.screenshot({ path: '/tmp/x.png' })`，父目录会自动建 |
| 输入 | `page.fill(selector, text)` / `page.keyboard.type(text)` |
| 拖拽 | `page.mouse.move(x, y)` + `mouse.down()` + `move()` + `mouse.up()` |

## 4. 规矩

- 一个调试目标用一个 TaskSpace，名字写清楚；同一目标的下一次调试复用它（先 `listTaskSpaces()` 找 id）
- 每次脚本最后 `task.finish({ keep: [] })`，只有需要给你留着看时才 `{ keep: ["p1"] }`
- 一次脚本里把「操作 + 等待 + 取样」串起来，少来回
- 每个 `ego-browser nodejs` 都是新进程，变量不跨脚本；任务空间、标签、页面标签会保留

## 5. 常见坑

| 现象 | 原因 / 处理 |
|:--|:--|
| `dsh web authentication required` | 用了不带 token 的 URL |
| 点不到侧栏按钮 | 先 `snapshot()` 确认 `aria-label`，再 `loc=css:` 点 |
| 面板没出来 | 等 `.dfx-root`，首次进入还有对话框要关 |
| 截图是空白 | 页面还没渲染完，先 `waitForTimeout` 或 `waitForSelector` |
