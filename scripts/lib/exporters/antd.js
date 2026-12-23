// Optional Ant Design v5+ ConfigProvider theme exporter (example library exporter).
// Deterministic pure module without host APIs.

function modeTheme(tokens, mode) {
  const s = tokens.semantic[mode];
  const { typography, radius, borderWidth, motion } = tokens.base;
  const { control } = tokens.components;
  const isCompact = tokens.meta.knobs.density === 'compact';
  const motionOn = tokens.meta.knobs.motion !== 'none';

  return {
    algorithms: isCompact
      ? [mode === 'dark' ? 'darkAlgorithm' : 'defaultAlgorithm', 'compactAlgorithm']
      : [mode === 'dark' ? 'darkAlgorithm' : 'defaultAlgorithm'],
    token: {
      colorPrimary: s['accent-solid'],
      colorPrimaryHover: s['accent-solid-hover'],
      colorPrimaryActive: s['accent-solid-hover'],
      colorPrimaryBg: s['accent-fill'],
      colorPrimaryBgHover: s['accent-fill-hover'],
      colorPrimaryBorder: s['focus-ring'],
      colorPrimaryText: s['accent-text'],
      colorLink: s['accent-text'],
      colorLinkHover: s.text,
      colorInfo: s['accent-solid'],
      colorError: s['danger-solid'],
      colorErrorBg: s['danger-fill'],
      colorErrorBorder: s['danger-border'],
      colorErrorText: s['danger-text'],
      colorSuccess: s['success-solid'],
      colorSuccessBg: s['success-fill'],
      colorSuccessBorder: s['success-border'],
      colorSuccessText: s['success-text'],
      colorWarning: s['warning-solid'],
      colorWarningBg: s['warning-fill'],
      colorWarningBorder: s['warning-border'],
      colorWarningText: s['warning-text'],
      colorBgBase: s.canvas,
      colorBgLayout: s['surface-subtle'],
      colorBgContainer: s.canvas,
      colorBgElevated: mode === 'dark' ? s['surface-subtle'] : s.canvas,
      colorFillTertiary: s['surface-subtle'],
      colorFillSecondary: s.fill,
      colorFill: s['fill-hover'],
      colorBorder: s.border,
      colorBorderSecondary: s.separator,
      colorTextBase: s.text,
      colorText: s.text,
      colorTextSecondary: s['text-muted'],
      colorTextTertiary: s['text-muted'],
      colorTextPlaceholder: s['text-muted'],
      borderRadius: radius.md,
      borderRadiusSM: radius.sm,
      borderRadiusLG: radius.lg,
      controlHeight: control.height.md,
      controlHeightSM: control.height.sm,
      controlHeightLG: control.height.lg,
      fontSize: typography.size.body,
      fontSizeSM: typography.size.auxiliary,
      fontSizeLG: typography.size['heading-sm'],
      fontFamily: typography.family,
      lineWidth: borderWidth,
      motion: motionOn,
      motionDurationMid: `${motion.state}ms`,
      motionDurationSlow: `${motion.overlay}ms`,
      boxShadow: s['shadow-menu'],
      boxShadowSecondary: s['shadow-dialog']
    },
    components: {
      Button: {
        primaryColor: s['on-accent'],
        fontWeight: typography.weight.action,
        defaultColor: s.text,
        defaultBg: s.fill,
        defaultBorderColor: s.border,
        defaultHoverBg: s['fill-hover'],
        defaultHoverBorderColor: s['border-hover'],
        defaultShadow: 'none',
        primaryShadow: 'none'
      },
      Input: {
        activeBorderColor: s['focus-ring'],
        hoverBorderColor: s['border-hover'],
        activeShadow: 'none',
        errorActiveShadow: 'none'
      },
      Switch: {
        trackHeight: 24,
        handleSize: 20,
        handleShadow: 'none',
        colorTextQuaternary: s.solid,
        colorTextTertiary: s['solid-hover']
      },
      Checkbox: {
        colorBorder: s.solid
      },
      Menu: {
        itemBorderRadius: radius.md
      }
    }
  };
}

export function toAntdTheme(tokens) {
  return {
    kind: 'tasteprint-antd-theme',
    version: 1,
    knobs: tokens.meta.knobs,
    compact: tokens.meta.knobs.density === 'compact',
    note: '将 light 或 dark 中的 token 与 components 传入 Ant Design 的 <ConfigProvider theme={{ algorithm, token, components }}>；algorithms 字段提示应组合的官方 theme 算法。',
    light: modeTheme(tokens, 'light'),
    dark: modeTheme(tokens, 'dark')
  };
}
