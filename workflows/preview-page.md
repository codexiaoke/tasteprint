# 试用页面

做 1 屏能真实点击的页面，让用户直观确认方向。用户确认方向后，需要时再扩到第 2 屏。

- **前置条件**：已有 `.tasteprint/brief.md`（没有就按[产品简报模板](../templates/docs/brief.md)写几句）；有参考时已生成 `reference-knobs.json`。
- **产出**：`.tasteprint/knobs.json`、`.tasteprint/direction.md`，以及 `.tasteprint/preview/` 下的 `index.html`、`theme.css`、`preview-bar.js`。
- **停止条件**：完成第 5 节自验并回复用户后，**结束本轮**。不自行进入确认或交付。

## 1. 合并旋钮

首次生成 `.tasteprint/knobs.json`、更换基准或收到新参考、新要求时执行。其余情况跳到第 2 节。

查看 `.tasteprint/direction.md` 的「基准风格」。默认 `productivity` 可省略 `--baseline`。若为 `editorial`、`consumer-calm` 或 `console-dense`，本节和第 2 节的三条命令必须传同一个 `--baseline <基准名>`，让旋钮默认值、样式底座和调参条计算保持一致。

```sh
mkdir -p .tasteprint/work .tasteprint/preview
node "$SKILL_DIR/scripts/taste.mjs" resolve [--baseline <基准名>] --project "<项目名>" \
  --reference "$HOME/.tasteprint/references/<编号>/reference-knobs.json" \
  --output .tasteprint/work/resolved.json --knobs .tasteprint/knobs.json
```

优先级从高到低，各输入文件只写需要指定的旋钮：

| 来源 | 传入方式 |
|---|---|
| 1. 用户本次明确要求 | `--explicit .tasteprint/work/explicit.json` |
| 2. 本项目已定的值 | `--direction .tasteprint/work/direction.json`；以“仅本项目”记录的偏好由 `--project` 自动读取 |
| 3. 本次参考 | `--reference`，无参考时去掉 |
| 4～6. 全局偏好、候选偏好、基准默认 | 自动读取 |

旋钮取值：

| 旋钮 | 可选值 |
|---|---|
| `density` | `compact` / `standard` / `comfortable` |
| `radius` | 0.5～1.5 的数字 |
| `neutral` | `cool` / `neutral` / `warm` |
| `accent` | `#RRGGBB` |
| `contrast` | `soft` / `standard` / `strong` |
| `motion` | `none` / `restrained` / `rich` |

- 重跑会覆盖 `knobs.json`。先把其中用户已确认、这次不改的值写进 `direction.json`，否则会被新参考盖掉。
- 不要把 `knobs.json` 传给 `--reference`。
- `resolved.json` 的 `askUser` 列出仍靠候选偏好或默认值的旋钮。产品类型明显适合别的取值时，写进 `direction.json` 重跑一次；其余留给用户在调参条里选，不提前追问。
- `conflictsWithGlobal` 非空时，回复里用一句话说明这次没沿用平时的偏好。

## 2. 生成样式与调参条

```sh
node "$SKILL_DIR/scripts/tokens.mjs" [--baseline <基准名>] --input .tasteprint/knobs.json --format css --prefix tp --output .tasteprint/preview/theme.css
node "$SKILL_DIR/scripts/preview-bar.mjs" [--baseline <基准名>] --input .tasteprint/knobs.json --prefix tp --mode <light|dark> --output .tasteprint/preview/preview-bar.js
```

- 两条命令都沿用 `.tasteprint/direction.md` 的基准风格，只有默认的 `productivity` 可省略 `--baseline`。
- `--mode` 填这个产品的默认主题。
- 每个页面在 `<head>` 引入 `theme.css`，在 `</body>` 前引入 `<script src="preview-bar.js"></script>`。
- 调参条默认在右下角，可挪到左下角。页面右下角有主要操作时，留出底部余量。

## 3. 定布局与视觉发挥

按所选基准的 `principles.md` 和示范页把握整体气质，再用第 4.1 节的扩展变量细化表面层次、配色与字阶。

动手前按[设计方向模板](../templates/docs/direction.md)想清首屏内容、视觉扩展配方和 3～5 条关键假设，出页后补写 `.tasteprint/direction.md`。需要现成招数时检索技巧库：

