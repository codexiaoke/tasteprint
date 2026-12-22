# 自写 React 组件与独立组件库工程模板

参照 Nibferry 的工程组织方式提炼，**不复制其源码，也不要求交付物引入 Nibferry**。按这套规范，既可以把组件直接放进用户现有项目，也可以建一个可独立发布、多项目共用的组件库工程。

> 铁律：**只生成确认过的试用页实际用到的组件**，绝不预先硬塞几十个用不上的部件；正式交付绝不带入 `preview-bar.js` 和临时全局标签样式。

---

## 一、按能力分组（两种交付共用）

| 目录分组 | 放什么组件 |
|---|---|
| `theme/` | 主题变量文件（由 `scripts/tokens.mjs --format css --prefix <项目简称>` 生成，集中管理颜色/尺寸/动效） |
| `components/layout/` | 工作区容器、侧栏、分栏手柄、Stack、Inline、ScrollArea |
| `components/input/` | Button、Input、Textarea、Field、Switch、Checkbox |
| `components/navigation/` | 导航项、标签页、面包屑 |
| `components/menu/` | DropdownMenu、ContextMenu、MenuItem、MenuSeparator |
| `components/feedback/` | EmptyState、Alert、Toast、Spinner、Skeleton |
| `components/display/` | Tag、Table、Badge 等纯展示部件 |
| `components/<产品特有>/` | 如 `conversation/`（消息、输入框、审批操作）——只保留纯 UI 结构，业务数据和请求留在调用方 |

### 单个组件自包含规范

每个组件独占一个目录，例如 `components/input/Button/`：
- `Button.tsx`：组件实现，只接收清晰属性和回调，不写死业务文案；
- `Button.css`：只用 `.{prefix}-*` 类名和 `var(--{prefix}-*)` 语义变量，绝不污染全局；
- `README.md`：最小导入用例、属性表、消费的语义变量及键盘焦点行为。

### 交互底层选择（动手前问用户）

遇到菜单、下拉、弹窗、Tooltip 这类需要复杂键盘导航、焦点陷阱和碰撞定位的部件时，先由用户决定：
- **纯手写（零额外依赖）**：保留原生语义（如 `<dialog>`、`popover`）与基本键盘支持，无第三方包；
- **引入开源无样式底层**（如 Radix Primitives / Floating UI）：交互更稳，提前列出要安装的包名，经用户同意再安装。

---

## 二、路径 A：放进现有项目

1. **目录与前缀**：项目已有 `src/components/ui/` 就顺着放，否则默认建议 `src/ui/`；样式变量前缀改用项目简称（如 `--mychat-*`），先让用户确认一句。
2. **目录树**：
   ```text
   src/ui/
   ├── index.ts                 # 统一导出已交付组件
   ├── theme/
   │   ├── theme.css            # scripts/tokens.mjs --format css --prefix <简称> 生成
   │   └── tokens.json          # 完整设计参数快照
   └── components/
       └── <分组>/<组件名>/
   ```
3. **改造旧页面的安全四步法**（不破坏已有功能、不动未提交修改）：
   - **① 查硬编码**：找出目标旧页面里写死的颜色和像素值；
   - **② 映射角色**：把旧值逐一对应到新的 `--<简称>-*` 语义变量或新建组件；
   - **③ 分批替换**：一次只改一个页面或一个区域，保持项目随时可编译运行；
   - **④ 跑检查**：每替换完一块，跑 `audit-page.js` 并与试用页对照。
4. **附带专属技能**：按[项目专属 UI 指导技能模板](../docs/project-ui-skill.md)生成 `.agents/skills/<项目>-ui/SKILL.md`（或用户指定的宿主目录）。

---

## 三、路径 B：单独做组件库

在用户确认的独立目录新建工程，完全隔离现有业务代码：

```text
<库名>/
├── package.json                 # name、exports（.、./styles.css、./theme）、files（含 skills/）
├── DESIGN.md                    # 兼容 Google DESIGN.md 的双层设计说明
├── llms.txt                     # 给 AI 快速索引的组件清单一览（含精确导入与用途）
├── skills/<库名>-ui/SKILL.md    # 随包附带的 AI 使用指导技能
├── src/
│   ├── index.ts
│   ├── theme/                   # theme.css + tokens.json + theme.ts
│   └── components/<分组>/<组件名>/
├── preview/                     # 可直接运行的组件与确认页预览
└── tests/                       # 主题变量与核心交互基础测试
```

- 组件库打包和安装命令必须先征得用户同意再执行，不替用户发布或推送。
