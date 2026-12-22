# UI 设计（无参考也能直接从需求出发）

当用户**没有给参考图或网址**，直接说“帮我设计一个桌面软件 / 设置页 / 工作台界面”时，按本流程执行。有参考图或点名参考某产品时，改走[学参考](learn-reference.md)。

## 1. 先摸底、写简报（绝不瞎猜）

1. 如果当前目录已有项目，先跑只读摸底，看清框架、已有组件库、样式方案和未提交改动：
   ```sh
   node "$SKILL_DIR/scripts/inspect-project.mjs" --project <项目目录>
   ```
2. 用户还没给简报时，按[产品简报模板](../templates/docs/brief.md)**简洁**写 `.tasteprint/brief.md`：谁用、高频任务、平台形态（桌面 / 网页 / 原生），首轮几句话即可。缺关键信息最多问 1～2 句。

## 2. 查已有积累：技巧库 + 个人偏好 + 基准底子

1. 按页面类型或核心任务查本机技巧库，复用过去沉淀的结构招数：
   ```sh
   node "$SKILL_DIR/scripts/techniques.mjs" search --query "<页面类型或核心问题>"
   ```
2. 按 6 级优先级合并用户已有的个人审美与基准默认值：
   ```sh
   node "$SKILL_DIR/scripts/taste.mjs" resolve --project "<项目名>" \
     --output .tasteprint/work/resolved.json --knobs .tasteprint/knobs.json
   ```
   - 用户本次明确提的要求写进 `.tasteprint/work/explicit.json`，加 `--explicit` 传入；本次设计方向对旋钮的取值写进 `.tasteprint/work/direction.json`，加 `--direction` 传入；
   - 若本次与用户的长期全局偏好冲突，提醒一句但不改全局偏好；
   - 仍在 `askUser` 里的旋钮（候选偏好或基准默认值）先按产品类型给推荐，留到试用页小调参条里让用户现场选，不在动笔前追问一堆参数。

## 3. 先定信息层级与结构，再谈配色皮肤

对照[基准组合规则](../baseline/principles.md)，把设计决策写进 `.tasteprint/direction.md`（见[设计方向模板](../templates/docs/direction.md)）：

- **首屏直入高频任务**：用户打开就能干活，不塞营销感指标卡片和无用装饰；
- **清晰的任务层级**：同一任务区最多一个实色主按钮，次要操作用描边/文字或放行尾；
- **克制分层**：用留白、1px 分隔线或微弱底色区分层次，不卡片套卡片、静态内容不加阴影；
- **列 3～5 条普通话关键假设**：解释为什么这么排、为什么删掉多余导航或面板；
- **反默认 AI 样板自查**：反问“把文案换成别的软件，这页是不是完全一样？”如果是，重新按真实高频任务调整布局和信息权重。

## 4. 衔接试用页

直接进[试用页面](preview-page.md)，它会读现成的 `.tasteprint/knobs.json`，不再重复 `resolve`。出页后停下等用户回复，之后再走[确认](confirm-taste.md)与[交付](deliver.md)。
