# 选交付方式与交付验收

方向确认后进入本流程。目标是把确认好的样式与页面安全落到用户选择的地方，确保**交付物与试用页一致，且不影响用户正常使用**。

> 安全底线：不动未提交的 Git 改动；需要安装新包或改构建配置前先问用户；正式交付绝不带入 `.tasteprint/preview/preview-bar.js` 和临时全局样式。

## 1. 自动摸底，再问用户（最多问两句）

先只读扫描当前目录，绝不瞎猜用户的技术栈：

```sh
node <Tasteprint 目录>/scripts/inspect-project.mjs --project <项目目录>
```

根据扫描结果：
- **先看自定义模板**：若 `templates` 字段中存在 `tier: "project"`（`.tasteprint/templates/`）或 `tier: "home"`（`~/.tasteprint/templates/`），优先按用户自定义模板执行；
- **已有未提交改动**：明确告知用户“检测到未提交修改，接下来只会新增或改你同意的文件，不会覆盖现有改动”；
- **已有项目**：直接抛出 `recommendation.suggestedPrompt` 让用户确认或修改，不连环追问；
- **空目录 / 新项目**：最多问两句——① 放在哪（放进现有项目 / 单独做组件库 / 只要设计指导）？② 怎么搭（自己写 / 基于某个现成组件库）？
- 只有用户选“自己写”时，顺带确认一句：菜单/弹窗的交互底层要纯手写还是引入开源无样式库（如 Radix）。

## 2. 写交付交接清单

动手写正式代码前，按[交接清单模板](../templates/docs/handoff.md)写 `.tasteprint/handoff.md`，列清：
- `保留项`（布局结构、密度、圆角、配色角色、交互状态、压力态）；
- `不照搬项`（小调参条、假数据、临时全局标签样式、`--tp-*` 前缀）；
- 本次只生成确认过的试用页实际用到的组件。

## 3. 按用户选择执行交付

先用最终确认的 `knobs.json` 导出目标格式的主题文件（前缀改用项目简称，不再用 `--tp-`）：

```sh
# 通用样式变量 / Tailwind / W3C DTCG / Google DESIGN.md
node <Tasteprint 目录>/scripts/tokens.mjs --input knobs.json --format css --prefix <项目简称> --output theme.css
node <Tasteprint 目录>/scripts/tokens.mjs --input knobs.json --format dtcg --output tokens.dtcg.json
node <Tasteprint 目录>/scripts/tokens.mjs --input knobs.json --format design-md --prefix <项目简称> --name "<项目名>" --output DESIGN.md
# 仅当用户明确选用 Ant Design 时可选：
node <Tasteprint 目录>/scripts/tokens.mjs --input knobs.json --format antd --output antd-theme.json
```

然后按选择读取对应工程模板（优先用户自定义模板，否则读内置模板）：

| 选择 | 读取模板 | 交付重点 |
|---|---|---|
| **放进现有项目（自己写）** | [自写 React 模板](../templates/kits/react-custom.md)（非 React 技术按同等分组和样式隔离原则改写） | 默认放 `src/ui/`（或已有 `src/components/ui/`），带专属前缀变量、组件独立目录、旧页改写走四步安全替换 |
| **单独做组件库（自己写）** | [自写 React 模板](../templates/kits/react-custom.md)（路径 B） | 新建独立目录，含组件、主题、预览页、基础测试、`DESIGN.md`、`llms.txt` 组件清单、打包配置 |
| **基于现成组件库** | [通用现成组件库接入模板](../templates/kits/library-adapter.md) | 适用于任意组件库（Ant Design / Element Plus / Arco / MUI / Naive UI / TDesign / shadcn 等）：映射官方主题入口、只薄封装差异大部件、写明库限制差异 |
| **只要设计指导** | [纯设计指导模板](../templates/kits/design-guide.md) | 零改代码：交付 `DESIGN.md` + 样式/DTCG 参数文件 + 组合规则 + 保留 `.tasteprint/preview/` 供参考 |

## 4. 生成项目专属 UI 指导技能

四种交付方式均在征得用户确认后，按[项目专属 UI 指导技能模板](../templates/docs/project-ui-skill.md)生成一份独立的 `SKILL.md`：
- 放进现有项目 / 纯设计指导：放进用户确认的 `.agents/skills/<项目>-ui/SKILL.md`（或 `.claude/skills/`）；
- 单独做组件库：放进组件库包内 `skills/<库名>-ui/SKILL.md`。

技能里写清本项目精确导入路径、最小调用代码片段、变量前缀和禁止项，卸载 Tasteprint 后照常可用。

## 5. 交付后检查与并排对照验收

1. **网页与套壳桌面软件（Electron / Tauri）**：
   - 运行[通用检查与评审](check-and-review.md)（程序检查 + 仅扫本次新增/改动文件的源码硬编码检查）；
   - 把**交付后的真实页面**与**第 4 步确认过的试用页面**在相同窗口宽度与深浅色下并排对照，若有受框架或现成组件库限制产生的差异，逐条向用户说明。
2. **原生桌面/移动技术（如 Swift）**：
   - 明确告知无法跑浏览器自动检查，交付 `DESIGN.md`、`tokens.dtcg.json`、专属 `SKILL.md` 和人工核对清单。
3. **临时目录收尾**：问用户是否要删掉临时试用页 `.tasteprint/preview/`（纯设计指导默认保留作参照），未经确认不擅自删除。
