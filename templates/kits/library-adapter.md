# 通用现成组件库接入模板

适用于**任意现成组件库**——例如 Ant Design、Element Plus、Arco Design、MUI、Naive UI、TDesign、Chakra UI、shadcn/ui 等。Tasteprint 不绑定也不强制推荐某一个组件库，只把已确认的风格安全落进用户选定的组件库里。

> 原则：**优先用该组件库官方主题机制，不靠暴力 `!important` 覆盖内部类名；只对与试用页视觉差别明显的关键部件做薄封装。**

---

## 通用接入四步法

### 第 1 步：识别目标库的官方主题入口

先查用户项目里该组件库的版本和官方主题机制，常见分三类：

| 官方主题机制 | 典型组件库示例 | Tasteprint 对接方式 |
|---|---|---|
| **Provider / JS 主题对象** | Ant Design (`ConfigProvider`)、MUI (`createTheme`)、Naive UI (`themeOverrides`) | 用 `scripts/tokens.mjs --format json`（若已有对应可选导出器如 `--format antd` 可直接导出）生成浅/深两套主题配置对象，统一放在 `src/ui/theme/` |
| **CSS 变量覆盖** | Element Plus (`--el-*`)、Arco Design (`--color-*`)、TDesign (`--td-*`) | 先输出带项目前缀的 `theme.css`，再写一份极薄的映射表，把该库的官方变量指向 `--<项目前缀>-*` |
| **源码内嵌 + Tailwind** | shadcn/ui | 用 `scripts/tokens.mjs --format tailwind --prefix <项目前缀>` 接入主题变量，把确认页用到的部件放进 `src/components/ui/` |

### 第 2 步：映射核心参数（不漏深浅色与紧凑档）

至少对齐这 6 组核心参数：
1. **背景与表面**：主背景（`canvas`）、次级表面（`surface-subtle`）、组件填充（`fill`）、分隔线与边框（`separator` / `border`）；
2. **文字与对比度**：主文字（`text`）、次要文字（`text-muted`）、强调色实色及实色上的前景（`accent-solid` / `on-accent`）；
3. **状态色**：成功、警告、危险的实色与浅底；
4. **密度与尺寸**：小/中/大控件高度（28/32/36 或紧凑 24/28/32）、若库支持紧凑算法（如 Ant Design `compactAlgorithm`）直接启用；
5. **圆角与边框**：小组件 / 控件 / 面板 / 弹窗四档圆角与 1px 边框；
6. **排版与动效**：系统字体栈（含 `PingFang SC`、`Microsoft YaHei`）、正文字号与行高、动效开关（动效旋钮为 `none` 时关闭库内置过渡动画）。

### 第 3 步：只对差异大的关键部件做薄封装

- 按钮、输入框、开关、提示这类配完主题就够像的，**直接用原库组件**，不套多余的空壳；
- 只有当某部件默认外观/交互与确认过的试用页差距明显（例如带工作区布局的侧栏、固定位置不跳动的搜索弹窗、消息输入栏），才在 `src/ui/components/` 写薄封装：透传原库原生属性与无障碍语义，只补齐缺失的布局、状态或样式约束。

### 第 4 步：写明受库限制的差异 + 生成项目专属技能

1. 在 `.tasteprint/handoff.md` 中如实列出哪些细节受限于该组件库本身（例如圆角上限、默认弹出动效、自带边框策略），绝不隐瞒；
2. 按[项目专属 UI 指导技能模板](../docs/project-ui-skill.md)生成本项目的 `SKILL.md`，写明：哪些直接从原组件库导入、哪些必须用项目薄封装、禁止私自覆盖主题色；
3. 交付后跑[通用检查与评审](../../workflows/check-and-review.md)，并与确认过的试用页并排对照。

---

## 扩展新的组件库导出器

若某个组件库需要高频复用，可在 `scripts/lib/exporters/` 下新增一个纯函数转换文件并在 `scripts/lib/exporters/index.js` 注册即可（参考 `scripts/lib/exporters/antd.js` 的写法），核心配色与流程代码零改动。
