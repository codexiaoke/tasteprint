# 试用页面（可点、可调样式、零污染项目）

在学完参考（或明确产品简报）后，搭建 1～2 屏能真实点击操作的试用页面，供用户直观确认方向。

> 隔离底线：试用页面只放在用户项目的 `.tasteprint/preview/`，绝不改用户现有的页面、样式和配置，不擅自修改 `.gitignore`。首次创建该目录时提醒用户一句：“这是临时试用页，默认不建议提交到仓库，交付后可以删掉或留本地”。

## 1. 综合设计方向

1. 先检索本机技巧库，看是否有可直接复用的结构招数：
   ```sh
   node <Tasteprint 目录>/scripts/techniques.mjs search --query "<页面类型或问题>"
   ```
2. 用偏好合并脚本算出当前这组旋钮和每一项的来源（冲突优先级：本次要求 > 项目已定 > 本次参考 > 全局偏好 > 候选偏好 > 基准默认）：
   ```sh
   node <Tasteprint 目录>/scripts/taste.mjs resolve --reference knobs.json --output resolved.json --knobs merged-knobs.json
   ```
3. 按[设计方向模板](../templates/docs/direction.md)填写 `.tasteprint/direction.md`，写清 3～5 条普通话关键假设。

## 2. 确定试用页范围与边界

- **只做 1～2 屏最关键页面**：例如桌面对话软件做“有对话内容的主界面”和“空白新对话”；任务软件做“主列表”和“详情编辑”。方向确认后再扩展。
- **提前指定现成组件库时**：如果用户一开始就说明要用 Ant Design（或项目已安装），试用页贴近该组件库的能力边界来做（项目已装时可直接用它搭试用页），避免确认与交付落差过大。否则一律用纯 HTML/CSS，双击即开、零安装。

## 3. 生成样式与小调参条

```sh
node <Tasteprint 目录>/scripts/tokens.mjs --input knobs.json --format css --prefix tp --output .tasteprint/preview/theme.css
node <Tasteprint 目录>/scripts/preview-bar.mjs --input knobs.json --prefix tp --mode light --output .tasteprint/preview/preview-bar.js
```

- 试用页面里的所有颜色、字号、圆角、间距、控件高度与动效全部引用 `theme.css` 里的 `--tp-*` 变量，**禁止在页面样式里写死颜色和尺寸**。
- 在每个 HTML 页面 `</body>` 前引入 `<script src="preview-bar.js"></script>`。小调参条在 Shadow DOM 中运行，默认收成右下角“调样式”胶囊，交付时绝不带走。

## 4. 编写可试用内容与交互

1. **真实业务文案**：按用户的产品编接近真实的内容，不用“示例标题”“Lorem ipsum”这类占位字。
2. **接入数据状态钩子（配合小调参条一键切换）**：
   - 在同一页里用 `data-tp-when="normal long"` 标出有内容的主体，用 `data-tp-when="empty"` 标出空状态（含恢复入口），用 `data-tp-long="超长标题或无空格长串..."` 标出关键标题/名称。用户点小调参条的“正常 / 超长 / 空态”即可原地检验排版抗压能力，不用写三份重复页面。
   - 如果主体或空态容器设置了 `display: flex` 或 `grid`，请在页面 CSS 顶部加上 `[hidden] { display: none !important; }`，避免覆盖原生 `hidden` 隐藏行为。
3. **必备可点交互**：
   - 侧栏/标签页能真实切换；
   - 菜单、下拉选择、弹窗能正常打开关闭，键盘 Tab 焦点清晰、弹窗关闭后焦点返回；
   - 输入框能输入，发消息或提交操作后给出一条合情合理的假回复或状态反馈（不接后台、不写业务数据）；
   - 所有表单控件统一用项目样式，不用浏览器默认丑外观；不用文字头像和 emoji 当图标。

## 5. 反“默认 AI 样板”自查

写完先反问自己一遍：
- 把文案换成别的产品，这页是不是看起来一模一样？
- 有没有多余的渐变、发光、大面积卡片套卡片、或首页硬塞一排无用统计卡？
- 确实体现了参考里的结构节奏与用户在意的部分吗？

## 6. 自查后再给用户

给用户看试用页之前，必须先按[通用检查与评审](check-and-review.md)跑一遍页面检查并修掉明显毛病。确认没问题后，把 `.tasteprint/preview/index.html` 路径、3～5 条关键假设以及小调参条用法告诉用户，进入[确认与记住偏好](confirm-taste.md)。
