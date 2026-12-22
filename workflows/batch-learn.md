# 集中学习模式（批量攒结构技巧，断点续学）

当用户说“帮我集中学习这个截图文件夹 / 这批网址 / 这个画板，把好用的招数攒进技巧库”，**不急着建试用页或改代码**时走本流程。

> 两条铁律：
> 1. **只攒技巧库，绝不改偏好**：集中学习只写入 `~/.tasteprint/techniques.md`、`reuse.md` 和 `progress.md`，**严禁调用 `scripts/taste.mjs record`**（看过 ≠ 喜欢）。
> 2. **通用来源、不碰风控**：不写死单个灵感站页面结构；遇登录、验证码或反爬挑战立刻交给用户处理，或退回本地截图文件夹，绝不尝试绕过。

## 1. 选择来源并初始化队列

支持三种通用来源（本地截图文件夹最稳）：

```sh
# 方式 A：本地截图文件夹（自动按文件名排序扫描 png/jpg/webp/gif）
node <Tasteprint 目录>/scripts/batch-learn.mjs init --source /path/to/screenshots --kind folder --batch-size 5

# 方式 B：一组网址文件（每行一个 URL，或 JSON 数组）
node <Tasteprint 目录>/scripts/batch-learn.mjs init --source urls.txt --kind urls --batch-size 5

# 方式 C：画板 / 合集页（由浏览器逐批收集条目后 enqueue 入队）
node <Tasteprint 目录>/scripts/batch-learn.mjs init --source https://... --kind board --batch-size 5
```

- 每次默认小批处理 **5～10 张**，进度自动落盘到 `~/.tasteprint/batch-state.json` 和可读的 `~/.tasteprint/progress.md`，换会话或中断后随时续学。
- 若继续上一次未学完的队列，跳过 `init`，直接运行第 2 步 `next`。

## 2. 取出下一小批并逐张拆解

```sh
node <Tasteprint 目录>/scripts/batch-learn.mjs next
```

对批次内的每一张素材，复用[学参考](learn-reference.md)的只读拆解能力：

1. **先判类型与去重**：
   - 同图或毫无参考价值的宣传海报：直接标为 `skipped` 并写清原因；
   - 明确区分 **真实产品界面（`product`）**、**营销页面（`marketing`）**、**概念图（`concept`）**——概念图只可谨慎参考局部思路，绝不把不可落地的飞机稿当标准规律。
2. **三项结构量化 + 四层拆解**（学结构不学套色）：
   - 按设备形态（桌面 / 网页 / 移动）量化**间距、字号、模块大小**与相对比例；
   - 网页用 `collect-style.js`，本地截图可用 `scan-image.js` 辅助估尺，按需要保存精简 `card.md` 到 `~/.tasteprint/references/<编号>/`。
3. **提炼 1～3 条真正可复用的结构技巧入库**：
   - 每条按“问题场景 → 做法 → 适用范围 → 出处编号”写入 `techniques.mjs add`（自动查重编号 `T##`，同步更新 `techniques.md` 和 `reuse.md`）；
   - 不塞“白底黑字”“用了圆角”这类废话；没有新招数的图直接标记完成即可。
4. **立刻落盘进度**：
   ```sh
   node <Tasteprint 目录>/scripts/batch-learn.mjs mark --key "<素材标识>" --status done --page-type product --ref "<编号>" --techniques "T03,T04"
   ```

## 3. 每批结束汇报

学完一小批（5～10 张）后停下来向用户做简短汇报，不自动一口气刷完几十上百张：

1. 本批处理了多少张（真实产品界面几张、概念图/跳过几张）；
2. 新沉淀了哪几条技巧（列编号与一句话做法，覆盖了哪些问题场景）；
3. 队列还剩多少待学，问用户“继续下一批，还是先停在这里？”
