// Pure Google DESIGN.md-compatible dual-layer exporter (YAML front matter + Markdown rules).
// Deterministic pure module without host APIs.

const DENSITY_LABEL = { compact: '紧凑', standard: '标准', comfortable: '宽松' };
const NEUTRAL_LABEL = { cool: '偏冷灰', neutral: '纯中性灰', warm: '偏暖灰' };
const CONTRAST_LABEL = { soft: '柔和', standard: '标准', strong: '强烈' };
const MOTION_LABEL = { none: '关闭', restrained: '克制', rich: '丰富' };

const PREFIX = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
const escYaml = s => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');

export function toDesignMd(tokens, { name = '项目设计系统', prefix = 'tp' } = {}) {
  if (typeof prefix !== 'string' || !PREFIX.test(prefix)) {
    throw new TypeError('变量前缀必须以字母开头，只包含字母、数字、下划线和连字符');
  }
  const cleanName = String(name ?? '').replace(/\r?\n+/g, ' ').trim() || '项目设计系统';
  const { knobs } = tokens.meta;
  const { typography, space, radius, borderWidth, motion, easing, pressScale } = tokens.base;
  const { control, denseList } = tokens.components;
  const light = tokens.semantic.light;
  const dark = tokens.semantic.dark;

  const lines = [
    '---',
    `name: "${escYaml(cleanName)}"`,
    `formatVersion: ${tokens.meta.formatVersion}`,
    `cssPrefix: "${prefix}"`,
    'knobs:',
    `  density: "${knobs.density}"`,
    `  radius: ${knobs.radius}`,
    `  neutral: "${knobs.neutral}"`,
    `  accent: "${knobs.accent}"`,
    `  contrast: "${knobs.contrast}"`,
    `  motion: "${knobs.motion}"`,
    'colors:',
    '  light:',
    `    canvas: "${light.canvas}"`,
    `    surfaceSubtle: "${light['surface-subtle']}"`,
    `    fill: "${light.fill}"`,
    `    separator: "${light.separator}"`,
    `    border: "${light.border}"`,
    `    text: "${light.text}"`,
    `    textMuted: "${light['text-muted']}"`,
    `    accent: "${light['accent-solid']}"`,
    `    onAccent: "${light['on-accent']}"`,
    `    focusRing: "${light['focus-ring']}"`,
    `    danger: "${light['danger-solid']}"`,
    `    success: "${light['success-solid']}"`,
    `    warning: "${light['warning-solid']}"`,
    '  dark:',
    `    canvas: "${dark.canvas}"`,
    `    surfaceSubtle: "${dark['surface-subtle']}"`,
    `    fill: "${dark.fill}"`,
    `    separator: "${dark.separator}"`,
    `    border: "${dark.border}"`,
    `    text: "${dark.text}"`,
    `    textMuted: "${dark['text-muted']}"`,
    `    accent: "${dark['accent-solid']}"`,
    `    onAccent: "${dark['on-accent']}"`,
    `    focusRing: "${dark['focus-ring']}"`,
    `    danger: "${dark['danger-solid']}"`,
    `    success: "${dark['success-solid']}"`,
    `    warning: "${dark['warning-solid']}"`,
    'typography:',
    `  fontFamily: "${escYaml(typography.family)}"`,
    `  auxiliary: "${typography.size.auxiliary}px"`,
    `  body: "${typography.size.body}px"`,
    `  denseList: "${denseList.fontSize}px"`,
    `  headingSm: "${typography.size['heading-sm']}px"`,
    `  headingMd: "${typography.size['heading-md']}px"`,
    `  headingLg: "${typography.size['heading-lg']}px"`,
    ...(typography.size.display ? [`  display: "${typography.size.display}px"`] : []),
    `  lineHeightEn: "${typography.lineHeight.body}px"`,
    `  lineHeightCjk: "${typography.lineHeight.cjk}px"`,
    'spacing:',
    ...Object.entries(space).map(([k, px]) => `  s${k}: "${px}px"`),
    'rounded:',
    ...Object.entries(radius).map(([k, px]) => `  ${k}: "${px}px"`),
    'controls:',
    `  heightSm: "${control.height.sm}px"`,
    `  heightMd: "${control.height.md}px"`,
    `  heightLg: "${control.height.lg}px"`,
    `  paddingX: "${control.paddingX}px"`,
    `  paddingY: "${control.paddingY}px"`,
    `  borderWidth: "${borderWidth}px"`,
    'motion:',
    `  state: "${motion.state}ms"`,
    `  overlay: "${motion.overlay}ms"`,
    ...(easing ? [
      `  easeStandard: "${easing.standard}"`,
      `  easeEnter: "${easing.enter}"`,
      `  easeExit: "${easing.exit}"`
    ] : []),
    ...(pressScale !== undefined ? [`  pressScale: ${pressScale}`] : []),
    '---',
    '',
    `# ${cleanName}`,
    '',
    '## 概述',
    '',
    `本设计系统采用 **${DENSITY_LABEL[knobs.density] || knobs.density}** 密度、**${NEUTRAL_LABEL[knobs.neutral] || knobs.neutral}** 中性阶、圆角 **${knobs.radius}×**、对比度 **${CONTRAST_LABEL[knobs.contrast] || knobs.contrast}**、动效 **${MOTION_LABEL[knobs.motion] || knobs.motion}**，强调色基准为 \`${knobs.accent}\`。`,
    '',
    `所有页面与组件消费 \`--${prefix}-*\` 底座变量，并可按业务需求在主题层成对扩展深浅色语义变量，避免在组件规则里散落硬编码色值。`,
    '',
    '## 颜色与对比度',
    '',
    '| 语义角色 | 浅色 | 深色 | 用途 |',
    '|---|---|---|---|',
    `| \`--${prefix}-canvas\` | \`${light.canvas}\` | \`${dark.canvas}\` | 应用主背景 |`,
    `| \`--${prefix}-surface-subtle\` | \`${light['surface-subtle']}\` | \`${dark['surface-subtle']}\` | 侧栏与次级表面 |`,
    `| \`--${prefix}-fill\` | \`${light.fill}\` | \`${dark.fill}\` | 组件默认背景 |`,
    `| \`--${prefix}-separator\` | \`${light.separator}\` | \`${dark.separator}\` | 分隔线（1px） |`,
    `| \`--${prefix}-border\` | \`${light.border}\` | \`${dark.border}\` | 控件边框（1px） |`,
    `| \`--${prefix}-text\` | \`${light.text}\` | \`${dark.text}\` | 主要文字（≥ 7:1） |`,
    `| \`--${prefix}-text-muted\` | \`${light['text-muted']}\` | \`${dark['text-muted']}\` | 次要文字（≥ 4.5:1） |`,
    `| \`--${prefix}-accent-solid\` | \`${light['accent-solid']}\` | \`${dark['accent-solid']}\` | 主操作填充（前景 \`${light['on-accent']}\` / \`${dark['on-accent']}\`） |`,
    `| \`--${prefix}-focus-ring\` | \`${light['focus-ring']}\` | \`${dark['focus-ring']}\` | 键盘焦点环（≥ 3:1） |`,
    '',
    '## 排版',
    '',
    `- **字体栈**：优先系统字体，显式包含 \`PingFang SC\` 与 \`Microsoft YaHei\`，默认不额外加载网络字体。`,
    `- **字阶与字重**：辅助 ${typography.size.auxiliary}px、密集列表 ${denseList.fontSize}px、正文 ${typography.size.body}px（400）、操作文字（500）、标题 ${typography.size['heading-sm']} / ${typography.size['heading-md']} / ${typography.size['heading-lg']}px${typography.size.display ? `、展示大字 ${typography.size.display}px` : ''}（600）。`,
    `- **行高与字距**：中文及中英混排正文行高 ${typography.lineHeight.cjk}px，纯英文 ${typography.lineHeight.body}px；中文保持正常字距，严禁负字距。`,
    '',
    '## 间距、圆角与控件',
    '',
    `- **间距阶梯**：${Object.values(space).join(' / ')}px，同组间距小于跨组间距。`,
    `- **圆角阶梯**：小组件 ${radius.sm}px、控件 ${radius.md}px、面板 ${radius.lg}px、弹窗 ${radius.xl}px${radius.full ? `、胶囊 ${radius.full}px` : ''}。`,
    `- **控件高度**：小 ${control.height.sm}px、默认 ${control.height.md}px、大 ${control.height.lg}px；同排输入框与按钮共用高度。`,
    `- **动效**：状态变化 ${motion.state}ms，浮层进出 ${motion.overlay}ms${easing ? `，缓动 \`--${prefix}-ease-standard\` / \`--${prefix}-ease-enter\` / \`--${prefix}-ease-exit\`` : ''}${pressScale !== undefined ? `，按压缩放 \`--${prefix}-press-scale\`（${pressScale}）` : ''}，遵从 \`prefers-reduced-motion: reduce\`。`,
    '',
    '## 组件与交互约定',
    '',
    '- 同一任务区最多一个实色主按钮，次要操作用描边或文字样式。',
    '- 静态内容不加阴影，靠留白、分隔线或微弱底色分层；阴影仅用于菜单和弹窗两档。',
    '- 表单控件统一项目外观，不使用随系统变化的原生默认样式；可点击区域不小于 24×24px。',
    '- 键盘 Tab 焦点环清晰可见；弹窗打开移入焦点、关闭返焦；搜索结果增减时输入框不跳动。',
    '',
    '## 禁止事项（Don\'ts）',
    '',
    '- 禁止卡片套卡片、禁止给静态内容加装饰性渐变或投影。',
    '- 禁止用单字/缩写方块充当文字头像，禁止用 emoji 当图标或状态标记。',
    '- 禁止在业务组件内写死 `#hex` 色值或脱离间距阶梯的随意像素。',
    '- 禁止漏掉空状态、加载态、出错态与超长标题断行处理。'
  ];
  return lines.join('\n') + '\n';
}
