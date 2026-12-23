# 自写组件与工程架构模板（参照 Nibferry 提炼）

以 React + TypeScript 为例；Vue、Svelte 等框架沿用同样的分层、单组件目录、样式隔离和技能包结构，换成对应框架写法。**只生成确认页真实用到的组件和能力分组，绝不提前建空壳目录。**

## 架构分流原则

先看 `inspect-project.mjs` 返回的 `architectureMode` 与 `existingConventions`：

- **`adopt-existing`（用户已有项目）**：**一切顺应原项目规范**。组件放 `recommendedUiDir`、主题放 `recommendedThemeDir`、样式后缀与写法沿用原项目（Tailwind / CSS Modules / Less / Sass / plain CSS）、项目专属技能放 `recommendedSkillDir`，不另起与原项目冲突的目录体系。
- **`greenfield-nibferry`（空目录或从零新建）**：按下方参照 Nibferry 提炼的默认架构落地（可选**应用工程**或**独立组件库 / Monorepo**）。不复制 Nibferry 代码，也不要求引入它为依赖。

---

## 1. 能力模块分组（两种模式共用）

按 UI 能力组织组件，只创建当前项目实际用到的分组：

| 目录 | 放什么 |
|---|---|
| `theme/` | 底座 `theme.css` + `tokens.json`（脚本生成，重跑可更新）、按需承接试用页视觉扩展的 `overrides.css`（`--<前缀>-*`），以及供 TS/JS 消费的 `tokens.ts` |
| `components/layout/` | 应用壳、侧栏、顶栏、堆叠/行内间距、分栏与滚动区（`AppShell`、`Stack`、`ScrollArea`） |
| `components/input/` | 按钮、输入框、文本域、字段容器、复制按钮（`Button`、`Input`、`Textarea`、`Field`） |
| `components/selection/` | 自绘下拉、日期选择、复选框、单选组、开关、滑杆（`Select`、`DatePicker`、`Checkbox`、`Switch`） |
| `components/navigation/` | 导航项、标签页、面包屑（`Tabs`、`SidebarNav`） |
| `components/menu/` | 下拉菜单、右键菜单、操作菜单（`DropdownMenu`） |
| `components/overlay/` | 弹窗、右侧检视抽屉、悬浮提示（`Dialog`、`Drawer`、`Tooltip`） |
| `components/feedback/` | 轻提示条、警示条、空状态、进度指示、徽标（`Toast`、`Alert`、`EmptyState`、`Progress`） |
| `components/display/` | 表格、标签、头像、附件项（`Table`、`Tag`、`Avatar`） |
| `components/disclosure/` | 折叠面板、展开详情（`Disclosure`） |
| `components/search/` | 搜索弹窗、命令面板（`SearchDialog`） |
| `components/<产品特有>/` | 业务专属领域组件（如对话类用 `conversation/`），仍保持纯受控，业务请求与状态留给调用方 |

## 2. 单组件自包含规范

每个公开组件一个同名目录（如 `components/selection/Select/`），只为实际存在的逻辑建文件：

- `<Name>.tsx`：主实现与公开 Props 类型，只接收属性与回调，不写死业务文案；
- `<Name>.css`（已有项目用 CSS Modules 时改为 `<Name>.module.css`）：只用 `.<前缀>-*` 类名和 `var(--<前缀>-*)` 变量（含底座与 `overrides.css` 扩展变量），不写裸标签选择器，不散落硬编码色值；
- `README.md`（必填）：写清组件职责、**从公开根入口导入的最小用例**、Props 与回调表、状态归属、依赖的父组件/插槽，以及键盘与焦点行为。改动公开行为时同步更新它。

