# 宿主编程助手适配说明

Tasteprint 作为统一技能包运行在以下宿主中，按各自提供的原生能力执行：

| 宿主 | 本地图片展示 | 子代理（并行采集 / 独立评审） | 切换模型 | 内置浏览器 | 常见安装目录 |
|---|---|---|---|---|---|
| **Codex** | Markdown 图片或本地路径 | 支持 | 支持 | 视环境（推荐搭配 `$ego-browser`） | `~/.agents/skills/tasteprint` |
| **Claude Code** | 读取本地图片查看 | 支持 | 支持 | 视 MCP 配置（推荐搭配 `$ego-browser`） | `~/.claude/skills/tasteprint` |
| **Cursor** | 对话图片 / 路径 | 支持 | 支持 | 内置 IDE 浏览器 / MCP | `~/.cursor/skills/tasteprint` |
| **T3 Code** | Markdown 绝对路径嵌图或 `html_render` | 支持 | 支持 | 内置 `preview_*`（也支持 `$ego-browser`） | 按所属宿主目录 |

## 通用降级原则

- **不支持子代理时**：独立评审改为在单独一轮只读“截图 + 简报 + 方向文件”执行，并明确告知用户“独立性较弱”。
- **无法在对话中直接渲染本地图片时**：给出绝对文件路径（如 `~/.tasteprint/references/codex-1/board.html`）方便用户直接双击查看。
- **支持多模型时**：同一检查项连修两轮卡住，或关键页面做独立评审时，可提示用户是否换模型处理，由用户决定，不擅自切换。
