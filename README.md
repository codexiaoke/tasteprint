# Tasteprint

**让 AI 学会你的审美。**

*Your taste. Your design system.*

Tasteprint 是运行在 Codex、Claude Code、Cursor 等编程助手里的统一 UI 设计技能包。无需独立应用、无需后台服务，**零第三方依赖**（只需 Node.js 20+）。

用户只要说出想做什么（可以给参考截图/网址/产品名，也可以不给参考），Tasteprint 负责 **UI 设计**、**UI 指导**和**学参考**：做出能点、能调样式的独立试用页面供你确认，再按你的选择安全交付——放进现有项目、独立组件库、接入任意现成组件库，或纯设计指导——并可附带一份**项目专属的 UI 指导技能（`SKILL.md`）**，卸载 Tasteprint 后已交付代码和规范照常独立可用。

## 核心特点

- **不影响用户的正常使用**：试用页放在独立目录 `.tasteprint/preview/`，样式带专属前缀不改全局，不动未提交的 Git 改动，装新包先问，浏览器与本机软件只看不改，私人截图只存本机 `~/.tasteprint/`。
- **确定性脚本 + AI 判断分工**：深浅色 OKLCH 配色与对比度保底、网页样式采集、截图像素扫描、小调参条、页面与源码检查、偏好合并、集中学习队列、真人盲选统计均由零依赖脚本完成；审美拆解、展板与代码编写交给宿主 AI。
- **多种输出与交付**：支持 CSS 变量、Tailwind v4、W3C DTCG 2025.10、Google `DESIGN.md` 以及任意现成组件库接入（内置 Ant Design 作为可选示例）；支持项目与本机自定义工程模板覆盖。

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
