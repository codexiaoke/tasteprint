# 克制的生产力工具 · 组合规则

设计判断的依据。先看真实入口、相邻页面和已有组件，再套用本文；用户要求、项目规范和已确认的方向与本文冲突时，以前者为准。

- 数值是默认旋钮下的起步基准；`theme.css` 提供基础骨架，项目可按用户需求与参考在 `:root` / `[data-theme]` 中自由扩展或覆写语义变量，不受 6 个旋钮锁死。
- 样式接入、动效、悬停、对齐和控件怎么实现，见[实现标准](../workflows/preview-page.md#4-实现标准)。
- 带 `check:*` 编号的规则，核对方法见[检查编号一览](#检查编号一览)；没有编号的由你判断。

## 层级

- 首屏主体放高频任务的对象：逐条处理就展示队列，连续修改就展开编辑区。
- 频繁跨区切换才常驻侧栏；能改变下一步决策的指标才前置。不默认放整排统计卡。
- 同一任务区最多一个实色主按钮，其余用描边或文字；行内重复操作不用实色。没有明确主操作时可以没有主按钮。 `check:multiple-primary`

## 分组与容器

- 同一对象的字段靠近，跨主题用小标题和留白分开，密集同类行用分隔线。
- 只有能独立打开、选择或移动的对象才用卡片，卡片里不再套卡片。 `check:nested-card`
- 分隔线用 `separator`，控件边框用 `border`，悬停边框用 `border-hover`，都是 1px。 `check:border-role`

## 密度与留白

- 间距只从 4、8、12、16、20、24、32、48px 中选，同组间距小于组间距；2px 只用于光学微调。 `check:spacing`
- 同排按钮和单行输入框等高，标准档 32px，紧凑 28px，宽松 36px。 `check:control-height`
- 工具栏放不下时，先把低频操作收进菜单，再换行，不缩小文字。

## 对齐与布局

- 同列的标题、行首文字、表单标签左边缘一致，不留 1～3px 的偏差；树形缩进按层级比较。 `check:left-edge`
- 文本列可以收缩，长名称换行，无空格长串能断行。 `check:text-overflow`
- 区分对象、判断后果所需的文字不截断；次要文字可以省略，但鼠标和键盘都能看到全文。 `check:text-clipping`
- 行尾操作和固定栏预留空间，悬停才出现的按钮也不盖住文字；主动打开的浮层除外。 `check:overlap`
- 窄窗时收起次栏或改为上下布局，页面不横向滚动；宽表格和画布可在自身区域内横滚。 `check:horizontal-scroll`

## 颜色与强调

- 颜色集中定义在深浅成对的 CSS 变量里（可使用 `--tp-*` 底座变量，也可按产品气质自由扩展 `--app-*` 或覆写 `--tp-*`），组件样式通过 `var(...)` 消费；布局几何尺寸（网格轨道、容器宽度、响应式函数等）按画面比例自然书写。 `check:hardcoded-color` `check:hardcoded-px`
- 应用背景、次级表面、主要文字与次要文字保持清晰层级与对比度。 `check:color-role`
- 不堆砌喧宾夺主的炫技霓虹渐变；允许克制的表面微光过渡，以及「黑白高对比主操作 + 独立细节点缀色」的双角色配色方案。成功、警告、错误用状态色，并配文字或图形。
- 文字与实际底色的对比度至少 4.5:1，大字 3:1；实色上的文字用对应的 `on-*` 变量，不默认写白色。 `check:text-contrast`
- 靠轮廓才能认出的控件（复选框、单选、开关）和焦点环至少 3:1；未选中的轮廓用 `solid`，`border` 达不到。普通输入框允许用较浅的 `border`，但边界要看得见。 `check:control-contrast`

## 阴影与圆角

- 列表行与普通内容块不堆砌重投影，阴影主要用于菜单（`shadow-menu`）和弹窗（`shadow-dialog`）；桌面底壳与圆角悬浮主画布之间允许极轻微的边界投影。 `check:static-shadow`
- 圆角提供 `sm` / `md` / `lg` / `xl`（4 / 6 / 8 / 12px，随圆角旋钮缩放）与恒定胶囊 `full`（9999px），可按场景组合。 `check:radius`

## 排版

- 用系统字体，显式回退到 PingFang SC 和 Microsoft YaHei，默认不加载网络字体。 `check:font-family`
- 正文 14px，密集列表可用 13px；12px 只用于时间戳等非关键信息；标题 16 / 20 / 24px，关键主指标或展示大字可用 `display`（36px，配 `tabular-nums`）。 `check:font-size`
- 正文、操作、标题的字重依次为 400、500、600。 `check:font-weight`
- 14px 正文行高：中文和中英混排 22px，纯英文 20px。 `check:line-height`
- 含中文的文字不用负字距。 `check:cjk-negative-tracking`
- 中文句子用全角标点，汉字与英文、数字之间留空；代码、网址、专名和用户原文不改。 `check:cjk-copy`

## 交互状态

- 表单控件不用浏览器默认外观，也不退化成手打文本，红线见[控件标准](../workflows/preview-page.md#45-控件)；提供可访问名称，键盘行为遵循 WAI-ARIA 实践指南。 `check:native-control`
- 组件底色用 `fill`，悬停 `fill-hover`，按下或选中 `fill-active`；实色按钮悬停用对应的 `*-solid-hover`。 `check:state-color`
- 键盘焦点用 `focus-ring` 标出；悬停才出现的操作，聚焦时也出现。 `check:visible-focus`
- 弹窗打开时移入焦点，关闭后回到触发控件；触发对象已删除时，移到下一条记录或列表入口。 `check:dialog-focus`
- 按钮和链接的可点区域至少 24×24px，小图标用内边距扩大。 `check:target-size`
- 不可用的操作不触发；原因不明显时，在旁边写明怎样才能用。 `check:disabled-action`

## 动效

- 只给状态变化和浮层进出加过渡，克制档为 150ms、200ms，丰富档为 200ms、280ms；统一引用缓动变量（`ease-standard`、`ease-enter`、`ease-exit`）与按压缩放（`press-scale`）。 `check:motion-duration`
- 系统要求减少动态效果，或动效档为 `none` 时，直接显示结果（时长归零、按压缩放归 1）。 `check:reduced-motion`

## 图标

- 不用文字充当图标，不把单字、缩写放进圆形或方块当头像；没有头像图片就只显示姓名。 `check:text-icon`
- 不用 emoji 作图标、状态标记或装饰，图标统一用一套线性 SVG；用户输入的 emoji 保留。 `check:emoji-icon`
- 同类操作复用同一图标，含义易混的写出动词；小标题不配装饰图标。
- 纯图标按钮有描述动作的可访问名称。 `check:icon-name`

## 空状态与加载

- 初次无数据给创建入口，无创建权限时说明怎么获得；筛选无结果保留条件并给清空入口；加载失败保留输入并给重试。
- 加载反馈放在变化的区域：刷新时保留旧内容，首次加载按真实行列占位。
- 搜索结果增减时，输入框的位置和焦点不变。 `check:search-stability`

## 压力测试

- 换成长标题、长名称和无空格长串后，布局仍然成立。 `check:long-content`
- 宽窄窗与深浅色的每种组合都检查过。 `check:environments`

## 检查编号一览

检查的是实际渲染结果，源码扫描除外。同一列表的重复行合并算一处；语义或例外不明的标为待复核。

### 脚本自动查

脚本只覆盖“脚本查什么”一栏，其余由你补查。

| 编号 | 脚本查什么 | 你补查什么 |
|---|---|---|
| `check:text-overflow` | 文字内容宽于容器 | — |
| `check:text-clipping` | 省略或限行截断，且没有全文提示 | 全文入口能否用键盘触发；关键文字是否不该截断 |
| `check:overlap` | 互不包含的文字、控件相交，不含浮层 | 悬停才出现的操作、固定栏的遮挡 |
| `check:horizontal-scroll` | 页面内容宽于窗口 | — |
| `check:hardcoded-color` | 组件样式规则里散落的 `#hex`、`rgb/hsl/oklch` 及颜色关键词字面量（`:root` / `[data-theme]` 里的自定义变量定义放行） | — |
| `check:hardcoded-px` | 传入文件里脱离变量定义的常规 `px` / `rem` 尺寸字面量（变量定义、0/1px、焦点环 2px 及网格/容器几何放行） | 确有必要的局部尺寸可以保留 |
| `check:text-contrast` | 当前状态下文字与合成底色的对比度 | 悬停、选中态，以及图片或渐变上的文字 |
| `check:control-contrast` | 复选框、单选、开关低于 3:1；输入框边界低于 1.3:1 | 焦点环和表意图标 |
| `check:font-family` | 中文文字缺少中文字体回退 | 是否加载了网络字体 |
| `check:cjk-negative-tracking` | 含汉字文本的负字距 | — |
| `check:native-control` | 原生 `<select>`、`<datalist>`、`date/time/color/file/number` 输入、未重置外观的复选/单选/滑块/进度条、未设 `novalidate` 或调用 `reportValidity()` 的原生校验气泡、居中模态 `<dialog>` 充当日期/下拉选择器或弹窗叠弹窗 | 是否退化成手打文本；自绘浮层是否好用；交互按钮是否误用原生 `title` 气泡 |
| `check:state-color` | 样式表是否缺少 `:active` 按压态规则 | 悬停、按下、选中底色是否与语义角色匹配 |
| `check:visible-focus` | 样式表移除焦点轮廓且无替代 | 逐个按 Tab，焦点环可见且不被遮挡 |
| `check:target-size` | 可点区域宽或高不足 24px | — |
| `check:icon-name` | 按钮、链接的可访问名称为空 | 名称是否描述动作 |

### 由你检查

| 编号 | 怎么查 |
|---|---|
| `check:multiple-primary` | 数每个任务区内可见的实色主按钮，弹窗单独算 |
| `check:nested-card` | 找卡片里又有独立边界的卡片，不含控件和浮层 |
| `check:border-role` | 比对分隔线、普通控件、悬停控件的边框变量 |
| `check:spacing` | 核对内外边距和间隙的取值，以及同组与跨组的大小关系 |
| `check:control-height` | 测量同排单行控件的外框高度 |
| `check:left-edge` | 测量同列同层级元素的左坐标差 |
| `check:color-role` | 比对文字、背景、边框、图标的颜色与其用途 |
| `check:static-shadow` | 找普通内容上的投影，核对菜单与弹窗的阴影档 |
| `check:radius` | 比对各类组件的圆角变量 |
| `check:font-size` | 按文字用途比对字号，找出用 12px 的关键信息 |
| `check:font-weight` | 按正文、操作、标题比对字重 |
| `check:line-height` | 按语种比对正文行高 |
| `check:cjk-copy` | 找汉字紧邻英文或数字、中文句子里的半角标点 |
| `check:dialog-focus` | 记录打开前、打开后、关闭后的焦点位置 |
| `check:disabled-action` | 用鼠标和键盘尝试触发禁用操作 |
| `check:motion-duration` | 实际触发变化，确认有过渡且时长取自变量 |
| `check:reduced-motion` | 模拟减少动态效果，并把动效切到“无”，确认动画停止 |
| `check:text-icon` | 找小圆形、方块里单独出现的单字或缩写 |
| `check:emoji-icon` | 找界面文字和伪元素里的 emoji，不含用户输入 |
| `check:search-stability` | 逐字输入到无结果再清空，比较输入框坐标和焦点 |
| `check:long-content` | 换成长内容后，重查溢出、截断、重叠和横滚 |
| `check:environments` | 核对宽窄窗与深浅色组合，列出漏查的 |
