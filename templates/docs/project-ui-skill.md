# 项目专属 UI 技能模板（参照 Nibferry 技能包结构）

生成一份脱离 Tasteprint 也能长期生效的专属技能包，落位先经用户确认：

- 已有项目：顺应 `inspect-project.mjs` 返回的 `recommendedSkillDir`（如 `.agents/skills/<项目>-ui/`、`.claude/skills/<项目>-ui/`）；
- 新建应用：默认 `.agents/skills/<项目>-ui/`；征得同意后可在根部 `AGENTS.md` 补一行指引；
- 单独组件库：放在 `packages/<framework>/skills/<库名>-ui/` 随包分发，并在根部 `.agents/skills/<库名>-ui` 建软链方便本仓开发使用。

## 技能包目录结构

```text
<项目>-ui/
├── SKILL.md          # 场景路由表 + 组合约定 + 公开组件清单 + 禁用红线 + 验收标准
├── assets/           # 1～3 份真实可编译的页面/工作区组合示例（只从公开根入口导入）
└── references/       # 对应页面的深浅色真实渲染截图 PNG（直接复用已验收截图）
```

填写要求：

- 替换全部 `{...}` 占位，删掉与本项目无关的行。`name` 与目录名一致，只用小写字母、数字和连字符。
- 所有 CSS 变量必须写全 `--{prefix}-*` 前缀（禁止省略前缀写缩写）；数值优先引用 token 名而非裸像素。
- `assets/` 里的组合示例必须自包含：显式 import 它用到的所有样式（不暗中依赖未引入的业务 CSS）、包含完整的 Toast 清理计时与键盘关闭逻辑、不触发抢焦点的 `autoFocus`，且纳入类型检查。
- 根部 `AGENTS.md`（用户同意后写入）至少写清 4 件事：验证命令（`typecheck` / `build`）、目录职责（`theme` / `ui` / `features`）、不手改自动生成的 `theme.css`、以及修改 UI 前先读本专属技能。
- 导入语句和示例取自真实交付的代码；**只要设计指导**且无代码组件时，删掉 `assets/` 与第 2 节，保留 `references/` 截图供视觉对齐。
- 不引用 Tasteprint 的文件路径、脚本或 `--tp-*` 变量。

---

