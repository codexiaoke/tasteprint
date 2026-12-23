# 集中学习

用户给出一批截图、网址或画板，只想攒技巧、不做页面时使用。

- **前置条件**：有可访问的素材来源。
- **产出**：`~/.tasteprint/` 下的技巧库（`techniques.md`、`reuse.md`）和进度（`progress.md`）。
- **停止条件**：每学完一批就停下汇报，等用户说继续。

两条限制：

1. **只攒技巧，不记偏好。** 不调用 `taste.mjs record`，看过不等于喜欢。
2. **不绕过风控。** 遇到登录、验证码或反爬，交给用户处理，或改用本地截图。

## 1. 初始化队列

继续上次没学完的队列时跳过本节。`init` 会替换现有队列；不确定有没有未学完的，先运行：

```sh
node "$SKILL_DIR/scripts/batch-learn.mjs" status
```

按来源选一种：

```sh
# 本地截图文件夹（最稳）：自动扫描 png / jpg / webp / gif
node "$SKILL_DIR/scripts/batch-learn.mjs" init --source <截图目录> --kind folder --batch-size 5
# 网址清单文件：每行一个，或 JSON 数组
node "$SKILL_DIR/scripts/batch-learn.mjs" init --source <清单文件> --kind urls --batch-size 5
# 画板或合集页：初始化后队列为空，需自己收集条目再入队
node "$SKILL_DIR/scripts/batch-learn.mjs" init --source <画板网址> --kind board --batch-size 5
```

画板条目用浏览器收集后，存成系统临时目录里的 JSON 数组再入队。每项写 `target`（图片或页面地址），可选 `label`：

```sh
node "$SKILL_DIR/scripts/batch-learn.mjs" enqueue --input <条目文件>
```

每批 5～10 个。

## 2. 学一批

```sh
node "$SKILL_DIR/scripts/batch-learn.mjs" next
```

对返回的每一项依次处理：

1. **判断类型**：真实产品界面、可操作的在线示例（任务表、仪表盘、Playground）和可检索的交互式文档工具归 `product`。以介绍产品为主的官网页即使内嵌截图也归 `marketing`。无法直接落地的概念稿归 `concept`，只取可用的局部做法。重复图和没有界面内容的海报直接跳过。
2. **拆解**：按[学参考](learn-reference.md)第 3、4 节采集，记录间距、字号、模块大小；学结构，不学配色。
3. **入库**：按[学参考第 5 节](learn-reference.md#5-深度拆解与技巧入库)写 `tips.json` 并入库，`card.md` 可以从简。按适用范围标 `device`，宽屏网页与桌面工作台通用的布局或交互标 `all`，原生桌面窗口特有的标 `desktop`，仅适用窄屏移动端的标 `mobile`。没有新招数就不入库。
4. **立即记进度**，再处理下一项：

```sh
# 学完；--techniques 填入库返回的编号，没有新技巧时去掉
node "$SKILL_DIR/scripts/batch-learn.mjs" mark --key "<该项的 key>" --status done --page-type product --ref "<编号>" --techniques "T03,T04"
# 跳过
node "$SKILL_DIR/scripts/batch-learn.mjs" mark --key "<该项的 key>" --status skipped --note "<原因>"
```

## 3. 汇报并停下

用大白话说：

1. 这批看了几张，其中几张是真实产品、跳过几张；
2. 新学到哪几招，各一句话，能解决什么问题；
3. 还剩多少，问一句“继续下一批，还是先停在这里？”
