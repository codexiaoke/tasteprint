# 确认与记住偏好

用户看过[试用页面](preview-page.md)并回复后进入本阶段：确认方向，沉淀可查、可反悔的个人偏好。

## 1. 收到改动先同步

用户贴回“复制设定”的内容，或明确要求改某个旋钮时，立即：

1. 回写 `.tasteprint/knobs.json`（只改对应字段，保持原结构）；
2. 同时重跑两条命令更新试用页：
   ```sh
   node "$SKILL_DIR/scripts/tokens.mjs" --input .tasteprint/knobs.json --format css --prefix tp --output .tasteprint/preview/theme.css
   node "$SKILL_DIR/scripts/preview-bar.mjs" --input .tasteprint/knobs.json --prefix tp --mode light --output .tasteprint/preview/preview-bar.js
   ```

仍有分歧时只问真正拿不准的 2～3 处；本次明说过的、已确认的全局偏好和网页量准的项不重复问。

## 2. 分歧怎么给用户挑

- **旋钮类分歧（疏密、圆角、冷暖、对比度、动效）**：直接请用户用试用页的 **“调样式”小调参条** 现场切换体验。调满意后点 **“复制设定”** 粘回对话；若 AI 连着浏览器，也可直接读 `window.__tasteprintPreview.getState()`。
- **布局或大方向分歧**：由 Agent 做出两个等视口版本，截成一张左右并排的对比图发在对话里，让用户二选一。
- **模糊反馈（如“太挤了”“有点灰”）**：先判断对应哪个旋钮，用调参条切换或出两档对比图确认幅度。

## 3. 记住偏好（严格守住边界）

| 用户反应 | 怎么记 |
|---|---|
| 调参条选定、二选一或明确表态 | 用 `scripts/taste.mjs record` 记为 `candidate`（候选偏好），附项目名、页面和原话 |
| 不同项目连续 2 次选同一方向 | 脚本返回 `upgradeSuggestion` 后，主动问用户“要不要升级为长期全局偏好？”，同意后记为 `global` |
| 某次项目要求与全局偏好冲突 | 按项目要求走（`scope: "project"`），**不动全局偏好**，顺嘴提醒一句“这次按项目用了 X，没改你平时的 Y” |
| “你决定吧”或仅发了参考图 | 采用推荐值，**绝不记入个人偏好**（`sourceKind: "deferred"`） |
| 纠正关键假设 | 写入项目 `.tasteprint/decisions.md`；属于普遍偏好时可同时记候选规则 |

```sh
node "$SKILL_DIR/scripts/taste.mjs" record --input .tasteprint/work/decision.json
```

`.tasteprint/work/decision.json` 字段示例（明确选择 vs “你决定吧”自动拦截）：

```json
{
  "kind": "knob",
  "key": "radius",
  "value": 0.75,
  "scope": "candidate",
  "project": "my-app",
  "page": "主界面",
  "sourceKind": "preview-bar",
  "quote": "圆角调稍微方一点（0.75×）"
}
```

```json
{
  "kind": "knob",
  "key": "motion",
  "value": "restrained",
  "project": "my-app",
  "sourceKind": "deferred",
  "userDeferred": true,
  "quote": "动效这块你决定吧"
}
```

- `kind` 可选 `"knob"`（6 个旋钮：`density` / `radius` / `neutral` / `accent` / `contrast` / `motion`）或 `"rule"`（自定义风格规则）；
- `scope` 可选 `"candidate"`（候选，默认）、`"global"`（长期全局）或 `"project"`（仅当前项目）；
- 向用户反馈记住了什么时，直接说人话（如“已记下你偏爱紧凑和小圆角，‘动效你决定’这条没写进长期偏好，随时可以让我改或删”），不向用户报 `D001`、`candidate`、`decisions.jsonl` 等内部字段。

## 4. 查看、修改与撤回偏好

用户随时可以说“看看你记了我的哪些偏好”或“把紧凑那条删掉/改掉”：

```sh
node "$SKILL_DIR/scripts/taste.mjs" list
node "$SKILL_DIR/scripts/taste.mjs" revoke --id D001 --reason "用户不再偏好紧凑"
```

撤回后 `taste.md` 立即重新生成，且 `decisions.jsonl` 保留完整记录便于追溯。

## 5. 收尾落盘

确认满意后：
1. 更新 `.tasteprint/direction.md` 与 `.tasteprint/decisions.md`（见[决策记录模板](../templates/docs/decisions.md)）；
2. 确认 `.tasteprint/knobs.json` 与试用页已按第 1 节同步；
3. 进入[选交付方式与交付验收](deliver.md)。
