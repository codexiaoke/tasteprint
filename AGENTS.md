# Tasteprint 开发约定

Tasteprint 是运行在编程 Agent 中的 UI 设计 Skill。架构以 [docs/architecture.md](docs/architecture.md) 为准，实现与文档不符时先停下来提问。

## 规则

- **不引入任何第三方依赖。** 不写 `dependencies` 和 `devDependencies`。只用 Node.js 内置模块和浏览器标准 API。
- **核心逻辑写成纯函数。** `scripts/lib/` 下的模块不能导入 `node:` 模块，也不能使用 `process`、`fs`、`window`、`document`，保证同一份代码既能在 Node.js 运行，也能注入浏览器页面执行。读写文件、解析命令行参数放在 `scripts/` 下的入口文件里。
- **ES Module，Node.js 20 及以上。** 测试使用 `node:test` 和 `node:assert/strict`，测试文件放在 `tests/`，以 `.test.js` 结尾，用 `npm test` 运行。
- **确定性。** 相同输入必须得到完全相同的输出。不使用随机数和当前时间。
- **文档与面向用户的文字用中文。** 代码标识符和注释可以用英文。
- **不改** `docs/architecture.md`、`README.md`、`AGENTS.md`，需要修改时在汇报里提出。
- 不推送，不合并。

## 当前状态

V0.2 多基准风格与全链路能力已实现并通过 62 项自动化测试与多轮独立无上下文盲测验收（架构见 `docs/architecture.md` 与 `docs/usage-flow.md`）。

- 内置基准查询与推荐：`node scripts/baselines.mjs list|recommend [--query 场景描述]`；内置 4 套基准（`productivity` 位于 `baseline/`，`editorial` / `consumer-calm` / `console-dense` 位于 `baselines/<id>/`），`tokens.mjs`、`preview-bar.mjs`、`reference.mjs`、`taste.mjs` 均支持 `--baseline <id|dir>`。
- 设计参数与多格式导出：`node scripts/tokens.mjs --format json|css|tailwind|dtcg|antd|design-md [--input knobs.json] [--output file] [--no-overwrite] [--prefix tp] [--name 项目名] [--baseline id|dir]`
- 开放式变量层约定：`theme.css` 由生成器确定性生成，项目级视觉扩展（多级表面、发丝边框、双色角色等）写入同目录 `overrides.css`（紧随 `theme.css` 引入，重跑 `tokens.mjs` 不覆盖）；`preview-bar.js` 仅在用户手动调参时覆写对应维度，不冲掉页面自定义变量。
- 参考采集与旋钮推算：`node scripts/reference.mjs --print-collector|--print-scanner|--input file [--knobs out.json] [--baseline id|dir]`
- 技巧库管理：`node scripts/techniques.mjs add|search|list`（`desktop` 与 `web` 双向召回，同分优先本端与 `all`）
- 试用页小调参条：`node scripts/preview-bar.mjs [--input knobs.json] [--output preview-bar.js] [--prefix tp] [--mode light|dark] [--baseline id|dir]`
- 通用检查与源码扫描：`node scripts/audit.mjs --print-auditor|[--input raw.json ...] [--scan-file file ...] [--max 10] [--output summary.json]`（覆盖全 DOM 含未打开 `<dialog>` 原生控件、文本/控件/焦点环 >= 3:1 对比度、组合输入框套娃双焦点环、展开浮层贴边与遮挡弹窗底栏、扁宽日历、高位抽屉遮罩识别、第三方组件库焦点规则过滤、`window.__tasteprintAuditRoot` 局部范围检查及源码硬编码扫描）
- 偏好与冲突优先级：`node scripts/taste.mjs record|revoke|list|resolve [--baseline id|dir]`
- 项目摸底与三级模板查找：`node scripts/inspect-project.mjs [--project dir] [--home dir] [--output out.json]`（自动判定 `adopt-existing` / `greenfield-nibferry` 两种工程模式并探测既有目录与样式约定）
- 集中学习与盲选评测：`node scripts/batch-learn.mjs init|enqueue|next|mark|status`、`node scripts/eval.mjs prepare|score`
- 彩色语义角色中，`<color>-text` 为第 11 阶，`<color>-text-strong` 为第 12 阶；中性色为 `text-muted`（11）和 `text`（12）。
- 示范页面分别位于 `baseline/samples/` 与 `baselines/<id>/samples/`，各目录 `theme.css` 由生成器以对应基准默认旋钮生成，不要手改。
