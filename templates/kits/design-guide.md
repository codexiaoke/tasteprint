# 纯设计指导交付模板（零改动业务代码）

适用于用户选择“只要设计指导”，或项目采用苹果原生（Swift）/ Flutter 等非网页技术栈时的交付。**全程不改动用户一行业务代码。**

## 交付清单

| 文件 | 生成方式与用途 |
|---|---|
| `DESIGN.md` | 运行 `node <Tasteprint 目录>/scripts/tokens.mjs --input knobs.json --format design-md --prefix <简称> --name "<项目名>" --output DESIGN.md`，再补充本项目独有的页面结构、关键交互假设和核心组件约束。兼容 Google `DESIGN.md` 双层规范 |
| `.tasteprint/tokens.dtcg.json` | 运行 `--format dtcg` 生成的标准 W3C DTCG 2025.10 参数文件，可直接交给 Figma、Style Dictionary、SwiftUI、Flutter 等工具链 |
| `.tasteprint/theme.css` | 运行 `--format css --prefix <简称>` 生成的深浅色语义变量（Web / 套壳桌面项目可直接引用） |
| 项目专属 `SKILL.md` | 按[项目专属 UI 指导技能模板](../docs/project-ui-skill.md)生成，写入用户确认的技能目录，指导后续 AI 按这套规范写代码 |
| `.tasteprint/preview/` | 保留已确认的可点试用页面作为视觉与交互活样例（不删） |

## 原生平台（如 Swift / Flutter）补充人工核对清单

无法自动跑浏览器检查时，在交付汇报里明确告知检查范围，并附上人工核对项：
- 浅色与深色模式下正文（≥ 4.5:1）、大字/焦点环/勾选框（≥ 3:1）清晰可辨；
- 常规窗与窄窗下无内容截断或重叠，列表与输入区支持超长标题断行；
- 键盘 Tab、快捷键与弹窗关闭返焦符合平台惯例；
- 初次空态、筛选无结果与加载失败各有清晰恢复入口；
- 遵从系统的减少动态效果与高对比度设置。
