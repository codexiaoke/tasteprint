# 自写组件与组件库模板

以 React 为例；其他框架沿用同样的分组、单组件目录和样式隔离，换成该框架的写法。只生成试用页实际用到的组件。

## 1. 分组（两条路径共用）

| 目录 | 放什么 |
|---|---|
| `theme/` | 脚本生成的 `theme.css` / `tokens.json`（底座，重跑可更新），以及按需承接试用页视觉扩展变量的 `overrides.css`（带 `--<前缀>-*` 前缀） |
| `components/layout/` | 工作区容器、侧栏、分栏手柄、滚动区 |
| `components/input/` | 按钮、输入框、字段、下拉、日期、开关、复选框 |
| `components/navigation/` | 导航项、标签页、面包屑 |
| `components/menu/` | 下拉菜单、右键菜单 |
| `components/feedback/` | 弹窗、空状态、提示、加载占位 |
| `components/display/` | 标签、表格等展示部件 |
| `components/<产品特有>/` | 如 `conversation/` 的消息、发送栏；业务数据和请求留给调用方 |

## 2. 单个组件

一个组件一个目录，如 `components/input/Button/`：

- `Button.tsx`：只接收属性和回调，不写死业务文案；
- `Button.css`：只用 `.<前缀>-*` 类名和 `var(--<前缀>-*)` 变量（含底座与 `overrides.css` 扩展变量），不写裸标签选择器，不散落硬编码色值；
- `README.md`：最小用例、属性表、键盘行为。

动效、悬停、对齐和控件遵守[实现标准](../../workflows/preview-page.md#4-实现标准)。

菜单、下拉、弹窗、提示浮层的交互底层，按用户在交付第 1 步的选择：

- **自己写**：用 `<dialog>`、`popover` 等原生能力，补齐键盘与焦点处理，不加依赖；
- **装工具包**（如 Radix Primitives、Floating UI）：先列出包名，用户同意后再安装。

## 路径 A：放进现有项目

```text
<UI目录>/
├── index.ts              # 统一导出
├── theme/
│   ├── theme.css
│   ├── overrides.css     # 可选：承接试用页确认的深浅色视觉扩展变量
│   └── tokens.json
└── components/<分组>/<组件名>/
```

用户同意改造旧页面时，按顺序做：

1. **查**：找出目标页面里写死的颜色和像素；
2. **映射**：逐个对应到 `--<前缀>-*` 变量或新组件；
3. **分批换**：一次只改一个页面或区域，保持项目随时能运行；
4. **检查**：每换完一块，按[检查与评审](../../workflows/check-and-review.md)检查，并与试用页对照。

## 路径 B：单独做组件库

在用户确认的独立目录新建工程：

```text
<库目录>/
├── package.json                   # name、exports（.、./styles.css、./theme）、files（含 skills/）
├── DESIGN.md
├── llms.txt                       # 组件清单：导入语句与用途
├── skills/<库名>-ui/SKILL.md      # 用户同意时生成
├── src/
│   ├── index.ts
│   ├── theme/                     # theme.css、overrides.css（可选）、tokens.json、theme.ts
│   └── components/<分组>/<组件名>/
├── preview/                       # 可运行的组件预览与确认页
└── tests/                         # 主题变量与核心交互的基础测试
```

安装依赖和打包前先征得用户同意，不替用户发布或推送。
