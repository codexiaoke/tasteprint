# 项目专属 UI 指导技能模板

交付完成后，按用户确认的路径生成一份独立的 `SKILL.md`（参照 Nibferry 的 `nibferry-ui/SKILL.md` 与 Figma Code Connect 的精确代码片段思路）：

- **放进现有项目时**：默认放进 `.agents/skills/<项目>-ui/SKILL.md`（或 `.claude/skills/<项目>-ui/SKILL.md`，先问用户确认）；
- **单独做组件库时**：放进包内 `skills/<库名>-ui/SKILL.md`，随组件库一起分发。

卸载 Tasteprint 后，这份技能完全独立可用。下面是生成时的结构模板：

---

```markdown
---
name: {project-slug}-ui
description: {项目名称} 专属 UI 开发指导：使用本项目已确认的主题变量、组件与布局规范构建新页面或修改界面，保持视觉与交互一致。
---

# {项目名称} UI 开发指导

## 1. 主题与样式规则

- 样式入口：`{例如：import '@/ui/theme/theme.css'}`（全项目仅引入一次）。
- **禁止硬编码颜色和像素**：所有新增页面和样式只引用 `--{prefix}-*` 语义变量（见 `DESIGN.md`）。
- 支持浅色与深色两套主题（`data-theme="light|dark"`），新增页面必须在两种模式下验证文字对比度（≥ 4.5:1）。
- 不写污染全局标签（`button`、`input`、`body`）的样式；新增组件统一使用 `.{prefix}-*` 前缀。

## 2. 已交付组件与精确导入（优先复用，禁止重复造轮子）

<!-- 类似 Code Connect，直接给精确导入语句和最小可用片段，防止后续 AI 自己另画按钮或弹窗。 -->

| 用途 | 导入方式 | 最小用法 |
|---|---|---|
| 主/次操作按钮 | `import { Button } from '{importPath}'` | `<Button variant="primary">保存</Button>` |
| 表单输入 | `import { Input, Field } from '{importPath}'` | `<Field label="名称"><Input /></Field>` |
| 工作区布局 | `import { WorkspaceLayout } from '{importPath}'` | `<WorkspaceLayout sidebar={...}>{...}</WorkspaceLayout>` |

## 3. 本项目核心布局与交互约定

- **主操作唯一**：同一任务区最多一个实色主按钮，次要操作用描边或文字样式。
- **分层方式**：{例如：列表用 1px 分隔线而非卡片套卡片；静态内容不加阴影}。
- **表单与图标**：所有表单控件用项目统一外观，不用浏览器默认控件；不用文字头像和 emoji 当图标；纯图标按钮必须带 `aria-label`。
- **键盘与焦点**：Tab 路径可见焦点环；弹窗打开移入焦点、关闭返焦；搜索结果变化时输入框不跳动。

## 4. 禁止事项（Don'ts）

- 禁止引入未经确认的新 UI 组件库或网络字体。
- 禁止在新增组件里直接写 `#hex` 色值或脱离间距体系的随意像素。
- 禁止忽略空状态、出错状态和超长标题断行。

## 5. 改动验收

新增或修改页面后，在常规桌面宽（1280px）和窄窗（960px）的深浅色下分别确认：无横向滚动、无文字溢出/重叠、按钮热区 ≥ 24×24px、键盘可走通。
```
