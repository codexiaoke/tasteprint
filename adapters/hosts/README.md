# 宿主编程助手适配说明

按当前宿主实际提供的能力执行；下表与实际不符时，以实际为准。

| 宿主 | 本地图片展示 | 子代理（并行采集 / 独立评审） | 切换模型 | 内置浏览器 | 常见安装目录 |
|---|---|---|---|---|---|
| **Codex** | Markdown 图片或本地路径 | 支持 | 支持 | 视环境（推荐搭配 `$ego-browser`） | `~/.agents/skills/tasteprint` |
| **Claude Code** | 读取本地图片查看 | 支持 | 支持 | 视 MCP 配置（推荐搭配 `$ego-browser`） | `~/.claude/skills/tasteprint` |
| **Cursor** | 对话图片 / 路径 | 支持 | 支持 | 内置 IDE 浏览器 / MCP | `~/.cursor/skills/tasteprint` |
| **T3 Code** | Markdown 绝对路径嵌图或 `html_render` | 支持 | 支持 | 内置 `preview_*`（也支持 `$ego-browser`） | 按所属宿主目录 |

## 能力不足时

- **不支持子代理**：按[独立评审](../../workflows/check-and-review.md#4-独立评审)里的单独一轮方式执行。
- **对话里显示不了本地图片**：给出展开后的绝对路径（不含 `~` 或 `$HOME`），方便用户直接打开。
- **支持切换模型**：修复卡住或做独立评审时，可以建议用户换模型，不擅自切换。
