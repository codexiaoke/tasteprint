// Pure W3C DTCG (2025.10) JSON exporter (deterministic, no host APIs).

const NEUTRAL_ROLES = [
  'canvas', 'surface-subtle', 'fill', 'fill-hover', 'fill-active', 'separator',
  'border', 'border-hover', 'solid', 'solid-hover', 'text-muted', 'text'
];
const COLOR_ROLES = [
  'canvas', 'surface-subtle', 'fill', 'fill-hover', 'fill-active', 'separator',
  'border', 'border-hover', 'solid', 'solid-hover', 'text', 'text-strong'
];

function scaleGroup(scales) {
  const out = {};
  for (const [name, steps] of Object.entries(scales)) {
    out[name] = { $type: 'color' };
    steps.forEach((hex, idx) => {
      out[name][String(idx + 1)] = { $value: hex };
    });
  }
  return out;
}

function semanticColorGroup(tokens, mode) {
  const out = { $type: 'color' };
  const sem = tokens.semantic[mode];
  for (const name of Object.keys(tokens.base.colors[mode])) {
    const roles = name === 'neutral' ? NEUTRAL_ROLES : COLOR_ROLES;
    const prefix = name === 'neutral' ? '' : `${name}-`;
    roles.forEach((role, idx) => {
      out[prefix + role] = { $value: `{color.${mode}.${name}.${idx + 1}}` };
    });
    const onKey = name === 'neutral' ? 'on-solid' : `on-${name}`;
    out[onKey] = {
      $value: sem[onKey],
      $description: `${name} 第 9/10 阶实色填充上的前景色（已校验 ≥ 4.5:1）`
    };
  }
  out['focus-ring'] = {
    $value: sem['focus-ring'],
    $description: '键盘焦点环颜色（已校验 ≥ 3:1）'
  };
  return out;
}

function dimensionMap(obj) {
  const out = { $type: 'dimension' };
  for (const [k, px] of Object.entries(obj)) out[k] = { $value: `${px}px` };
  return out;
}

export function toDtcg(tokens) {
  const { typography, space, radius, borderWidth, motion, easing, pressScale, colors } = tokens.base;
  const { control, denseList } = tokens.components;
  return {
    $description: 'Tasteprint design tokens in W3C DTCG 2025.10 format',
    $extensions: {
      tasteprint: {
        formatVersion: tokens.meta.formatVersion,
        knobs: tokens.meta.knobs
      }
    },
    color: {
      light: scaleGroup(colors.light),
      dark: scaleGroup(colors.dark)
    },
    semantic: {
      light: semanticColorGroup(tokens, 'light'),
      dark: semanticColorGroup(tokens, 'dark')
    },
    shadow: {
      light: {
        menu: { $type: 'string', $value: tokens.semantic.light['shadow-menu'] },
        dialog: { $type: 'string', $value: tokens.semantic.light['shadow-dialog'] }
      },
      dark: {
        menu: { $type: 'string', $value: tokens.semantic.dark['shadow-menu'] },
        dialog: { $type: 'string', $value: tokens.semantic.dark['shadow-dialog'] }
      }
    },
    typography: {
      fontFamily: {
        base: { $type: 'fontFamily', $value: typography.family }
      },
      fontSize: dimensionMap(typography.size),
      lineHeight: dimensionMap(typography.lineHeight),
      fontWeight: {
        $type: 'fontWeight',
        body: { $value: typography.weight.body },
        action: { $value: typography.weight.action },
        heading: { $value: typography.weight.heading }
      }
    },
    spacing: dimensionMap(space),
    borderRadius: dimensionMap(radius),
    borderWidth: {
      default: { $type: 'dimension', $value: `${borderWidth}px` }
    },
    duration: {
      $type: 'duration',
      state: { $value: `${motion.state}ms` },
      overlay: { $value: `${motion.overlay}ms` }
    },
    ...(easing ? {
      easing: {
        $type: 'cubicBezier',
        ...Object.fromEntries(Object.entries(easing).map(([k, v]) => {
          const m = /^cubic-bezier\(\s*([^)]+)\s*\)$/i.exec(v);
          return [k, { $value: m ? m[1].split(',').map(n => Number(n.trim())) : v }];
        }))
      }
    } : {}),
    ...(pressScale !== undefined ? {
      interaction: {
        pressScale: { $type: 'number', $value: pressScale }
      }
    } : {}),
    control: {
      height: dimensionMap(control.height),
      paddingX: { $type: 'dimension', $value: `${control.paddingX}px` },
      paddingY: { $type: 'dimension', $value: `${control.paddingY}px` },
      denseListFontSize: { $type: 'dimension', $value: `${denseList.fontSize}px` }
    }
  };
}
