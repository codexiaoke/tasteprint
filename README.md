# Tasteprint

**让 AI 学会你的审美。**

*Your taste. Your design system.*

Tasteprint 是给 Codex、Claude Code 等编程助手使用的 UI 设计 Skill。把喜欢的界面和你在意的细节交给它，让它提炼设计规律，结合当前项目的技术栈和已有组件，应用到下一次设计中。

> 我喜欢这个阅读器的目录。选中一章后很容易看出自己读到了哪里，但我不想用它的配色。帮我把这种体验用到课程侧栏里。

对于这样的请求，Tasteprint 会引导编程助手区分哪些设计值得借鉴、哪些应该保留项目原样。比如用项目现有的选中样式标出正在阅读的章节，保留课程完成标记，再检查长标题、窄侧栏和键盘操作。

## 开始使用

当前是**早期预览**。仓库提供一份可直接阅读的 [SKILL.md](SKILL.md)，由编程助手执行。它借助宿主已有的模型、文件和界面操作能力，无需启动额外服务。

选择你的编程助手，运行对应命令安装到个人技能目录。

**Codex**

```sh
git clone https://github.com/codexiaoke/tasteprint.git ~/.agents/skills/tasteprint
```

**Claude Code**

```sh
git clone https://github.com/codexiaoke/tasteprint.git ~/.claude/skills/tasteprint
```

如需仅在一个项目中使用，可将 [SKILL.md](SKILL.md) 保存到该项目的 `.agents/skills/tasteprint/SKILL.md`（Codex）或 `.claude/skills/tasteprint/SKILL.md`（Claude Code）。

在新会话中附上参考截图，在 Codex 中用 `$tasteprint`，在 Claude Code 中用 `/tasteprint`，接着说出你的需求。

## 试一试

**学习参考界面**

> 对照这两张搜索界面，分析输入框、结果列表和空状态之间的布局关系。先给我一条可以复用的设计原则，不改代码。

**在项目中应用**

> 搜索结果从很多条变成零条时，输入框不要跳动。请优先复用项目现有的搜索组件，改完后验证实际效果。

**审查设计**

> 检查这次改动在窄窗口、深色模式和键盘操作下的表现。把实际观察到的问题和仍需验证的推测分开。

## 发展方向

我们希望用户最终能从自己认可的设计中，逐步建立一套可独立发布、可维护的组件库。下面是后续计划。

- 批量整理参考案例，保留来源、适用场景和反例。
- 让用户查看、纠正和迁移个人偏好，区分个人审美与团队约定。
- 从真实页面提炼组件，在不同技术栈中复用设计经验。
- 用独立项目验证打包、安装、升级和交互行为。

## 参与项目

欢迎[提交案例或建议](https://github.com/codexiaoke/tasteprint/issues)。请说明用户要完成的任务、你希望改善的细节和实际结果。提供截图时请使用有权公开的素材，并移除账号和私人信息。

## 许可证

[MIT](LICENSE)