```markdown
---
name: {project-slug}-ui
description: 在 {项目名称} 中新增页面、修改界面、组合组件或调整样式时使用，包含主题变量、公开组件导入方式、页面组合示例、参考效果图与交互验收规范。
---

# {项目名称} UI 开发指导

先确定用户要在哪一屏完成什么动作；已有页面只改涉及的区域。先看下表找到最接近的场景，读取对应示例源码和参考效果图，接入时把示例里的本地数据换成真实业务数据与回调。

| 场景需求 | 从哪里开始 |
|---|---|
| {例如：主工作区 / 列表与筛选} | 读 [MainWorkspace.tsx](assets/MainWorkspace.tsx)，样式对齐 [主屏深色](references/main-dark.png) 与 [主屏浅色](references/main-light.png) |
| {例如：新建或编辑抽屉 / 表单} | 读 [EditorDrawer.tsx](assets/EditorDrawer.tsx)，交互对齐 [编辑浮层](references/editor.png) |

## 1. 主题与样式

- 样式入口：`{import '@/theme/index.css'}`（或依次引入 `theme.css` 与 `overrides.css`），全项目只引入一次。
- 颜色与视觉质感消费 `--{prefix}-*` 底座及项目扩展变量（深浅成对定义），完整配方见 `{DESIGN.md 路径}`；布局几何尺寸（网格轨道、容器最大宽、响应式 `clamp()` 等）按画面比例书写。
- 用 `data-theme="light|dark"` 切换深浅主题，新增或改动页面两种模式都要看过。
- 类名用 `.{prefix}-*`（或遵循原项目 CSS Modules 约定），不写 `button`、`input`、`body` 等裸标签全局样式。

## 2. 公开组件与组合约定

优先从公开根入口 `{@/ui 或 包名}` 导入并复用现有组件；不另造同类轮子，也不跨目录深引组件内部文件。需要查详细 Props、状态归属和键盘行为时，直接读该组件目录下的 `README.md`。

| 能力 | 公开导入 | 关键 Props / 变体 | 最小用法 |
|---|---|---|---|
| {主次按钮} | `{import { Button } from '@/ui'}` | `{variant: primary \| secondary \| ghost \| icon \| danger}` | `{<Button variant="primary">保存</Button>}` |
| {自绘下拉 / 日期} | `{import { DropdownMenu, DatePicker } from '@/ui'}` | `{label, value, options, onChange}` | `{<DropdownMenu label="项目" value={v} options={opts} onChange={setV} />}` |
| {搜索与输入} | `{import { SearchField, Composer } from '@/ui'}` | `{value, onChange, inputRef?, autoFocus?}` | `{<SearchField value={q} onChange={setQ} inputRef={ref} />}` |

### 最小新页面骨架

新增业务页面时，直接从下面骨架起步（只消费公开组件与 `--{prefix}-*` 变量，不在业务层新建全局散装类）：

```tsx
// 放入真实可运行的新页面最小骨架（含 AppShell / 顶栏 / 主区 / Toast 清理计时）
```

- **布局类归属**：明确列出哪些类属于组件库内部、哪些属于工作区特性层（以及所在 CSS 文件），禁止新页面跨层暗中依赖别的特性页样式。
- **状态归属**：表单草稿、筛选条件、选中记录和提交动作由业务页面持有，UI 组件保持受控、不含业务请求。
- **主次与层次**：同一任务区最多一个实色主按钮；{写清本项目表面分层方式，例如：外层底壳托起圆角主画布，列表用 1px 细分隔线，不卡片套卡片}。
- **对齐与数值**：Tab、表头、行首文字左边线对齐；数值列右对齐并设 `tabular-nums`；含中文的文本不用负字距。
- **动效与按压**：状态变化用 `var(--{prefix}-duration-state) var(--{prefix}-ease-standard)`，按钮按压带 `:active` 与 `var(--{prefix}-press-scale)`；弹窗、抽屉与浮层用 `var(--{prefix}-duration-overlay)` 配 `ease-enter` / `ease-exit`；遵从 `prefers-reduced-motion: reduce`。
- **悬停与焦点**：悬停底色只给有底色或描边的按钮，不给下划线 Tab 和纯图标按钮加灰方块；焦点环统一使用 `var(--{prefix}-focus-ring)`（深浅模式均 `>= 3:1`），复合输入框内部子按钮聚焦改用底色高亮不画第二圈外框；弹窗/抽屉打开移入焦点、关闭回到触发按钮。

## 3. 禁止事项（反例清单）

- 未经用户同意不引入新的组件库或网络字体。
- 禁止在组件规则里散落硬编码颜色（需先在 `overrides.css` 深浅成对定义为 `--{prefix}-*`），禁止手改自动生成的 `theme.css`。
- 禁止在组件外新增裸全局类或跨层依赖别的 `features/*` 私有类名；禁止用 `querySelector` 反查组件内部 DOM。
- 禁止在可复用输入组件内写死 `autoFocus`，禁止在模块顶层直接调用 `window.matchMedia`。
- 禁止使用浏览器原生 `<select>`、`<datalist>`、`<input type="date|time|color|file|number">`、未重画外观的复选/单选/滑块/进度条、原生校验气泡（表单必须 `novalidate` 并行内报错）以及按钮原生 `title` 提示。
- 禁止用 emoji 或单字方块当图标；纯图标按钮与下拉触发器必须有清晰描述字段/动作的 `aria-label`。
- 禁止漏掉空状态、出错状态、审批/删除撤销与超长标题断行截断处理。

## 4. 改完验收

1. **类型与导出**：如有 `tests/consumer.tsx`，跑一次类型检查确保公开入口导出完整。
2. **渲染与交互**：在 1280px 和 960px 宽、深色和浅色下各看一遍——无横向滚动、无溢出重叠、正文对比度至少 4.5:1、开关/复选框至少 3:1、可点区域至少 24×24px；对照 `references/` 核对视觉一致度；实际悬停、点击、打开抽屉/浮层并只用键盘走一遍。
```
