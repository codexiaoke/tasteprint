---
name: tasteprint
description: Tasteprint 统一 UI 技能：支持无参考 UI 设计、纯 UI 诊断与规范指导、多途径参考学习与技巧沉淀、可点试用页与小调参条、通用与桌面端检查、偏好记忆以及多种交付方式（现有项目、独立组件库、任意现成组件库、纯设计指导与项目专属 UI 指导技能）。Use for UI design, UI critique/guidance, reference-driven styling, interactive HTML previews, rendered UI auditing, and design system delivery.
license: MIT
---

# Tasteprint

Tasteprint 是单一统一技能包，按用户请求只读取当前阶段需要的流程文件，不一次性加载全部文档。用用户的语言交付结果。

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
| 完整端到端（如“做个桌面软件，界面像 Codex”） | 先建 `.tasteprint/brief.md`（见[简报模板](templates/docs/brief.md)），再依次执行：学参考 → 试用页面 → 检查与评审 → 确认与偏好 → 交付与验收 |

> 浏览器能力见[浏览器弹性适配](adapters/browsers/README.md)（默认推荐 `$ego-browser`，兼容宿主内置与其他本地浏览器）；桌面软件截图见[本机桌面适配](adapters/desktop/README.md)；宿主差异见[宿主说明](adapters/hosts/README.md)。基准参数与组合规则在 [baseline/](baseline/principles.md)。

## 脚本工具（零依赖，Node.js 20+）

- `node scripts/tokens.mjs [--input knobs.json] [--format json|css|tailwind|dtcg|antd|design-md] [--prefix tp] [--name 项目名] [--baseline dir] [--output file]` — 确定性生成深浅色设计参数、CSS/Tailwind、W3C DTCG、Google `DESIGN.md` 或可选组件库主题
- `node scripts/reference.mjs --print-collector|--print-scanner|--input file [--knobs out.json] [--baseline dir]` — 网页采集、截图扫描与旋钮推算
- `node scripts/techniques.mjs add|search|list` — 技巧库查重入库与按问题检索（`techniques.md` / `reuse.md`）
- `node scripts/preview-bar.mjs [--input knobs.json] [--prefix tp] [--mode light|dark] [--output preview-bar.js]` — 生成试用页角落可收起的小调参条
- `node scripts/audit.mjs --print-auditor|--input raw.json [--scan-file 文件 ...] [--max 10]` — 页面通用检查、源码硬编码扫描与前 10 条问题汇总
- `node scripts/taste.mjs record|list|revoke|resolve` — 个人偏好与 6 级冲突优先级管理（`decisions.jsonl` / `taste.md`）
- `node scripts/inspect-project.mjs [--project dir] [--home dir]` — 只读摸底项目技术栈、已有组件库、未提交改动与三级自定义模板
- `node scripts/batch-learn.mjs init|enqueue|next|mark|status` — 集中学习小批队列、去重与断点续学（仅沉淀技巧库，绝不改偏好）
- `node scripts/eval.mjs prepare|score` — 生成脱敏真人盲选页并揭盲统计胜率与程序检查下限

## 阶段协作纪律

- 各阶段靠文件传递结果（`.tasteprint/` 与 `~/.tasteprint/`），不依赖对话记忆。
- AI 负责审美判断、展板、试用页与目标技术栈实现；配色计算、测量、检查、项目摸底、批量队列、偏好合并与盲选统计交给脚本。
- 固定评测题与盲选流程见 [evals/README.md](evals/README.md)。