动效、悬停、对齐和零原生控件红线遵守[实现标准](../../workflows/preview-page.md#4-实现标准)。菜单、下拉、弹窗、日期等浮层的交互底层，按用户在交付第 1 步的选择：

- **自己写**：用 `<dialog>`、`popover` 等原生能力，补齐键盘、锚定与焦点返回，不加依赖；
- **装无样式底层**（如 Radix Primitives、Floating UI）：先列出包名，用户同意后再安装。

### 通用组件防坑底线（交付前逐项核对）

- **焦点环对比度与组合输入框**：所有焦点环统一消费深浅两套均满足 `>= 3:1` 对比度的 `--<前缀>-focus-ring`，禁止直接用低对比 `--<前缀>-accent-solid` 顶替；复合搜索/输入组件内层子按钮（如「清空」）的 `:focus-visible` 改用柔和底色高亮，不与外层 `:focus-within` 叠加第二圈外框。
- **输入框/搜索框不硬编码 `autoFocus`**：`SearchField`、`Composer` 等输入组件禁止写死 `autoFocus`（否则被常驻侧栏或示例页复用时会抢焦点），一律暴露可选 `autoFocus?: boolean` 和 `inputRef`；父页面通过 `ref` 聚焦，禁止用 `querySelector` 反查组件内部类名。
- **轻提示条（`Toast`）不留空气泡、不遮内容、带动作位**：退出淡出期间在组件内部缓存最后一条非空文案，绝不先清空文字再淡出成空壳；定位避开顶栏下方首条正文（推荐底部居中或右下角）；支持可选 `actionLabel` / `onAction` 用于「撤销」等即时回退。
- **下拉菜单（`DropdownMenu` / `Select`）**：触发器无论是否 `iconOnly`，可访问名称都应包含字段上下文（如 `aria-label="项目：客户运营"`）；`options` 支持 `{ value, label, disabled? }` 对象数组；定位用 JS 视口坐标测算并按剩余空间自动上下翻转（不单靠无降级的 CSS `anchor()`），打开新菜单立即关闭旧菜单避免切换鬼影。
- **窄窗侧栏抽屉与运行时安全**：窄屏展开的浮层侧栏必须带半透明遮罩层（scrim）、`<aside aria-label="...">` 和独立关闭入口，禁止把点击关闭直接挂在非交互 `<main>` 元素上；禁止在模块顶层直接调用 `window.matchMedia` 等浏览器全局 API（改放 `useEffect` 或带 `typeof window !== 'undefined'` 守卫的初始化函数，确保 SSR 与单测不崩溃）。

---

## 模式一：放进已有项目（`adopt-existing`）

顺应 `inspect-project.mjs` 探测到的既有路径与样式体系，只在原项目缺省处回退默认值：

```text
<项目根>/
├── DESIGN.md                              # 已有则增量合并，不覆盖
├── <recommendedSkillDir>/<项目>-ui/       # 顺应 .agents/skills、.claude/skills 等既有位置
│   ├── SKILL.md
│   ├── assets/                            # 1～3 份真实可编译组合示例
│   └── references/                        # 确认过的深浅色截图
├── <recommendedThemeDir>/                 # 如 src/styles/、src/theme/ 或 <UI目录>/theme/
│   ├── theme.css
│   ├── overrides.css                      # 可选：承接试用页深浅色视觉扩展变量
│   └── tokens.json
└── <recommendedUiDir>/                    # 如 src/components/ui/、components/ui/ 或 src/ui/
    ├── index.ts                           # 公开根入口，外部只从这里导入
    └── <能力模块>/<组件名>/                # <Name>.tsx + 样式 + README.md
```

用户同意改造已有旧页面时，按四步渐进替换，不破坏现有页面运行：

1. **查**：找出目标页面里写死的颜色、原生控件和重复样式；
2. **映射**：逐个对应到 `--<前缀>-*` 变量或新组件；
3. **分批换**：一次只改一个页面或区域，保持项目随时能构建运行；
4. **检查**：每换完一块，按[检查与评审](../../workflows/check-and-review.md)检查，并与确认过的试用页对照。

---

## 模式二：从零新建（`greenfield-nibferry`）

### 路径 A：新建应用工程（单仓 Web / Electron / Tauri）

单向依赖：`app → features → ui → theme`。

```text
<项目根>/
├── DESIGN.md                              # 设计真源（YAML 参数 + 视觉扩展配方 + 规则）
├── AGENTS.md                              # 指向本项目 UI 专属技能（征得同意后生成）
├── .agents/skills/<项目>-ui/
│   ├── SKILL.md                           # 场景路由表 + 组合约定 + 公开导出清单
│   ├── assets/                            # 关键页面组合示例源码
│   └── references/                        # 确认过的深浅色验收截图 PNG
├── src/
│   ├── theme/
│   │   ├── theme.css                      # 底座变量（tokens.mjs 生成，可无损重跑）
│   │   ├── overrides.css                  # 可选：试用页确认的深浅色视觉扩展变量
│   │   ├── tokens.json                    # 完整参数 JSON
│   │   ├── tokens.ts                      # 类型化主题读取与覆写工具
│   │   └── index.css                      # 唯一样式入口（依次引入 theme.css → overrides.css）
│   ├── ui/
│   │   ├── index.ts                       # UI 层公开根入口
│   │   └── components/<能力模块>/<组件名>/ # <Name>.tsx + <Name>.css + README.md
│   ├── features/<领域>/                   # 业务视图、领域状态与数据，只消费 theme + ui
│   └── app/                               # 路由、主题切换状态与根入口（App.tsx / main.tsx）
└── tests/
    └── consumer.tsx                       # 消费方视角类型验收（只从公开根入口导入）
```

### 路径 B：单独做组件库 / Monorepo（与 Nibferry 同构）

适合沉淀给多个项目复用的 UI 包，支持 pnpm workspace 与独立发包：

```text
<库目录>/
├── DESIGN.md
├── AGENTS.md                              # 指向组件库专属技能与开发规范
├── .agents/skills/<库名>-ui               # 指向 packages/react/skills/<库名>-ui 的软链或目录
├── packages/react/                        # 单包仓库时可直接平铺在根级 src/
│   ├── package.json                       # 见下方三出口约定
│   ├── README.md
│   ├── llms.txt                           # 组件清单：公开导入语句与职责速查
│   ├── skills/<库名>-ui/                  # 随 npm 包一起分发给消费方 AI 使用
│   │   ├── SKILL.md
│   │   ├── assets/                        # 可编译的典型页面组合示例
│   │   └── references/                    # 对应组合示例的真实截图 PNG
│   ├── src/
│   │   ├── index.ts                       # 唯一公开根入口
│   │   ├── theme/                         # theme.css、overrides.css、tokens.json、tokens.ts
│   │   └── components/<能力模块>/<组件名>/ # <Name>.tsx + <Name>.css + README.md
│   └── tests/
│       └── consumer.tsx                   # 消费方类型验收（只从包根入口导入，拦截漏导出）
└── preview/                               # 本地组件画廊与确认页（Gallery.tsx + index.html）
```

独立组件库 `package.json` 关键约定：

- **三出口**：`"."`（组件与主题 API）、`"./styles.css"`（统一样式入口）、`"./theme"`（主题工具与类型）；
- **CSS 副作用保护**：显式声明 `"sideEffects": ["**/*.css"]`，避免打包器误删组件样式；
- **随包分发技能**：`"files": ["dist", "skills/<库名>-ui"]`，消费方装包后即可直接加载配套 UI 技能。

安装依赖和构建打包前先征得用户同意，不替用户发布或推送。