```sh
node "$SKILL_DIR/scripts/techniques.mjs" search --query "<页面类型或核心问题>"
```

宽屏网页与桌面工作台一般省略 `--device`，方便跨端检索。也可按目标端传 `--device web` 或 `--device desktop`，两者都能查到标为 `all` 的通用技巧。

- **彻底摆脱示范页套路，围绕当前产品与参考独立设计视觉外壳**：不要照搬 `baseline/samples/base.css` 的平淡灰白侧栏表格式布局，也不要把默认 6 个旋钮当成审美天花板。根据产品定位与参考气质，大胆选用最贴合的界面结构——例如整屏桌面应用壳（深/浅底壳托起圆角悬浮主画布）、首屏产品专属可视化锚点（如 14 天时间轴、趋势轨、月历网格、分栏工作台）、紧凑有张力的数字大字阶、胶囊筛选条等。
- **自定义控件参考**：需要自绘锚定下拉、锚定日历、滑动分段、轻提示撤销、行内校验的键盘与 ARIA 参考写法时，可按需查阅 `"$SKILL_DIR/baseline/samples/controls.js"`，视觉外观完全按本产品主题定制，不要硬套示范页的灰框外观。
- 层次、对齐、可读性与克制原则按[组合规则](../baseline/principles.md)。不堆营销卡、不嵌套卡片、不放装饰性占位图，也别让页面只剩灰白文字。
- 无参考时，围绕[核心问题](ui-design.md#3-先定结构再谈配色)补齐便于扫读的细节，如工单的逾期提示、工具执行的改动量。颜色用深浅成对的语义变量，两种主题的对比度都要达标。
- 用真实业务文案，不用“示例标题”或 Lorem ipsum。
- 默认用纯 HTML/CSS/JS，双击即开，保持代码清晰可读，不要压缩成单行 CSS 凑合写。项目已装或用户指定了组件库时，不设计该库做不到的样式。
- **样板自查**：把文案换成另一个产品，页面仍然成立，就说明布局没有围绕本产品的高频任务，重排。有参考时，确认用户点名喜欢的特征与表面质感在首屏一眼看得到。

## 4. 实现标准

本节定义开放变量接入、动效、悬停、对齐与零原生控件标准，试用页与交付物都遵守；交付时把 `--tp-` 换成项目前缀。

### 4.1 开放式变量底座与浏览器表面

- **`theme.css` 是起步底座，不是铁笼**：你可以在页面 `<style>` 的 `:root`、`:root[data-theme="dark"]`、`:root[data-theme="light"]` 里**自由扩展项目语义变量或覆写 `--tp-*` 默认值**，按产品与参考调出真正到位的质感：
  - 例如多级表面（底壳 `--app-base`、主画布 `--app-bg`、顶部微光 `--app-top`、弹层 `--app-raised` / `--app-popup`）、发丝半透明边（`--app-fine` / `--app-border` / `--app-edge`）、黑白高对比主按钮（`--app-primary` / `--app-inverse`）叠加独立细节点缀色（如青/琥珀信号色）、展示级大字号、胶囊圆角等。
  - `preview-bar.js` 只在用户手动切换调参项时才写入对应维度覆盖，不会在首屏或切换深浅色时冲掉你定义的 `:root` / `[data-theme]` 变量。
- **集中定义、语义消费**：自定义颜色（含多行阴影、微光渐变、半透明边框）一律收进深浅成对的 CSS 变量定义中，组件样式通过 `var(...)` 消费，不在各处组件规则里散落裸写 `#hex` 或颜色关键词（如 `white`、`black`）。
- **布局尺寸自然书写**：网格轨道（`grid-template-columns`）、容器宽度（`max-width`）、响应式函数（`clamp()` / `minmax()`）和侧栏/顶栏/图表几何尺寸按画面比例自由书写（也可收进 `--sidebar-w` 等布局变量），不必用 `calc(4 * var(--tp-space-12))` 硬凑；常规组件内外边距与圆角仍优先保持阶梯一致。
- `html, body` 显式设置深浅一致的画布底色与主文字色，防止深色模式边缘或滚底露白。
- 统一浏览器默认表面：`::selection`、`input, textarea` 的 `caret-color`、柔和细滚动条（`scrollbar-width: thin`）与数值 `font-variant-numeric: tabular-nums`。

### 4.2 动效与按压手感

动效档不是 `none` 时，下列变化必须有过渡与缓动，不能瞬间切换：

| 对象 | 过渡属性 | 时长与缓动 |
|---|---|---|
| 按钮、列表行、Tab、输入框边框 | `color`、`background-color`、`border-color`、`transform` | `var(--tp-duration-state) var(--tp-ease-standard)` |
| 开关滑块、滑动分段指示块 | `transform`、`background-color` | `var(--tp-duration-state) var(--tp-ease-standard)` |
| 弹窗、下拉菜单、轻提示条 | `opacity` 与轻微位移（`transform`，约 `var(--tp-space-1)`） | 进入 `var(--tp-duration-overlay) var(--tp-ease-enter)`，关闭用 `var(--tp-ease-exit)` |
| 弹窗遮罩 `dialog::backdrop` | `opacity` | 与弹窗同步，带 `allow-discrete` 与 `@starting-style` |

- **按压反馈**：主要、次要和图标按钮必须有 `:active` 态，包含底色变化与轻微缩放 `transform: scale(var(--tp-press-scale))`。
- **开关与浮层闭环**：浮层的打开和关闭都要过渡。`display: none` 与 `hidden` 会让过渡失效：原生 `<dialog>`、`popover` 和 `dialog::backdrop` 用 `@starting-style` 加 `transition-behavior: allow-discrete`；自写浮层用 `opacity` 加 `visibility` 切换，关闭后不可聚焦。
- **禁止整块重建杀掉过渡**：切换筛选、拨动开关、增删单条记录时，不要每次用 `innerHTML` / `replaceChildren` 把整个列表清空重画。局部更新对应节点，新增/删除用 `animateInsert` / `animateRemove`，整体视图切换可用 `document.startViewTransition`（需做特性与减少动效判断）。
- **减少动态效果**：`prefers-reduced-motion: reduce` 时全部归零。`theme.css` 已把两个时长置 0、按压缩放置 1，所以只能用变量；另写的 `animation` 要在该媒体查询里关闭。

### 4.3 悬停、焦点与选中

- 通用悬停底色只给有底色或描边的按钮：写在 `.btn` 这类类名上，不写 `button:hover`。
- 下划线 Tab 悬停只变文字色或下划线色，不出现底色块。
- 纯图标按钮和透明操作项默认 `--tp-text-muted`，悬停只平滑提亮为 `--tp-text`（不要冒出紧贴图形的灰方块）。
- 校验出错的输入框（`[aria-invalid="true"]`）获得焦点时，焦点环同步改为 `--tp-danger-solid`，禁止出现红框套蓝/绿焦点环的双色套框。
- **焦点色达标且唯一**：所有键盘焦点环统一消费深浅两套均满足 **>= 3:1** 对比度的 `--tp-focus-ring`（交付后换项目前缀），禁止在深色模式下直接拿低对比 `--*-accent-solid` 顶替焦点环。
- **组合输入框单层焦点环**：带前缀图标、后缀快捷键或内部「清空/附加」按钮的搜索框/复合输入盒，把焦点环统一画在外层 `:focus-within` 上（单层边框变色或贴边外晕，不叠 `border-color` + 留缝 `outline` 的双圈），内层裸 `<input>` 设 `outline: none`，内部子按钮（如「清空」）聚焦时用柔和内缩底色高亮，禁止外框亮着的同时子按钮再画第二圈 2px 焦点环。
- 选中态与悬停态能一眼区分，选中项悬停时不丢失选中样式。

### 4.4 对齐

- Tab 栏首项的文字、表头首列、行首内容落在同一条左边线上。Tab 或行带内边距时，用外层负边距或统一内边距抵消，保证**文字**对齐，而不只是外框对齐。
- 表头与该列内容用同一种对齐：文本左对齐；数值右对齐并设 `font-variant-numeric: tabular-nums`；操作列的表头与图标对齐同一边。
- 同一行的文字、标签、图标垂直居中；各行的操作图标落在同一列。
- 宽栏设置表单左右分列时，输入框、下拉框与开关的左边缘优先对齐。紧凑行内可让开关与标签就近成组，避免把开关推到最右端，造成大片空白。

### 4.5 控件

**禁止直接使用**（包括尚未打开的 `<dialog>` 和折叠面板里的）：

- 原生 `<select>` 与 `<datalist>`；
- `<input type="date|time|datetime-local|month|week|color|file|number">`（数字输入改用 `type="text" inputmode="decimal"` 或 `numeric`，需要步进时用自绘加减按钮）；
- 未设 `appearance: none` 并重画外观的 `checkbox`、`radio`、`range`、`progress`、`meter`；
- 未设 `novalidate` 的受约束表单，以及调用 `.reportValidity()` 弹出浏览器原生校验气泡。

**同样禁止退化**：不能为了避开上述控件，让用户在普通文本框里手敲 `YYYY-MM-DD` 或选项名。必须做成能点选的控件：

- **编辑与详情入口**：根据产品节奏和参考气质选择右侧滑出检视抽屉（`dialog.drawer`）、紧凑居中表单弹窗或行内展开编辑；无论哪种形态，输入框采用清晰画布底色（不要用看起来像禁用的灰底），且内部下拉/日期控件都必须用锚定 `popover` 浮层，绝不叠第二个模态 `<dialog>`。
- **下拉**：触发按钮加紧贴正下方左对齐的锚定自绘浮层（`popover`，`top: anchor(bottom); left: anchor(left)`）；方向键移动、Enter 选中、Esc 关闭。
- **日期、时间**：触发按钮加紧贴正下方左对齐的锚定自绘日历浮层（`popover`，`top: anchor(bottom); left: anchor(left)`）；距视口底边余量不足时提前翻到触发器上方，绝不贴死窗口底边、盖住底部操作栏，或脱离触发器飘到弹窗外侧半空，也禁止用第二个居中模态 `<dialog>` 叠层。日历采用紧凑近方格比例（不强拉满行宽成扁砖块），支持跨月切换与「今天」跳转，已选态与今天态重叠时只保留单层清晰高亮（不叠加白底+亮色描边冲突），方向键可移动；除非业务明确限制，不随意禁用历史日期。可以额外支持键入，但不能只有键入。
- **文件**：自绘按钮触发隐藏的原生输入，并显示已选文件名。
- **表单校验与悬停提示**：所有含校验约束的 `<form>` 必须设 `novalidate`，改用字段下方的项目样式行内报错（可复用 `bindFormValidation`），禁止弹出随系统变化的浏览器原生气泡；交互按钮不靠原生 `title` 属性做悬停提示（仅截断省略文字的全文提示除外）。
- 所有浮层：点外部或按 Esc 只关当前浮层（不连带关掉外层抽屉/弹窗），关闭后焦点回到触发按钮，靠近窗口边缘时不被裁切。

仅用于提交的隐藏原生控件，同时设 `tabindex="-1"`、`aria-hidden="true"` 并在视觉上隐藏。

### 4.6 交互

- 看起来能点的都能点：侧栏、Tab、分段筛选能切换，菜单与弹窗/抽屉能开合，画在屏上的 7 天时间条、汇总标签、排序箭头等数据组件都必须真实可点并联动列表；只用来填空白、点不动的静态圆环图或装饰图标直接删掉。
- **操作反馈与撤销**：新建、保存、审批、删除等变更必须给出非阻塞轻提示条（`role="status"`，可复用 `showToast`）。淡出期间保留文案，避免留下空气泡。删除、审批等关键状态变更提供「撤销」按钮。
- **轻提示条位置**：底部居中时为底栏留足空间，也可放在空闲角落。触发 Toast 后，确认首条正文和底栏的快捷键或状态提示（如「Enter 发送」）均未被遮挡。

### 4.7 状态钩子（做超长内容或空状态时）

| 标记 | 位置 |
|---|---|
| `data-tp-when="normal long"` | 主体内容 |
| `data-tp-when="empty"` | 空状态，含恢复入口 |
| `data-tp-long="超长串"` | 关键标题，元素内只放纯文本 |

调参条的“数据”项会切换这三种状态。页面样式加 `[hidden] { display: none !important; }`，避免被 `flex`、`grid` 覆盖。

## 5. 自验并交给用户

1. 按[检查与评审](check-and-review.md)做“试用快检”、“亲自操作与看图”和首轮“独立评审”，改完问题并复看。
2. 按 [SKILL.md 的首轮回复](../SKILL.md#对用户说话)回复。首次创建试用目录时加一句：“这是临时试用页，建议不提交到仓库，交付后可以删。”
3. 停下等回复。用户回复后进入[确认与记住偏好](confirm-taste.md)。
