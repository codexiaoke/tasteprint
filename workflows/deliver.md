# 选交付方式与交付验收

方向确认后进入本流程。目标是把确认好的样式与页面安全落到用户选择的地方，确保**交付物与试用页一致，且不影响用户正常使用**。

> 安全底线：不动未提交的 Git 改动；需要安装新包或改构建配置前先问用户；正式交付绝不带入 `.tasteprint/preview/preview-bar.js` 和临时全局样式。

## 1. 自动摸底，再问用户（最多问两句）

先只读扫描当前目录，绝不瞎猜用户的技术栈：

```sh
node "$SKILL_DIR/scripts/inspect-project.mjs" --project <项目目录>
```

根据扫描结果：
- **先看自定义模板**：若 `templates` 字段中存在 `tier: "project"`（`.tasteprint/templates/`）或 `tier: "home"`（`~/.tasteprint/templates/`），优先按用户自定义模板执行；
- **已有未提交改动**：明确告知用户“检测到未提交修改，接下来只会新增或改你同意的文件，不会覆盖现有改动”；
- **已有项目**：`recommendation.suggestedPrompt` 仅供内部参考，必须改写成普通人听得懂的话再让用户确认，不出现“变量前缀 / 薄封装 / 无样式底层 / W3C DTCG”这类词。例如：“我打算把新组件单独放在 `src/ui` 里，不动你现有页面，可以吗？”
- **空目录 / 新项目**：最多问两句——① 放在哪（放进现有项目 / 单独做组件库 / 只要设计指导）？② 怎么搭（自己写 / 基于某个现成组件库）？
- 用户选“自己写”时，顺带确认一句：“菜单和弹窗我自己写，还是装一个现成的小工具包（键盘操作更稳）？”

## 2. 交付前评审与交接清单

动手写正式代码前：

1. 之前没跑过深度全检与独立评审的，按[通用检查与评审](check-and-review.md)对试用页补跑一次，修完并让用户知道有哪些可见变化；
2. 按[交接清单模板](../templates/docs/handoff.md)写 `.tasteprint/handoff.md`：
   - `保留项`（布局结构、密度、圆角、配色角色、交互状态、压力态）；
   - `不照搬项`（小调参条、假数据、临时全局标签样式、`--tp-*` 前缀）；
   - 本次只生成确认过的试用页实际用到的组件。

## 3. 按用户选择执行交付

产物位置（`<UI目录>` 默认 `src/ui`，项目已有 `src/components/ui` 则沿用）：

| 交付方式 | 主题文件 | 设计说明与参数 |
|---|---|---|
| 放进现有项目 | `<UI目录>/theme/theme.css` | `<项目根>/DESIGN.md`、`<UI目录>/theme/tokens.json` |
| 独立组件库 | `<库目录>/src/theme/theme.css` | `<库目录>/DESIGN.md`、`<库目录>/src/theme/tokens.json` |
| 现成组件库 | `<UI目录>/theme/` 下按库的主题机制生成 | `<项目根>/DESIGN.md` |
| 只要设计指导 | `<项目根>/.tasteprint/theme.css` | `<项目根>/DESIGN.md`、`<项目根>/.tasteprint/tokens.dtcg.json` |

写文件前先检查每个目标是否已存在，存在就先问用户。首次写入带 `--no-overwrite`；用户同意覆盖后才去掉。`--output` 必须写明确切目录，不裸写文件名。

```sh
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format css --prefix <项目简称> --no-overwrite --output <主题文件路径>
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format design-md --prefix <项目简称> --name "<项目名>" --no-overwrite --output <目标目录>/DESIGN.md
# 参数文件：--format json（tokens.json）或 --format dtcg（tokens.dtcg.json）
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format <json|dtcg> --no-overwrite --output <参数文件路径>
# 仅当用户选用 Ant Design
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format antd --no-overwrite --output <UI目录>/theme/antd-theme.json
```

然后按选择读取工程模板（优先用户自定义模板）：

| 选择 | 读取模板 | 交付重点 |
|---|---|---|
| **放进现有项目（自己写）** | [自写 React 模板](../templates/kits/react-custom.md)（非 React 按同等分组和隔离原则改写） | 带专属前缀变量、组件独立目录、旧页改写走四步安全替换 |
| **单独做组件库（自己写）** | [自写 React 模板](../templates/kits/react-custom.md)（路径 B） | 新建独立目录，含组件、主题、预览页、基础测试、`DESIGN.md`、`llms.txt`、打包配置 |
| **基于现成组件库** | [现成组件库接入模板](../templates/kits/library-adapter.md) | 映射官方主题入口、只薄封装差异大部件、写明库限制 |
| **只要设计指导** | [纯设计指导模板](../templates/kits/design-guide.md) | 不改业务代码，保留 `.tasteprint/preview/` 供参考 |

## 4. 生成项目专属 UI 指导技能

四种交付方式均在征得用户确认后，按[项目专属 UI 指导技能模板](../templates/docs/project-ui-skill.md)生成一份独立的 `SKILL.md`：
- 放进现有项目 / 纯设计指导：放进用户确认的 `.agents/skills/<项目>-ui/SKILL.md`（或 `.claude/skills/`）；
- 单独做组件库：放进组件库包内 `skills/<库名>-ui/SKILL.md`。

技能里写清本项目精确导入路径、最小调用代码片段、变量前缀和禁止项，卸载 Tasteprint 后照常可用。

## 5. 交付后检查与并排对照验收

1. **网页与套壳桌面软件（Electron / Tauri）**：
   - 运行[通用检查与评审](check-and-review.md)（程序检查 + 仅扫本次新增/改动文件的源码硬编码检查）；
   - 把**交付后的真实页面**与**用户在确认阶段认可的试用页面**在相同窗口宽度与深浅色下并排对照，若有受框架或现成组件库限制产生的差异，逐条向用户说明。
2. **原生桌面/移动技术（如 Swift）**：
   - 明确告知无法跑浏览器自动检查，交付 `DESIGN.md`、`tokens.dtcg.json`、专属 `SKILL.md` 和人工核对清单。
3. **临时目录收尾**：问用户是否要删掉临时试用页 `.tasteprint/preview/`（纯设计指导默认保留作参照），未经确认不擅自删除。
