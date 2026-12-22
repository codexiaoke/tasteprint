# 确认与记住偏好

- **前置条件**：用户看过[试用页面](preview-page.md)并回复；或要求查看、修改、撤回偏好（直接看第 4 节）。
- **产出**：同步后的 `.tasteprint/knobs.json` 与试用页、`.tasteprint/decisions.md`、个人偏好记录。
- **停止条件**：试用页有改动，改完给用户看并停下等回复；用户明确认可方向，完成第 5 节。

## 1. 先同步改动

用户贴回“复制设定”的内容，或要求改某个旋钮时：

1. 只改 `.tasteprint/knobs.json` 里对应的字段；
2. 重跑[试用页面第 2 节](preview-page.md#2-生成样式与调参条)的两条命令，样式和调参条必须一起更新。默认深浅色变了就同时改 `--mode`。

用户改的是布局或内容时，直接改试用页。改动后按[检查与评审](check-and-review.md)快检并亲自看过，再给用户。

## 2. 分歧怎么挑

只问真正拿不准的 2～3 处。用户说过的、已是长期偏好的、从参考网页实测到的，不再问。

| 分歧 | 做法 |
|---|---|
| 疏密、圆角、冷暖、对比度、动效 | 请用户用“调样式”现场切换，再点“复制设定”贴回；你连着同一个浏览器页面时，可读 `window.__tasteprintPreview.getState().knobs` |
| 布局或大方向 | 做两个同尺寸版本，截成一张左右对比图，让用户二选一 |
| 模糊反馈（“太挤了”“有点灰”） | 先判断对应哪个旋钮，给出两档对比让用户确认幅度 |

## 3. 记住偏好

只记用户明确做出的选择：

| 用户反应 | 怎么记 |
|---|---|
| 在调参条选定、二选一或明确表态 | 记为候选，`scope: "candidate"` |
| 返回结果的 `upgradeSuggestion` 非空（在至少 2 个项目选过同一取值） | 问用户要不要当作长期偏好，同意后再记一条 `scope: "global"` |
| 项目要求与长期偏好冲突 | 记为 `scope: "project"`，不改长期偏好，并提一句“这次按项目用了 X，没改你平时的 Y” |
| “你决定吧”，或只发了参考图 | 采用推荐值，不记录 |
| 纠正了关键假设 | 写入 `.tasteprint/decisions.md`；用户表示一贯如此时，另记一条候选规则 |

把选择写入 `.tasteprint/work/decision.json`：

```json
{
  "kind": "knob",
  "key": "radius",
  "value": 0.75,
  "scope": "candidate",
  "project": "my-app",
  "page": "主界面",
  "sourceKind": "preview-bar",
  "quote": "圆角调稍微方一点"
}
```

```sh
node "$SKILL_DIR/scripts/taste.mjs" record --input .tasteprint/work/decision.json
```

- 必填：`key`、`value`、`project`、`quote`（用户原话）。
- `kind`：`knob`（取值见[旋钮表](preview-page.md#1-合并旋钮)）或 `rule`（旋钮表达不了的偏好，`key` 用简短名称，`value` 写完整规则）。
- `sourceKind`：调参条用 `preview-bar`，其他明确表态用 `explicit`。`deferred` 与 `reference-only` 会被脚本拒绝入库。

记录后用一句话告诉用户，如“记下了，你偏爱紧凑和小圆角，随时可以让我改或删”。

## 4. 查看、修改与撤回

```sh
node "$SKILL_DIR/scripts/taste.mjs" list
node "$SKILL_DIR/scripts/taste.mjs" revoke --id D001 --reason "用户不再偏好紧凑"
```

- 查看：把结果改写成几句话，分“长期偏好”“还在观察的”“只用于某个项目的”。
- 修改：先撤回旧的，再记录新的。
- 用户只描述内容（“把紧凑那条删掉”）时，自己从列表里找编号；有多条符合时才问。

## 5. 收尾

用户明确认可方向后：

1. 更新 `.tasteprint/direction.md`，按[决策记录模板](../templates/docs/decisions.md)写 `.tasteprint/decisions.md`；
2. 走参考快路径的，补做[学参考第 5 节](learn-reference.md#5-深度拆解与技巧入库)；
3. 进入[交付与验收](deliver.md)。用户只想先定方向时，停在这里。
