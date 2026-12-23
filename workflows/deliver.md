# 交付与验收

- **前置条件**：用户已明确认可方向，`.tasteprint/knobs.json` 与试用页一致。
- **产出**：用户选定形式的交付物、`.tasteprint/handoff.md`、可选的项目专属技能。
- **停止条件**：第 1 节问完后停下等回答；第 5 节验收并汇报后结束。

## 1. 摸底，再问用户

```sh
node "$SKILL_DIR/scripts/inspect-project.mjs" --project <项目目录>
```

按结果处理：

- `architectureMode`：
  - `adopt-existing`（已有项目）：优先顺应 `existingConventions` 与 `recommendedUiDir`、`recommendedThemeDir`、`recommendedSkillDir`、`styling`（如 Tailwind、CSS Modules），绝不另起与原项目冲突的目录；
  - `greenfield-nibferry`（空目录或新项目）：采用参照 Nibferry 提炼的默认分层架构（单仓应用或独立组件库）。
- `templates`：同名模板已按“项目 > 本机 > 内置”选好，后面读取模板时用这里给出的 `path`。
- `hasDirtyGit` 为 `true`：告诉用户“有还没提交的修改，我只新增文件或改你同意的文件，不会覆盖它们”。
- `packageJsonWarning` 非空：先告诉用户，不要据此猜技术栈。

合并成**一条消息**问完，已有答案的不问：

| 情况 | 问什么 |
|---|---|
| 已有项目 | 说出推荐做法，请用户确认或改选。例：“我打算把新组件单独放在 `src/ui` 里，不动现有页面，可以吗？” |
| 空目录或新项目 | 放在哪（放进项目 / 单独做组件库 / 只要设计指导）；怎么搭（自己写 / 基于某个现成组件库） |
| 自己写且含菜单、弹窗 | “菜单和弹窗我自己写，还是装一个现成的小工具包？后者键盘操作更稳。” |
| 所有情况 | 要不要附一份给以后 AI 看的项目界面说明，放在哪 |

不对用户说“变量前缀”“薄封装”“无样式底层”“W3C DTCG”。**停下等回答。**

## 2. 交付前准备

1. 按[检查与评审](check-and-review.md)对试用页做全检、亲自操作与看图、独立评审。确认方向后已做过且页面没再改的，跳过。改动影响外观时，告诉用户改了什么。
2. 按[交接清单模板](../templates/docs/handoff.md)写 `.tasteprint/handoff.md`。只交付试用页实际用到的组件。

## 3. 生成交付物

`<UI目录>` 取摸底结果的 `recommendedUiDir`，`<主题目录>` 取 `recommendedThemeDir`，`<技能目录>` 取 `recommendedSkillDir`，`<前缀>` 取 `recommendedPrefix`，用户另有要求时以用户为准。

| 交付方式 | 工程模板 | 主题文件 | 参数文件 | 设计说明 |
|---|---|---|---|---|
| 放进已有项目，自己写 | [自写组件](../templates/kits/react-custom.md)模式一 | `<主题目录>/theme.css`（+ 按需 `overrides.css`） | `<主题目录>/tokens.json` | `<项目根>/DESIGN.md` |
| 从零新建应用，自己写 | [自写组件](../templates/kits/react-custom.md)模式二路径 A | `src/theme/theme.css`（+ 按需 `overrides.css`） | `src/theme/tokens.json` | `<项目根>/DESIGN.md` |
| 单独组件库，自己写 | [自写组件](../templates/kits/react-custom.md)模式二路径 B | `<库目录>/packages/react/src/theme/theme.css`（单包可用 `src/theme/`） | 同目录 `tokens.json` | `<库目录>/DESIGN.md` |
| 基于现成组件库 | [组件库接入](../templates/kits/library-adapter.md) | `<主题目录>/`，按库的主题机制 | 按需 | `<项目根>/DESIGN.md` |
| 只要设计指导 | [纯设计指导](../templates/kits/design-guide.md) | `<项目根>/.tasteprint/theme.css`（+ 按需 `overrides.css`） | `<项目根>/.tasteprint/tokens.dtcg.json` | `<项目根>/DESIGN.md` |

先 `mkdir -p` 目标目录。命令都带 `--no-overwrite`；提示文件已存在时先问用户，同意覆盖后才去掉。

