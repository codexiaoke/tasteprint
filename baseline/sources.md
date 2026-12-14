# 基准设计的参考来源

[架构第 6.1、6.2 和 7 节](../docs/architecture.md)决定最终取值、颜色用途和旋钮。下表说明哪些数值能在官方资料中对照，哪些组合来自 Tasteprint 的取舍。只参考数值和设计规律，不复制源码、文案或素材。

许可列链接到所核实的仓库文件或官方条款，适用范围以该项为限。仓库代码的许可不自动覆盖官网文档、商标或字体。Apple HIG 和 Shopify Polaris 只作研究参考，不从中派生数值。

## 14 套设计系统

| 系统与官方资料 | 许可及核实来源 | 参考内容 |
|---|---|---|
| [Apple HIG · 布局](https://developer.apple.com/design/human-interface-guidelines/layout) | 未核实，未确认 HIG 有开放授权 | 第 7 节只研究窗口变化时如何保留内容层级，判断何时收起次栏。 |
| [Material 3 · Material Web 字阶](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-sys-typescale.scss#L54-L58) | Material Web [Apache-2.0](https://github.com/material-components/material-web/blob/main/LICENSE) | 第 6.1 节英文正文的字号与行高配对，正文中档折合 14/20px。 |
| [Fluent 2 · 层次](https://fluent2.microsoft.design/elevation)与[动效](https://fluent2.microsoft.design/motion) | Fluent UI [MIT](https://github.com/microsoft/fluentui/blob/master/LICENSE) | 第 6.1 节用阴影表示表面距离，收敛为菜单、弹窗两档。第 7 节按反馈目的调整动效范围。 |
| [IBM Carbon · 间距](https://carbondesignsystem.com/elements/spacing/overview/)与[排版](https://carbondesignsystem.com/elements/typography/type-sets/) | Carbon [Apache-2.0](https://github.com/carbon-design-system/carbon/blob/main/LICENSE) | 第 6.1 节参考 2px 微调及 4、8、12、16、24、32、48px 间距，交叉核对生产力界面的 14/20px 英文正文。 |
| [Atlassian · 主题与设计参数](https://atlassian.design/foundations/tokens/use-tokens-in-code/) | 参数包 [Apache-2.0](https://bitbucket.org/atlassian/atlassian-frontend-mirror/raw/master/design-system/tokens/LICENSE)，整体另受 [ADS 限制性条款](https://atlassian.design/license)约束 | 第 6.2 节按文字、表面、边框等用途取色，深浅模式切换时保留角色。 |
| [GitHub Primer · 字阶](https://github.com/primer/primitives/blob/main/src/tokens/base/typography/typography.json5) | Primer Primitives [MIT](https://github.com/primer/primitives/blob/main/LICENSE) | 第 6.1 节区分 12px 说明、14px 正文和 16、20px 标题，避免用辅助字号承载任务名。 |
| [Ant Design · 字体](https://ant.design/docs/spec/font-cn/)、[基础值](https://github.com/ant-design/ant-design/blob/master/components/theme/themes/seed.ts)与[文案](https://5x.ant.design/docs/spec/copywriting-cn/) | Ant Design [MIT](https://github.com/ant-design/ant-design/blob/master/LICENSE) | 第 6.1 节系统字体优先，字重 400、500、600，正文 14px，控件高 32px、圆角 6px、边框 1px。混排参考中英文和数字间留空。 |
| [TDesign · 字体](https://github.com/Tencent/tdesign-common/blob/develop/style/web/theme/_font.less)、[尺寸](https://github.com/Tencent/tdesign-common/blob/develop/style/web/theme/_size.less)与[动效](https://github.com/Tencent/tdesign-common/blob/develop/style/web/_variables.less#L342) | TDesign Common [MIT](https://github.com/Tencent/tdesign-common/blob/develop/LICENSE) | 第 6.1 节中文正文 14/22px，苹方、微软雅黑回退，控件高度 28、32、36px。基础动效时长 200ms 用于浮层。 |
| [Arco Design · 全局尺寸与字阶](https://github.com/arco-design/arco-design/blob/main/components/style/theme/global.less) | Arco Design [MIT](https://github.com/arco-design/arco-design/blob/main/LICENSE) | 第 6.1 节从 12、13、14px 正文字阶中取 13px 给密集列表，标题取 16、20、24px。 |
| [Semi Design · 默认主题](https://github.com/DouyinFE/semi-design/blob/main/packages/semi-theme-default/scss/variables.scss) | Semi Design [MIT](https://github.com/DouyinFE/semi-design/blob/main/LICENSE) | 第 6.1 节补足 20px 间距，核对 32px 默认控件、1px 边框、中文字体回退和标题字阶。 |
| [shadcn/ui · 主题](https://ui.shadcn.com/docs/theming) | shadcn/ui [MIT](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) | 第 6.2 节把实色表面和其上的文字、图标成对定义，逐对验证对比度。 |
| Radix [Themes](https://www.radix-ui.com/themes/docs/theme/overview) 与 [Colors](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale) | [Themes MIT](https://github.com/radix-ui/themes/blob/main/LICENSE)、[Colors MIT](https://github.com/radix-ui/colors/blob/main/LICENSE) | 第 6.2 节参考 12 阶分工。第 7 节参考强调色、灰阶、圆角和整体缩放的独立选择。 |
| [Vercel Geist · 排版](https://vercel.com/geist/typography) | 设计系统开放许可未核实，只有字体仓库核实为 [SIL OFL 1.1](https://github.com/vercel/geist-font/blob/main/OFL.txt) | 第 6.1 节参考标题、标签、正文分工及字号、行高、字重、字距成组使用的方式，不引入字体。 |
| [Tailwind CSS · 默认主题](https://github.com/tailwindlabs/tailwindcss/blob/main/packages/tailwindcss/theme.css) | Tailwind CSS [MIT](https://github.com/tailwindlabs/tailwindcss/blob/main/LICENSE) | 第 6.1 节参考折合 4、6、8、12px 的连续圆角档和 150ms 默认过渡。第 7 节输出时保留主题角色。 |

## 补充研究

| 官方资料 | 许可及核实来源 | 参考内容 |
|---|---|---|
| [Shopify Polaris · 资源列表](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/resource-list) | Polaris React 归档仓库为[限制性许可](https://github.com/Shopify/polaris-react-archive/blob/main/LICENSE.md)，限定与 Shopify 软件或服务集成或互操作等条件 | 第 7 节旋钮之外的组合规则。只研究空列表与搜索无结果为何需要不同的恢复入口。 |
| [Linear 官方改版文章（下篇）](https://linear.app/now/how-we-redesigned-the-linear-ui) | 文章开放许可未核实 | 第 7 节参考基础色、强调色、对比度共同生成主题的思路，以及改版时逐列核对侧栏对齐、减少导航干扰的做法。 |

## Tasteprint 的取舍

- 表中相对字号和圆角按浏览器默认根字号 16px 换算，仅用于对照。正文按语种选择行高，中文保持正常字距并用全角标点，纯英文标题才略收紧。
- 控件三档随密度选择，圆角四档按小组件、控件、面板、弹窗分配。静态内容不用阴影。状态变化与浮层分别使用 150ms 和 200ms，减少动态效果时保留即时反馈。
- 第 1～2 阶分背景，第 3～5 阶分组件状态，第 6～8 阶分边界，第 9～10 阶分实色状态，第 11～12 阶分文字。Radix 建议用第 8 阶做焦点环，Tasteprint 按第 6.2 节用第 7 阶做焦点环，第 8 阶做悬停边框。
- [组合规则](principles.md)中的文字与控件对比度、焦点可见性分别对照 [WCAG 2.2 的 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)、[1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast) 和 [2.4.7](https://www.w3.org/TR/WCAG22/#focus-visible)。点击区域和对齐偏差按架构第 10.1 节检查。
