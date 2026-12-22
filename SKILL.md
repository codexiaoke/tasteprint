---
name: tasteprint
description: 用于设计新页面、界面改版、照参考（截图/网址/产品名）做 UI、UI 诊断与规范指导，产出可点试用页并按确认结果交付。用户说“好丑”“不好看”“照着某某做”“帮我排一下版”“帮我设计个界面”“定一套 UI 规范”“先出个能点的页面看看”时使用。不用于单处 CSS 小修（改个颜色、间距、对齐）和与界面设计无关的功能 bug 修复。Use for UI design, redesign, reference-driven styling, clickable previews and UI critique; not for one-line CSS tweaks or functional bug fixes.
license: MIT
---

# Tasteprint

按请求只读取当前阶段的流程文件，不一次性加载全部文档。

**路径约定**：`SKILL_DIR` 是宿主加载本技能时给出的技能目录，执行脚本一律写 `node "$SKILL_DIR/scripts/..."`（Node.js 20+，零依赖；环境变量不跨命令保留时直接代入实际路径），命令在用户项目根目录运行：

- `.tasteprint/knobs.json`：当前项目生效旋钮的**唯一来源**，试用页与交付都读它；
- `.tasteprint/work/`：项目内所有临时中间文件（首次使用先 `mkdir -p`），不散落项目根目录；
- `~/.tasteprint/references/<编号>/`：每个参考的全部素材与分析结果。

## 对用户说话与节奏

- **快但不能简陋**：首轮直接给 1 屏**像真软件、有细腻动效和顺手交互**的试用页；中间文档和独立子代理盲评留到正式交付前（或用户要求仔细评审时），但**绝不把“快”当成敷衍成骨架页的借口**。
- **脚本只守底线，体验由你把关**：脚本只能查对比度、横滚、原生标签和硬编码等硬指标，通过不等于好看好用。交付前必须**亲自在浏览器里点一遍、悬停一遍、打开弹窗看截图**，把对齐歪、悬停脏灰块、缺动效、控件难用这些脚本查不出的毛病自己修掉再给用户。
- **只说大白话**：不主动报脚本名、内部文件路径、检查术语和报错栈；用户追问细节时再展开。
- **首轮回复只给三样**：预览图与试用页链接、3 句设计取舍（含拿不准处）、一句“调样式”提示。

> ✗ 反例：“已运行 reference.mjs 并生成 direction.md，阻断 0 / 明显 0，硬编码扫描通过，请确认旋钮。”
>
> ✓ 正例：（预览图）“试用页在这里，双击就能点：`.tasteprint/preview/index.html`。
> 一打开就是任务列表，没放用不上的统计卡；参考里的窄侧栏和细分隔线学了，大色块按钮没搬；右侧详情栏要不要默认收起，想听你的。
> 右下角‘调样式’能现场换深浅、疏密和圆角。”

## 最高底线：不影响用户的正常使用

- 试用页面只放在用户项目独立的 `.tasteprint/preview/`，确认交付前不改现有业务页面、样式和配置，不擅自改 `.gitignore`。
- 交付的样式变量带项目专属前缀，只作用于新组件，不改全局样式，不动未提交修改，装新包或改配置前先问。
- 浏览器与本机桌面软件只看不改；私人截图和参考库只存本机 `~/.tasteprint/`，绝不进项目仓库。
- 卸载 Tasteprint 后，已交付的代码、设计说明和项目专属 UI 指导技能照常独立可用。

## 按场景加载流程

| 用户想做什么 | 加载并遵循 |
|---|---|
| 给了参考（截图 / 网址 / 产品名），要学风格或只分析参考 | [学参考](workflows/learn-reference.md) |
| **集中攒招数**（给截图文件夹 / 一组网址 / 画板，分批沉淀技巧库，不改偏好） | [集中学习](workflows/batch-learn.md) |
| **没给参考**，直接做 UI 设计（如“帮我设计一个设置页/桌面软件”） | [UI 设计](workflows/ui-design.md) |
| **只问建议或诊断页面**，不改业务代码（如“帮我看看哪里丑/定个规范”） | [UI 指导](workflows/ui-guide.md) |
| 做出 1～2 屏能点、带角落小调参条的试用页面 | [试用页面](workflows/preview-page.md) |
| 检查页面毛病、桌面端核对或独立盲评 | [通用检查与评审](workflows/check-and-review.md) |
| 确认方向、处理分歧、查看/修改/撤回个人审美偏好 | [确认与记住偏好](workflows/confirm-taste.md) |
| 选交付方式并落地（现有项目 / 独立组件库 / 任意现成库 / 纯设计指导 + 项目专属技能） | [交付与验收](workflows/deliver.md) |
| 完整端到端（如“做个桌面软件”） | 有参考走[学参考](workflows/learn-reference.md)快路径，无参考走 [UI 设计](workflows/ui-design.md) → [试用页面](workflows/preview-page.md) → 停下等回复 → [确认](workflows/confirm-taste.md) → 全检与独立评审 → [交付](workflows/deliver.md) |

> 浏览器能力见[浏览器弹性适配](adapters/browsers/README.md)（默认推荐 `$ego-browser`，兼容宿主内置与其他本地浏览器）；桌面软件截图见[本机桌面适配](adapters/desktop/README.md)；宿主差异见[宿主说明](adapters/hosts/README.md)。基准参数与组合规则在 [baseline/](baseline/principles.md)。

## 阶段协作

- 各阶段靠文件传递结果（`.tasteprint/` 与 `~/.tasteprint/`），不依赖对话记忆。
- AI 负责审美判断、布局细节、交互动效实现，以及**亲自在浏览器里上手体验与看图把关**；脚本只负责配色计算、参考测量、对比度/横滚/原生标签等机械底线检查和偏好合并（用法见各流程文件）。
- 固定评测题与盲选流程见 [evals/README.md](evals/README.md)。