查看 `.tasteprint/direction.md` 的「基准风格」。若为 `editorial`、`consumer-calm` 或 `console-dense`，以下三条命令都必须传与已确认试用页相同的 `--baseline <基准名>`。默认 `productivity` 可省略。

```sh
# 主题底座文件（由旋钮生成，重跑可更新）
node "$SKILL_DIR/scripts/tokens.mjs" [--baseline <基准名>] --input .tasteprint/knobs.json --format css --prefix <前缀> --no-overwrite --output <主题文件路径>
# 设计说明
node "$SKILL_DIR/scripts/tokens.mjs" [--baseline <基准名>] --input .tasteprint/knobs.json --format design-md --prefix <前缀> --name "<项目名>" --no-overwrite --output <设计说明路径>
# 参数文件：tokens.json 用 json，tokens.dtcg.json 用 dtcg
node "$SKILL_DIR/scripts/tokens.mjs" [--baseline <基准名>] --input .tasteprint/knobs.json --format <json|dtcg> --no-overwrite --output <参数文件路径>
```

**承接试用页视觉扩展（不丢质感，且保持单一真源）**：
- 若试用页在 `theme.css` 之上定义了项目专属的深浅色变量（如多级底壳/画布表面、发丝半透明边、黑白主按钮配信号点缀色、自定义阴影或专用字号），把它们统一换成 `--<前缀>-*` 前缀写入同目录的 `overrides.css`（在样式入口紧随 `theme.css` 引入，确保今后重跑 `tokens.mjs` 不会覆盖扩展层）。
- **同步 `DESIGN.md` 单一真源**：如果 `overrides.css` 改写了画布、主文字、主操作或焦点环色值，必须在 `DESIGN.md` 中明确以「当前生效色表」为准（更新或注明被覆写的项目生效值），绝不能在 `DESIGN.md` 里同时出现两张自相矛盾的颜色表。
- **检查焦点色与死变量**：确保 `--<前缀>-focus-ring` 被真实消费且深浅模式均满足 `>= 3:1` 对比度；`overrides.css` 只保留实际用到的扩展变量，不堆砌无引用的死变量。

再按工程模板写组件，遵守[实现标准](preview-page.md#4-实现标准)与组件防坑底线。

## 4. 项目专属 UI 技能

用户在第 1 节同意后，按[项目专属技能模板](../templates/docs/project-ui-skill.md)在 `<技能目录>/<项目>-ui/`（单独组件库放在 `skills/<库名>-ui/`）生成完整技能包：
- `SKILL.md`：场景路由表、带完整 `--<前缀>-*` 前缀的主题与布局说明、全部公开组件 Props/变体表、最小新页面骨架、禁止事项与验收标准；
- `assets/`：1～3 份**真正自包含可编译**的页面/工作区组合示例（完整 import 所需样式与组件、含 Toast 清理计时、不依赖未引入的业务样式文件、不触发硬编码 `autoFocus`；仅纯设计指导时省略）；
- `references/`：把确认过的深浅色验收截图 PNG 复制进去，供后续 AI 直观对齐视觉基准；
- 经用户同意后，在根部 `AGENTS.md` 写入清晰的项目指引（含 `typecheck` / `build` 命令、目录职责边界、`theme.css` 不手改约定及专属技能路径；已有 `AGENTS.md` 时只追加不覆盖）。

## 5. 验收并汇报

1. **网页、Electron、Tauri**：对交付后的真实页面按[检查与评审](check-and-review.md)第 1～3 节检查，`--scan-file` 只传本次新增或改动的文件。
2. **对照**：把交付页面与用户认可的试用页，在相同窗口宽度和深浅色下并排截图比较。有差异就修；受框架或组件库限制修不了的，逐条告诉用户。
3. **原生技术（如 Swift、Flutter）或只要设计指导**：没有可自动检查的页面，附上[人工核对清单](../templates/kits/design-guide.md#原生平台人工核对清单)，并说明没有实际运行过。
4. **汇报**：说清新增了哪些文件、怎么用、和试用页有什么不同。
5. **清理**：问用户要不要删除 `.tasteprint/preview/`，未经同意不删；只要设计指导时默认保留。
