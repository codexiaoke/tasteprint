# Tasteprint

**让 AI 学会你的审美。**

*Your taste. Your design system.*

Tasteprint 是运行在 Codex、Claude Code、Cursor 等编程助手里的统一 UI 设计技能包。无需独立应用、无需后台服务，**零第三方依赖**（只需 Node.js 20+）。

用户只要说出想做什么（可以给参考截图/网址/产品名，也可以不给参考），Tasteprint 负责 **UI 设计**、**UI 指导**和**学参考**：做出能点、能调样式的独立试用页面供你确认，再按你的选择安全交付——放进现有项目、独立组件库、接入任意现成组件库，或纯设计指导——并可附带一份**项目专属的 UI 指导技能（`SKILL.md`）**，卸载 Tasteprint 后已交付代码和规范照常独立可用。

## 核心特点

- **不影响用户的正常使用**：试用页放在独立目录 `.tasteprint/preview/`，样式带专属前缀不改全局，文件导出支持 `--no-overwrite` 防误覆盖，不动未提交的 Git 改动，装新包先问，浏览器与本机软件只看不改，私人截图只存本机 `~/.tasteprint/`。
- **4 套内置基准风格 + 开放变量层**：覆盖生产力工具、编辑阅读、个人生活与高密控制台四类场景，按需求自动推荐起步基准；`theme.css` 与 6 个旋钮提供 OKLCH 确定性骨架，项目视觉扩展可在 `overrides.css` 自由发挥不被锁死。
- **确定性硬底线脚本 + 宿主视觉验收**：零依赖脚本守住零原生控件、对比度（含深浅焦点环）、套娃焦点、浮层贴边/遮挡、热区、中文排版与源码硬编码等红线，支持 `window.__tasteprintAuditRoot` 局部范围检查与现成组件库焦点过滤；审美构图与亲自看图体验交给宿主 AI。
- **双模式工程交付与自包含项目技能**：自动摸底已有项目（`adopt-existing` 顺应既有目录与样式约定，不碰未提交改动和无关页面）或新项目（`greenfield-nibferry` 分层结构），支持 CSS 变量、Tailwind v4、W3C DTCG 2025.10、Google `DESIGN.md` 及任意现成组件库接入（内置 Ant Design 作为可选示例）；可生成含 `SKILL.md`、可编译示例与验收基准图的项目专属 UI 技能包，卸载 Tasteprint 后照常独立使用。

## 实拍效果展示

四套内置基准（均为零第三方依赖、双击可试用的真实浏览器截屏，全量自动检查 0 阻断 / 0 明显 / 0 细节）：

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/baseline-productivity.png" alt="productivity 基准：克制的生产力工具" />
      <br /><strong><code>productivity</code> · 克制的生产力工具（默认）</strong><br />
      <sub>团队任务、协作看板、审批工单 · 浅色默认 · 示范页：<code>baseline/samples/task-list.html</code></sub>
    </td>
    <td width="50%">
      <img src="docs/assets/baseline-editorial.png" alt="editorial 基准：温润编辑与知识阅读" />
      <br /><strong><code>editorial</code> · 温润编辑与知识阅读</strong><br />
      <sub>读书摘录、知识库、长文写作 · 暖纸色 15/26px · 示范页：<code>baselines/editorial/samples/reading-notes.html</code></sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/baseline-consumer-calm.png" alt="consumer-calm 基准：轻盈个人与生活工具" />
      <br /><strong><code>consumer-calm</code> · 轻盈个人与生活工具</strong><br />
      <sub>订阅提醒、个人财务、习惯打卡 · 柔和圆角与 38px 主指标 · 示范页：<code>baselines/consumer-calm/samples/personal-planner.html</code></sub>
    </td>
    <td width="50%">
      <img src="docs/assets/baseline-console-dense.png" alt="console-dense 基准：高密研发与数据控制台" />
      <br /><strong><code>console-dense</code> · 高密研发与数据控制台</strong><br />
      <sub>发布运维、实时日志、API/SQL 工作台 · 深色默认 13px 高密列表 · 示范页：<code>baselines/console-dense/samples/ops-console.html</code></sub>
    </td>
  </tr>
</table>

**试用页 → 既有项目零侵入交付对照**（左：纯 HTML 试用页与右下角「调样式」条；右：接入已有 React 19 + Tailwind v4 工程后的真实界面，原侧栏与无关页面保持零改动）：

![试用页与既有工程交付对照](docs/assets/delivery-compare.png)

> 可随时在本地查看或按场景推荐内置基准：`node scripts/baselines.mjs list`、`node scripts/baselines.mjs recommend --query "个人订阅提醒"`。

## 安装（整包克隆）

Tasteprint 包含入口、流程、基准设计、模板与零依赖脚本，**请整包克隆安装**（不要只复制单个 `SKILL.md`），无需 `npm install`。

**Codex**

```sh
git clone https://github.com/codexiaoke/tasteprint.git ~/.agents/skills/tasteprint
```

**Claude Code**

```sh
git clone https://github.com/codexiaoke/tasteprint.git ~/.claude/skills/tasteprint
```

**Cursor**

```sh
git clone https://github.com/codexiaoke/tasteprint.git ~/.cursor/skills/tasteprint
```

在编程助手中调用 `$tasteprint`（Codex）或 `/tasteprint`（Claude Code），直接说出你的需求即可。浏览器能力弹性适配，默认推荐搭配 `$ego-browser`，也原生支持宿主内置浏览器及其他本机浏览器工具。

## 常见用法

**参考驱动设计（完整闭环）**

> 我要做一个桌面软件，界面和 Codex 差不多。先学参考给我看对照展板，再做能点的试用页确认，最后按我选的技术交付。

**无参考 UI 设计**

> 帮我设计一个面向开发者的工作区设置页，先做可点试用页，不要卡片套卡片。

**纯 UI 指导与诊断（不改代码）**

> 帮我检查当前页面在窄窗口、深色模式和键盘操作下的问题，标出具体位置并按影响给最多 10 条带数字的改法，不要改代码。

**集中学习攒技巧库**

> 帮我集中学习这个本地截图文件夹里的界面，每批 5 张，把好用的结构招数沉淀到技巧库里，不要改我的个人偏好。

## 本地验证

```sh
npm test
```

架构设计与使用流程见 [docs/architecture.md](docs/architecture.md) 与 [docs/usage-flow.md](docs/usage-flow.md)。

## 参与项目

欢迎[提交案例或建议](https://github.com/codexiaoke/tasteprint/issues)。提供截图时请使用有权公开的素材，并移除账号和私人信息。

## 许可证

[MIT](LICENSE)
