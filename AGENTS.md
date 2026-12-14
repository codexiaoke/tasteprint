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

V0.1 第 1 步：基准设计和旋钮（见 docs/architecture.md 第 6、7 节）。已完成生成器、组合规则、来源说明和示范页面，等待用户确认示范页面的视觉效果。

- 生成设计参数：`node scripts/tokens.mjs --format json|css|tailwind [--input knobs.json] [--output file] [--prefix tp]`
- 彩色语义角色中，`<color>-text` 为第 11 阶，`<color>-text-strong` 为第 12 阶；中性色为 `text-muted`（11）和 `text`（12）。
- 示范页面在 `baseline/samples/`，`theme.css` 由生成器以默认旋钮生成，不要手改。
