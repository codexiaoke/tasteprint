# UI 设计（无参考）

用户没给参考，直接要求设计或改版界面时使用。点名参考某个产品时，改走[学参考](learn-reference.md)。

- **前置条件**：知道要做什么界面。
- **产出**：`.tasteprint/brief.md`、`.tasteprint/direction.md` 中的基准风格、首屏结构与关键假设。
- **停止条件**：本流程不单独停下，接着做[试用页面](preview-page.md)，由它在交页后停下。

## 1. 摸底并写简报

1. 目录里已有项目时，先只读摸底，看清框架、已有组件库、样式方案和未提交改动：
   ```sh
   node "$SKILL_DIR/scripts/inspect-project.mjs" --project <项目目录>
   ```
   改版时再打开现有页面看一遍，记下必须保留的功能和入口。
2. 按[产品简报模板](../templates/docs/brief.md)写 `.tasteprint/brief.md`：谁用、高频任务、平台形态，几句话即可。缺少会改变布局的信息时才问，最多 2 个问题。
3. **选定基准风格**。按简报查推荐，或列出全部基准自行选择。
   ```sh
   node "$SKILL_DIR/scripts/baselines.mjs" recommend --query "<产品类型与核心场景>"
   # 或
   node "$SKILL_DIR/scripts/baselines.mjs" list
   ```
   从 `productivity`（默认，协作与任务管理）、`editorial`（阅读与写作）、`consumer-calm`（个人生活工具）、`console-dense`（研发与数据控制台）中选最贴合的一套，按[设计方向模板](../templates/docs/direction.md)把名称填入 `.tasteprint/direction.md` 的「基准风格」。

   通用底线见 [baseline/principles.md](../baseline/principles.md)。选用非默认基准时，先读 `$SKILL_DIR/baselines/<基准名>/principles.md`，再在合并旋钮、生成 `theme.css` 和 `preview-bar.js`、交付导出时统一传 `--baseline <基准名>`。

## 2. 查技巧库

```sh
node "$SKILL_DIR/scripts/techniques.mjs" search --query "<页面类型或核心问题>"
```

没有结果就直接按[组合规则](../baseline/principles.md)设计。

## 3. 先定结构，再谈配色

按顺序决定，结论可在出页后补写到 `.tasteprint/direction.md`：

1. **核心问题**：先写清用户打开这一页最想立刻回答的 2～3 个问题，让首屏主体与可视化锚点直接回答。即使技巧库为空，也要补齐有助于一眼判断的业务细节，按需选用以下做法。
   - **任务与工单**：用优先级信号格、带小图标的淡底项目标签和「逾期」「今日」提示，让人一眼看出哪项先处理。顶部标明对象路径，提供排序和显示选项。
   - **对话与研发工作台**：提问中用内联标签标出引用的文件，工具执行步骤显示改动量（如 `+5 -1`）与耗时，代码块标明语言并可复制。提供消息快捷操作栏、会话置顶与时间分组，突出发送按钮并区分可用与禁用状态。
2. **界面外壳与视觉扩展**：按产品气质自主决定整页框架（如整屏工作台、底壳托起悬浮主画布、单栏阅读器、分栏编辑器）以及在 `theme.css` 底座之上的表面层次、发丝边框、主/点缀双色与展示字阶扩展，不要落回平淡的灰白后台表格套路；
3. **交互范式**：查看或修改单条记录按场景选用右侧滑出检视面板、紧凑弹窗或行内展开，所有下拉/日期/校验坚持零原生控件与即时反馈；
4. **布局分区与操作主次**：哪些区域常驻，窄窗时哪些收起，唯一主操作放在哪；
5. **关键假设**：3～5 条为什么这么排、删掉了什么。

接着进入[试用页面](preview-page.md)，旋钮合并也在那里完成。
