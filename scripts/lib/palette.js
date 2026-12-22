import { contrastRatio, hexToRgb, oklchToRgb, rgbToHex, rgbToOklch } from './color.js';

const toHex = color => rgbToHex(oklchToRgb(color));
const toOklch = hex => rgbToOklch(hexToRgb(hex));

// 在最终的 8 位颜色上判定，始终保留已通过对比度检查的一端。
function fitContrast(hex, backgrounds, minimum, target) {
  const passes = value => backgrounds.every(bg => contrastRatio(value, bg) >= minimum);
  if (passes(hex)) return hex;
  const color = toOklch(hex);
  let failing = color.l;
  let passing = target;
  let result = target === 0 ? '#000000' : '#FFFFFF';
  for (let i = 0; i < 16; i++) {
    const l = (failing + passing) / 2;
    const candidate = toHex({ ...color, l });
    if (passes(candidate)) {
      passing = l;
      result = candidate;
    } else {
      failing = l;
    }
  }
  return result;
}

function solidColors(hex, hoverDelta) {
  const white = '#FFFFFF';
  const ink = '#111111';
  const onSolid = contrastRatio(hex, white) >= contrastRatio(hex, ink) ? white : ink;
  const target = onSolid === white ? 0 : 1;
  const solid = fitContrast(hex, [onSolid], 4.5, target);
  // 悬停与实色共用文字。在接近纯黑或纯白时反向变化，避免两阶相同。
  const color = toOklch(solid);
  const l = color.l < 0.15 ? 0.2 : color.l > 0.94 ? 0.88
    : color.l + (target === 0 ? -hoverDelta : hoverDelta);
  const hover = toHex({ ...color, l });
  return { solid, hover: fitContrast(hover, [onSolid], 4.5, target), onSolid };
}

export function generatePalette(baseline, knobs, mode) {
  const adjustments = [];
  const { colors, roles, shadows } = baseline;
  const seeds = {
    neutral: colors.neutral[knobs.neutral],
    accent: toOklch(knobs.accent),
    ...colors.status
  };
  const textTarget = mode === 'light' ? 0 : 1;
  const offset = (mode === 'light' ? -1 : 1) * colors.contrast[knobs.contrast];
  const lightness = colors.lightness[mode];
  const hoverDelta = Math.abs(lightness[9] - lightness[8]);
  const scales = {};
  const semantic = {};
  for (const [name, seed] of Object.entries(seeds)) {
    let original = name === 'accent' ? knobs.accent : toHex({ ...seed, l: lightness[8] });
    let invertedReason = null;
    if (name === 'accent' && seed.c < 0.02) {
      if (mode === 'dark' && seed.l < 0.25) {
        original = toHex({ l: Math.max(0.88, Math.min(0.96, 1 - seed.l * 0.4)), c: seed.c, h: seed.h });
        invertedReason = '深色模式下将极深无彩色强调色反转为浅色，保证与深底可区分';
      } else if (mode === 'light' && seed.l > 0.85) {
        original = toHex({ l: Math.max(0.16, Math.min(0.24, (1 - seed.l) * 0.4 + 0.16)), c: seed.c, h: seed.h });
        invertedReason = '浅色模式下将极浅无彩色强调色反转为深色，保证与浅底可区分';
      }
    }
    const { solid, hover, onSolid } = solidColors(original, hoverDelta);
    const baseHex = name === 'accent' ? knobs.accent : original;
    if (solid !== baseHex) {
      adjustments.push({
        mode, palette: name, step: 9, from: baseHex, to: solid,
        reason: invertedReason || '调整实色明度，使实色上的文字对比度达到 4.5:1'
      });
    }
    scales[name] = lightness.map((l, i) => {
      if (i === 8) return solid;
      if (i === 9) return hover;
      const adjustable = (i >= 5 && i <= 7) || i >= 10;
      return toHex({
        l: adjustable ? l + offset : l,
        c: Math.min(seed.c, colors.chromaLimit[i]),
        h: seed.h
      });
    });
    semantic[name === 'neutral' ? 'on-solid' : 'on-' + name] = onSolid;
  }

  // 文字与焦点环既可能出现在中性背景上，也可能出现在彩色背景上。
  const surfaces = Object.values(scales).flatMap(steps => steps.slice(0, 2));
  const backgrounds = [...surfaces, ...Object.values(scales).map(steps => steps[2])];
  for (const [name, steps] of Object.entries(scales)) {
    steps[10] = fitContrast(steps[10], backgrounds, 4.5, textTarget);
    steps[11] = fitContrast(steps[11], surfaces, 7, textTarget);
    const prefix = name === 'neutral' ? '' : name + '-';
    // 彩色的第 11 阶才是可读的彩色文字（如报错、链接），第 12 阶为深色强调文字。
    const names = name === 'neutral' ? roles : [...roles.slice(0, 10), 'text', 'text-strong'];
    names.forEach((role, i) => { semantic[prefix + role] = steps[i]; });
  }
  semantic['focus-ring'] = fitContrast(scales.accent[6], surfaces, 3, textTarget);
  return { scales, adjustments, semantic: { ...semantic, ...shadows[mode] } };
}
