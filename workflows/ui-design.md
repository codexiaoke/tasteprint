# UI 设计（无参考）

用户没给参考，直接要求设计或改版界面时使用。点名参考某个产品时，改走[学参考](learn-reference.md)。

- **前置条件**：知道要做什么界面。
- **产出**：`.tasteprint/brief.md`、首屏结构与关键假设。
- **停止条件**：本流程不单独停下，接着做[试用页面](preview-page.md)，由它在交页后停下。

## 1. 摸底并写简报

1. 目录里已有项目时，先只读摸底，看清框架、已有组件库、样式方案和未提交改动：
   ```sh
   node "$SKILL_DIR/scripts/inspect-project.mjs" --project <项目目录>
   ```
   改版时再打开现有页面看一遍，记下必须保留的功能和入口。
2. 按[产品简报模板](../templates/docs/brief.md)写 `.tasteprint/brief.md`：谁用、高频任务、平台形态，几句话即可。缺少会改变布局的信息时才问，最多 2 个问题。

## 2. 查技巧库

```sh
node "$SKILL_DIR/scripts/techniques.mjs" search --query "<页面类型或核心问题>"
```

没有结果就直接按[组合规则](../baseline/principles.md)设计。

## 3. 先定结构，再谈配色

按顺序决定，结论记入 `.tasteprint/direction.md`（[设计方向模板](../templates/docs/direction.md)，可在出页后补写）：

1. 首屏主体放哪个高频任务的对象；
2. 哪些区域常驻，窄窗时哪些收起；
3. 唯一的主操作是什么，次要操作放在哪；
4. 3～5 条关键假设：为什么这么排，删掉了什么。

接着进入[试用页面](preview-page.md)，旋钮合并也在那里完成。
