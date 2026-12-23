# 项目专属 UI 技能模板

生成一份脱离 Tasteprint 也能用的 `SKILL.md`，路径先经用户确认：

- 放进现有项目、只要设计指导：`.agents/skills/<项目>-ui/SKILL.md` 或 `.claude/skills/<项目>-ui/SKILL.md`；
- 单独组件库：`<库目录>/skills/<库名>-ui/SKILL.md`，随包分发。

填写要求：

- 替换全部 `{...}` 占位，删掉与本项目无关的行。`name` 与目录名一致，只用小写字母、数字和连字符。
- 导入语句和示例取自真实交付的代码。只要设计指导时没有组件，删掉第 2 节。
- 不引用 Tasteprint 的文件、脚本或 `--tp-*` 变量。

---

```markdown
---
name: {project-slug}-ui
description: {项目名称}的界面开发规范，包含主题变量、现有组件的导入方式、布局与交互约定。在本项目新增页面、修改界面、写组件或调整样式时使用。
---

# {项目名称} UI 开发指导

## 1. 主题与样式

- 样式入口：`{import '@/ui/theme/theme.css'}` 及（如有）`{import '@/ui/theme/overrides.css'}`，全项目只引入一次。
- 颜色与视觉质感消费 `--{prefix}-*` 底座及项目扩展变量（深浅成对定义），完整配方见 `{DESIGN.md 路径}`；布局几何尺寸（网格轨道、容器最大宽、响应式 `clamp()` 等）按画面比例书写。
- 用 `data-theme="light|dark"` 切换主题，新页面两种都要看过。
- 类名用 `.{prefix}-*`，不写 `button`、`input`、`body` 等裸标签样式。

## 2. 现有组件

优先复用，不另写同类组件。

| 用途 | 导入 | 最小用法 |
|---|---|---|
| {主次按钮} | `{import { Button } from '@/ui'}` | `{<Button variant="primary">保存</Button>}` |
| {表单输入} | `{import { Input, Field } from '@/ui'}` | `{<Field label="名称"><Input /></Field>}` |

## 3. 布局与交互

- 同一任务区最多一个实色主按钮，其余用描边或文字。
- {分层方式，例如：列表用 1px 分隔线，不用卡片；静态内容不加阴影}
- Tab、表头、行首文字左边线对齐；表头与列内容用同一种对齐，数值用等宽数字。
- 按钮、列表行、Tab、输入框、开关的状态变化用 `var(--{prefix}-duration-state) var(--{prefix}-ease-standard)` 过渡，按钮按压用 `:active` 与 `var(--{prefix}-press-scale)`；弹窗、遮罩和菜单的开合用 `var(--{prefix}-duration-overlay)` 配 `var(--{prefix}-ease-enter)` / `var(--{prefix}-ease-exit)`；系统要求减少动态效果时归零。
- 悬停底色只加在有底色或描边的按钮上，不加到下划线 Tab 和纯图标按钮。
- 下拉、日期、文件选择用锚定在触发控件旁的项目浮层组件，不用浏览器原生控件、不用第二个居中弹窗叠层，也不改成手打文本框；表单设 `novalidate` 并行内提示校验错误；增删改后给轻提示条（破坏性操作带撤销）。
- 焦点环可见；弹窗打开移入焦点，关闭后回到触发按钮。
- 不用 emoji 或文字当图标；纯图标按钮带 `aria-label`。

## 4. 禁止

- 引入新的组件库或网络字体，除非用户同意。
- 在组件规则里散落硬编码颜色（需先成对定义在 `theme/overrides.css` 变量层），或直接使用浏览器原生 `<select>`、`<datalist>`、`date/time/color/file/number` 与原生校验气泡。
- 漏掉空状态、出错状态和超长标题。

## 5. 改完检查

在 1280px 和 960px 宽、深色和浅色下各看一遍：无横向滚动、无溢出重叠、文字对比度至少 4.5:1、可点区域至少 24×24px。再实际悬停、点击、打开弹窗，并只用键盘走一遍。
```
