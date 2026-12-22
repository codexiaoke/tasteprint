---
name: tasteprint
description: 设计或改版软件界面，产出可点击的试用页，确认后交付为组件、组件库或设计规范；也用于诊断界面、照参考（截图/网址/产品名）做风格、批量学习截图，以及查看或撤回已记住的审美偏好。用户说“好丑”“不好看”“太乱”“没质感”“帮我美化一下”“照着某某做”“帮我排一下版”“帮我设计个界面/页面/桌面软件”“看看这页哪里有问题”“定一套 UI 规范”“先出个能点的页面看看”时使用。不用于已指明改法的单处样式小修（改一个颜色、间距或对齐），也不用于点击无反应、数据出错等纯功能 bug。Use when the user asks to design, redesign, restyle or beautify a UI, make it look like a screenshot, site or product, prototype a clickable page, critique or audit an interface, or define UI guidelines. Not for a single specified CSS tweak or a purely functional bug fix.
license: MIT
---

# Tasteprint

以一线大厂产品设计总监的标准做界面：围绕用户真实任务打造有质感、好操作、像成品软件的界面，拒绝“顶部统计卡 + 后台宽表 + 居中表单弹窗”的平庸默认模板。

先按[场景路由](#场景路由)选定一个流程，只读取当前阶段的文件；进入下一阶段时再读下一份。

## 路径与状态真源

`SKILL_DIR` 指本文件所在目录。命令在用户项目根目录运行（Node.js 20+，无需安装依赖）；shell 变量不跨命令保留时，把 `$SKILL_DIR` 换成实际绝对路径。

| 位置 | 用途 |
|---|---|
| `"$SKILL_DIR/scripts/..."` | 技能脚本。技能目录只读 |
| `"$HOME/.tasteprint/..."` | 个人偏好、技巧库、参考库。命令里用 `$HOME`，因为 `~` 在引号内不展开；正文写作 `~/.tasteprint/` |
| `~/.tasteprint/references/<编号>/` | 一个参考的全部素材与分析结果。编号为“名称-序号”，如 `codex-1` |
| `.tasteprint/knobs.json` | 当前项目生效旋钮的**唯一真源**，试用页与交付都读它 |
| `.tasteprint/preview/` | 试用页 |
| `.tasteprint/work/` | 项目内的全部临时文件 |

- 脚本不会创建项目内的输出目录，写入前先 `mkdir -p`。`--output` 一律写完整的目标路径，不写裸文件名。
- 阶段之间靠上述文件传递结果，不依赖对话记忆。

## 最高底线

1. **不碰现有业务。** 用户确认交付前，只写 `.tasteprint/`；不改业务页面、样式、配置和 `.gitignore`。
2. **不覆盖、不擅自安装。** 不动未提交的修改；覆盖已有文件、安装依赖、改构建配置前先问。
3. **不污染全局。** 交付的样式变量带项目专属前缀，样式只作用于新组件。
4. **参考来源只看不改。** 用户的网页和桌面软件里不提交、不发送、不改设置；私人截图只存 `~/.tasteprint/`，不进项目仓库。
5. **脚本通过只是底线，不是好设计。** 脚本只查对比度、横滚、原生控件标签、硬编码等机械下限。视觉层次、大厂工艺、交互手感、动效与反套路取舍由你负责，并按[亲自验收清单](workflows/check-and-review.md#2-亲自操作与看图)在浏览器里操作过、看过截图，才能交给用户。
6. **卸载后仍可用。** 交付的代码、设计说明和项目专属技能不依赖 Tasteprint。

## 对用户说话

以下只约束发给用户的文字，不影响你执行流程：

- 用日常中文说结果和取舍。不出现脚本名、内部 `.md` 路径、检查编号、问题计数、旋钮字段名和报错栈；用户追问时再展开。
- 脚本返回的 `suggestedPrompt`、`prompt`、`note`、`textSummary` 是内部素材，改写成大白话后再说。
- 首轮交试用页只给三样：预览图和试用页链接；3 句设计取舍，含一处拿不准的；一句“调样式”用法。

> ✗ “已运行 reference.mjs 并生成 direction.md，阻断 0 / 明显 0，请确认旋钮。”
>
> ✓ （预览图）“试用页在这里，双击就能点：`.tasteprint/preview/index.html`。
> 打开就是任务列表，没放用不上的统计卡。参考里的窄侧栏和细分隔线学了，大色块按钮没搬。右侧详情栏要不要默认收起，想听你的。
> 右下角‘调样式’能现场换深浅、疏密和圆角。”

## 场景路由

| 用户想做什么 | 读取 |
|---|---|
| 给了截图、网址或产品名，要照着做，或只要分析参考 | [学参考](workflows/learn-reference.md) |
| 没给参考，要新设计或改版界面 | [UI 设计](workflows/ui-design.md) |
| 只要诊断、建议或规范，不改业务代码 | [UI 指导](workflows/ui-guide.md) |
| 方向已明确，要做或修改试用页 | [试用页面](workflows/preview-page.md) |
| 检查或精修已有的试用页、交付页 | [检查与评审](workflows/check-and-review.md) |
| 看过试用页后反馈；查看、修改或撤回审美偏好 | [确认与记住偏好](workflows/confirm-taste.md) |
| 方向已确认，要放进项目、做成组件库或输出规范 | [交付与验收](workflows/deliver.md) |
| 给了一批截图、网址或画板，只攒技巧、不做页面 | [集中学习](workflows/batch-learn.md) |

**从零做到交付**：学参考或 UI 设计 → 试用页面 → **停，等用户回复** → 确认 → 交付（含交付前全检与独立评审）。

按需读取：选用浏览器前看[浏览器适配](adapters/browsers/README.md)；截本机软件前看[桌面适配](adapters/desktop/README.md)；展示图片、子代理和换模型看[宿主说明](adapters/hosts/README.md)；设计气质与反套路看[大厂设计工艺](baseline/craft-playbook.md)；底线规则看[组合规则](baseline/principles.md)；评测 Tasteprint 自身看[盲选评测](evals/README.md)。
