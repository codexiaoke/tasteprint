# 试用页面（可点、可调样式、零污染项目）

在学完参考（或明确产品简报）后，搭建 1～2 屏能真实点击操作的试用页面，供用户直观确认方向。

> 隔离底线：试用页面只放在用户项目的 `.tasteprint/preview/`，绝不改用户现有的页面、样式和配置，不擅自修改 `.gitignore`。首次创建该目录时提醒用户一句：“这是临时试用页，默认不建议提交到仓库，交付后可以删掉或留本地”。

## 首轮清单

1. 确认有 `.tasteprint/brief.md`（一句摘要即可，供后续评审读）。
2. 尚无 `.tasteprint/knobs.json`，或本轮有新参考 / 新要求时，执行一次 `resolve`；否则跳过。
3. 读 `.tasteprint/knobs.json` 生成 `theme.css` 与 `preview-bar.js`。
4. 做 1 屏**完成度像真软件**的可点页：排版对齐、动效顺滑、控件真能点选（不做干瘪骨架，不把日期/下拉偷懒退化成手输纯文本）。
5. 跑 1 轮[脚本底线 + 亲自上手体验与看图挑刺](check-and-review.md)，修掉脚本问题和所有视觉/交互粗糙处再给用户。
6. 交给用户，**结束本轮等待回复**，不自行进入确认或交付。

## 1. 合并旋钮（仅清单第 2 步需要时）

```sh
node "$SKILL_DIR/scripts/taste.mjs" resolve --project "<项目名>" \
  --reference "$HOME/.tasteprint/references/<编号>/reference-knobs.json" \
  --output .tasteprint/work/resolved.json --knobs .tasteprint/knobs.json
```

- 无参考时去掉 `--reference`；不要把 `.tasteprint/knobs.json` 当参考传回去。
- 有本次明确要求（含用户之前在本项目调定的值）加 `--explicit .tasteprint/work/explicit.json`；有设计方向取值加 `--direction .tasteprint/work/direction.json`。
- 优先级：本次要求 > 项目已定 > 本次参考 > 全局偏好 > 候选偏好 > 基准默认。

动手前想好布局与 3～5 条关键假设（见[设计方向模板](../templates/docs/direction.md)，文件 `.tasteprint/direction.md` 可在出页后补写）；需要现成招数时用 `node "$SKILL_DIR/scripts/techniques.mjs" search --query "<页面类型或问题>"`。

## 2. 生成样式与小调参条

```sh
node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format css --prefix tp --output .tasteprint/preview/theme.css
node "$SKILL_DIR/scripts/preview-bar.mjs" --input .tasteprint/knobs.json --prefix tp --mode light --output .tasteprint/preview/preview-bar.js
```

- 页面里的颜色、字号、圆角、间距、控件高度与动效全部引用 `theme.css` 的 `--tp-*` 变量，不写死；`html, body` 必须设置 `background: var(--tp-canvas); color: var(--tp-text);`，避免深色模式漏出白色默认背景。
- 每个 HTML 页面 `</body>` 前引入 `<script src="preview-bar.js"></script>`。调参条默认收成右下角“调样式”胶囊，可用旁边的图标按钮挪到左下角；页面右下角有主要按钮时留出底部余量。交付时不带走。

## 3. 页面内容与交互

- **范围**：首轮 1 屏，方向确认后再扩展到第 2 屏。用户指定或项目已装现成组件库时，贴近其能力边界；否则用纯 HTML/CSS，双击即开。
- **真实业务文案**，不用“示例标题”“Lorem ipsum”。
- **可点交互与真实动效**：
  - 侧栏/标签能切换，菜单与弹窗能开合且焦点返回，输入与提交有自然反馈（不接后台）。
  - **动效必须真实落地**（只要动效档不是 `none`）：按钮/列表行/Tab 悬停与选中变化、开关滑动、浮层与弹窗的打开/关闭（如透明度与轻微位移）都须挂上 `--tp-duration-state` / `--tp-duration-overlay` 过渡，切忌做出零过渡、生硬瞬切的死页面；同时遵从 `prefers-reduced-motion: reduce`。
  - **禁止直接使用原生 `<select>`、`<input type="date|time|color">` 及未重置外观的复选框/单选/开关（含弹窗内部）**，也**禁止为了躲原生而偷懒退化成让用户手打 `YYYY-MM-DD` 的纯文本框**——下拉、日期选择必须做成真可点选的项目自定义浮层/面板；不用文字图标和 emoji。
  - **悬停与对齐克制打磨**：别让全局 `button:hover` 灰块流进 Tab、图标或无底按钮里；Tab 栏、表头、行内容和图标列沿同一视觉基线对齐，保持产品级质感而不是简单拼出来的线框。
- **状态钩子**（补齐长文本/空态时）：主体标 `data-tp-when="normal long"`，空状态标 `data-tp-when="empty"`（含恢复入口），关键标题标 `data-tp-long="超长串"`，调参条即可一键切换。这些容器用了 `flex`/`grid` 时加 `[hidden] { display: none !important; }`。
- **反 AI 样板自查**：换个产品文案后是否一模一样？有没有多余渐变、发光、卡片套卡片、无用统计卡？用户在意的参考特点体现了吗？

## 4. 交给用户

按 [SKILL.md 的首轮回复](../SKILL.md)给预览图与 `.tasteprint/preview/index.html`、3 句设计取舍、一句“调样式”用法，首次创建试用目录时顺带说明“这是临时试用页，建议不提交，交付后可删”。然后停下。用户回复后进入[确认与记住偏好](confirm-taste.md)。
