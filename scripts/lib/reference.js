import { contrastRatio, hexToRgb, rgbToOklch } from './color.js';
import { generateTokens } from './tokens.js';

const oklch = hex => rgbToOklch(hexToRgb(hex));
const chroma = hex => oklch(hex).c;
const isGrey = hex => chroma(hex) < 0.04;
const round = (value, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;

function mode(items, value, weight = item => item.count ?? 1) {
  const totals = new Map();
  for (const item of items) {
    const key = value(item);
    if (key === null || key === undefined) continue;
    totals.set(key, (totals.get(key) ?? 0) + weight(item));
  }
  const sorted = [...totals].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return sorted.length ? sorted[0][0] : null;
}

function normalizeHex(value, field) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value)) {
    throw new TypeError(field + ' 必须是 #RGB 或 #RRGGBB 格式的十六进制颜色');
  }
  const upper = value.toUpperCase();
  return upper.length === 4 ? upper.replace(/[A-F\d]/g, '$&$&') : upper;
}

function normalizeNumber(value, field, min, max) {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${field} 必须是 ${min} 到 ${max} 之间的数字`);
  }
  return value;
}

// Summarize a collector snapshot into the same feature shape used by screenshot estimates.
export function summarizeSnapshot(snapshot) {
  if (!snapshot || snapshot.kind !== 'tasteprint-snapshot' || snapshot.version !== 1) {
    throw new TypeError('不是 Tasteprint 采集脚本（第 1 版）的结果');
  }
  const canvas = snapshot.canvas;
  const onPage = item => contrastRatio(item.background, canvas) < 1.25;
  const pageText = snapshot.text.filter(item => onPage(item) && !item.code);

  const visibleText = pageText.filter(item => contrastRatio(item.color, canvas) >= 1.5);
  let candidates = visibleText.filter(item => isGrey(item.color));
  if (!candidates.length) candidates = visibleText.filter(item => chroma(item.color) < 0.08);
  if (!candidates.length) {
    candidates = visibleText.filter(item => !item.link && contrastRatio(item.color, canvas) >= 3);
  }
  const charsByColor = new Map();
  for (const item of candidates) {
    charsByColor.set(item.color, (charsByColor.get(item.color) ?? 0) + item.chars);
  }
  const ranked = [...charsByColor].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const text = ranked.slice(0, 3)
    .map(([color]) => color)
    .sort((a, b) => contrastRatio(b, canvas) - contrastRatio(a, canvas))[0] ?? null;
  const strongest = text ? contrastRatio(text, canvas) : 0;
  const muted = ranked.find(([color]) => {
    const ratio = contrastRatio(color, canvas);
    return ratio < strongest * 0.75 && ratio >= 2;
  });

  const body = pageText.filter(item => !item.heading && item.size >= 11 && item.size <= 18);
  const bodySize = mode(body, item => item.size, item => item.chars);
  const bodyLineHeight = mode(body.filter(item => item.size === bodySize),
    item => item.lineHeight, item => item.chars);
  const headingSizes = [...new Set(snapshot.text
    .filter(item => (item.heading || item.weight >= 600) && bodySize !== null && item.size > bodySize)
    .map(item => item.size))].sort((a, b) => a - b).slice(-4);

  const single = snapshot.controls.filter(c => c.kind !== 'textarea' && c.height >= 20 && c.height <= 56);
  const styledSingle = single.filter(c =>
    c.kind !== 'button' || c.backgroundAlpha >= 0.08 || c.borderWidth >= 1 || c.height >= 26);
  const sizing = styledSingle.length ? styledSingle : single;
  const controlHeight = mode(sizing, c => c.height);
  const isPill = c => c.radius >= c.height / 2 - 0.5;
  const pillCount = sizing.filter(isPill).reduce((sum, c) => sum + c.count, 0);
  const singleCount = sizing.reduce((sum, c) => sum + c.count, 0);
  const controlRadius = mode(sizing.filter(c => !isPill(c)), c => c.radius);
  const bordered = single.filter(c => c.borderWidth >= 1);
  const border = mode(bordered.filter(c => c.kind !== 'button'), c => c.borderColor)
    ?? mode(bordered, c => c.borderColor);
  const separator = mode(snapshot.separators, s => s.color);

  const solid = single.filter(c => c.backgroundAlpha >= 0.9 && contrastRatio(c.background, canvas) >= 1.5);
  const interactiveAccents = [
    ...solid.filter(c => chroma(c.background) >= 0.06).map(c => ({ hex: c.background, weight: c.count * 5 })),
    ...snapshot.text.filter(t => t.link && !t.code && chroma(t.color) >= 0.06)
      .map(t => ({ hex: t.color, weight: t.chars / 10 }))
  ];
  const surfaceAccents = snapshot.surfaces
    .filter(s => s.background && !s.large && chroma(s.background) >= 0.06)
    .map(s => ({ hex: s.background, weight: s.count * 2 }));
  const darkSolid = mode(solid.filter(c => isGrey(c.background) && contrastRatio(c.background, canvas) >= 7),
    c => c.background);

  const greys = [
    { hex: canvas, weight: 10 },
    ...snapshot.surfaces.filter(s => s.background && isGrey(s.background))
      .map(s => ({ hex: s.background, weight: s.count })),
    ...ranked.map(([hex, chars]) => ({ hex, weight: Math.max(1, chars / 20) })),
    ...[...bordered.map(c => ({ hex: c.borderColor, weight: c.count })),
      ...snapshot.separators.map(s => ({ hex: s.color, weight: s.count }))].filter(g => isGrey(g.hex))
  ];

  // Interactive controls/links take priority over static colored surfaces so marketing promo blocks don't hijack accent.
  const accent = mode(interactiveAccents, a => a.hex, a => a.weight)
    ?? (darkSolid ? null : mode(surfaceAccents, a => a.hex, a => a.weight));
  const statics = snapshot.surfaces;
  const sum = list => list.reduce((total, s) => total + s.count, 0);

  return {
    method: 'measured',
    canvas,
    text,
    mutedText: muted ? muted[0] : null,
    border,
    separator,
    accent: accent ?? darkSolid,
    accentIsNeutral: accent === null && darkSolid !== null,
    controlHeight,
    controlRadius,
    controlSamples: singleCount,
    pill: singleCount > 0 && pillCount / singleCount > 0.5,
    bodySize,
    bodyLineHeight,
    headingSizes,
    motionMs: snapshot.transitions.length ? mode(snapshot.transitions, t => t.ms)
      : singleCount > 0 ? 0 : null,
    greys,
    spacing: (snapshot.spacing || []).slice(0, 8),
    regions: (snapshot.regions || []).slice(0, 12),
    layering: {
      border: sum(statics.filter(s => s.borderColor && !s.shadow)),
      fill: sum(statics.filter(s => s.background && !s.borderColor && !s.shadow)),
      shadow: sum(statics.filter(s => s.shadow))
    },
    fontFamily: snapshot.fonts.length ? snapshot.fonts[0].family : null
  };
}

export function normalizeFeatures(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('参考数值必须是 JSON 对象');
  }
  const method = input.method ?? 'estimated';
  if (method !== 'measured' && method !== 'estimated') {
    throw new TypeError('method 必须为 measured 或 estimated');
  }
  const canvas = normalizeHex(input.canvas, 'canvas');
  const text = normalizeHex(input.text, 'text');
  if (!canvas || !text) throw new TypeError('至少需要 canvas（页面背景）和 text（主要文字）两种颜色');
  const features = {
    method,
    canvas,
    text,
    mutedText: normalizeHex(input.mutedText, 'mutedText'),
    border: normalizeHex(input.border, 'border'),
    separator: normalizeHex(input.separator, 'separator'),
    accent: normalizeHex(input.accent, 'accent'),
    accentIsNeutral: Boolean(input.accentIsNeutral),
    controlHeight: normalizeNumber(input.controlHeight, 'controlHeight', 12, 80),
    controlRadius: normalizeNumber(input.controlRadius, 'controlRadius', 0, 40),
    controlSamples: Number.isInteger(input.controlSamples) ? input.controlSamples : null,
    pill: Boolean(input.pill),
    bodySize: normalizeNumber(input.bodySize, 'bodySize', 8, 32),
    bodyLineHeight: normalizeNumber(input.bodyLineHeight, 'bodyLineHeight', 8, 64),
    headingSizes: Array.isArray(input.headingSizes) ? input.headingSizes.filter(Number.isFinite) : [],
    motionMs: normalizeNumber(input.motionMs, 'motionMs', 0, 2000),
    spacing: Array.isArray(input.spacing) ? input.spacing : [],
    regions: Array.isArray(input.regions) ? input.regions : [],
    marginX: normalizeNumber(input.marginX, 'marginX', 0, 400),
    layering: input.layering ?? null,
    fontFamily: typeof input.fontFamily === 'string' ? input.fontFamily : null
  };
  features.greys = Array.isArray(input.greys) && input.greys.length
    ? input.greys.map((g, i) => typeof g === 'string'
      ? { hex: normalizeHex(g, `greys[${i}]`), weight: 1 }
      : { hex: normalizeHex(g.hex, `greys[${i}].hex`), weight: g.weight ?? 1 })
    : [canvas, text, features.mutedText, features.border, features.separator]
      .filter(Boolean).filter(isGrey).map(hex => ({ hex, weight: 1 }));
  return features;
}

function angle(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function nearest(options, target, value) {
  return Object.entries(options)
    .map(([name, option]) => [name, Math.abs(value(option) - target)])
    .sort((a, b) => a[1] - b[1] || (a[0] === 'standard' ? -1 : b[0] === 'standard' ? 1 : 0))[0][0];
}

const SYSTEM_FONTS = /^\s*("?)(system-ui|ui-sans-serif|ui-serif|ui-monospace|-apple-system|BlinkMacSystemFont|Segoe UI|PingFang SC|Microsoft YaHei|Helvetica Neue|Helvetica|Arial|SFMono-Regular|Menlo|Consolas|sans-serif|serif|monospace)\1\s*(,|$)/i;

// Turn reference features into knob suggestions + three-axis structure quantification.
export function inferKnobs(baseline, input) {
  const f = normalizeFeatures(input);
  const label = f.method === 'measured' ? '测量值' : '估算值';
  const sure = f.method === 'measured' ? 'high' : 'medium';
  const sized = f.controlSamples !== null && f.controlSamples < 3 ? 'low' : sure;
  const mode = oklch(f.canvas).l < 0.5 ? 'dark' : 'light';
  const knobs = {};
  const undecided = [];
  const observations = [];
  const decide = (knob, value, evidence, confidence = sure) => {
    knobs[knob] = { value, evidence: `${evidence}（${label}）`, confidence };
  };

  let weight = 0;
  let x = 0;
  let y = 0;
  let c = 0;
  for (const sample of f.greys) {
    const color = oklch(sample.hex);
    weight += sample.weight;
    c += sample.weight * color.c;
    x += sample.weight * color.c * Math.cos(color.h * Math.PI / 180);
    y += sample.weight * color.c * Math.sin(color.h * Math.PI / 180);
  }
  const meanChroma = weight ? c / weight : 0;
  const hue = Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360);
  const tints = baseline.colors.neutral;
  let neutral = 'neutral';
  let tintNote = `灰色彩度约 ${round(meanChroma, 3)}，接近纯灰`;
  if (meanChroma >= 0.004) {
    const [closest, distance] = ['cool', 'warm']
      .map(name => [name, angle(hue, tints[name].h)])
      .sort((a, b) => a[1] - b[1])[0];
    if (distance <= 60) {
      neutral = closest;
      tintNote = `灰色平均色相约 ${hue}，彩度约 ${round(meanChroma, 3)}`;
    } else {
      tintNote = `灰色偏向色相 ${hue}，介于冷暖之间，按中性处理`;
      observations.push(`灰色带有色相 ${hue} 的倾向，冷暖旋钮无法准确表达`);
    }
  }
  decide('neutral', neutral, tintNote, f.greys.length >= 3 ? sure : 'low');

  if (f.accent) {
    if (f.accentIsNeutral) {
      const tone = oklch(f.accent).l < 0.5 ? '深色' : '浅色';
      decide('accent', f.accent, `主按钮用 ${f.accent} ${tone}实色，没有彩色强调`, 'medium');
      observations.push(`主操作用无彩色${tone}实色，不用彩色强调色`);
    } else {
      decide('accent', f.accent, `主按钮、链接或选中项使用 ${f.accent}`);
    }
  } else {
    undecided.push({ knob: 'accent', reason: '参考中没有找到明显的强调色，可沿用项目品牌色或询问用户' });
  }

  if (f.controlHeight !== null) {
    const density = nearest(baseline.density, f.controlHeight, option => option.height.md);
    const gap = Math.abs(baseline.density[density].height.md - f.controlHeight);
    decide('density', density, `按钮和输入框高约 ${f.controlHeight}px`, gap <= 1 ? sized : 'low');
  } else {
    undecided.push({ knob: 'density', reason: '没有找到按钮或输入框，无法判断疏密' });
  }

  if (f.controlRadius !== null) {
    const ratio = f.controlRadius / baseline.radius.md;
    const radius = Math.min(1.5, Math.max(0.5, Math.round(ratio * 4) / 4));
    decide('radius', radius, `控件圆角约 ${f.controlRadius}px`, sized);
    if (ratio < 0.5) observations.push(`控件圆角只有 ${f.controlRadius}px，接近直角，圆角旋钮最小只能到 0.5×`);
    if (ratio > 1.5) observations.push(`控件圆角达到 ${f.controlRadius}px，超过圆角旋钮上限 1.5×`);
  } else if (f.pill) {
    decide('radius', 1.5, '控件多为胶囊形', 'medium');
  } else {
    undecided.push({ knob: 'radius', reason: '没有找到控件圆角' });
  }
  if (f.pill) observations.push('按钮和输入框多为胶囊形（圆角等于半高），圆角旋钮无法完全表达');

  const reference = f.mutedText ?? f.border;
  if (reference) {
    const role = f.mutedText ? 'text-muted' : 'border';
    const measured = contrastRatio(reference, f.canvas);
    const contrast = Object.keys(baseline.colors.contrast).map(option => {
      const semantic = generateTokens(baseline, { neutral, contrast: option }).semantic[mode];
      return [option, Math.abs(Math.log(contrastRatio(semantic[role], semantic.canvas) / measured))];
    }).sort((a, b) => a[1] - b[1])[0][0];
    const what = f.mutedText ? '次要文字' : '控件边框';
    decide('contrast', contrast, `${what}与背景的对比度约 ${round(measured)}:1`, 'medium');
    if (f.mutedText && measured < 4.5) {
      observations.push(`参考的次要文字对比度只有 ${round(measured)}:1，低于可读标准，生成时会保持在 4.5:1 以上`);
    }
  } else {
    undecided.push({ knob: 'contrast', reason: '没有找到次要文字或控件边框' });
  }

  if (f.motionMs !== null) {
    const motion = nearest(baseline.motion, f.motionMs, option => option.state);
    decide('motion', motion, f.motionMs === 0 ? '没有过渡动画' : `状态过渡约 ${f.motionMs}ms`, 'medium');
  } else {
    undecided.push({ knob: 'motion', reason: '静态画面看不出动效，需要实际操作才能判断' });
  }

  const { typography } = baseline;
  if (mode === 'dark') observations.push('参考默认是深色界面');
  if (f.bodySize !== null && f.bodySize !== typography.size.body) {
    observations.push(`正文 ${f.bodySize}px，基准为 ${typography.size.body}px`);
  }
  if (f.bodyLineHeight !== null && f.bodySize !== null) {
    observations.push(`正文行高 ${f.bodyLineHeight}px（${round(f.bodyLineHeight / f.bodySize, 2)} 倍）`);
  }
  if (f.headingSizes.length) observations.push(`标题字号 ${f.headingSizes.join('、')}px`);
  if (f.fontFamily && !SYSTEM_FONTS.test(f.fontFamily)) {
    observations.push(`使用自定义字体 ${f.fontFamily.split(',')[0].trim()}，基准默认只用系统字体，需要用户决定是否引入`);
  }
  if (f.layering) {
    const { border, fill, shadow } = f.layering;
    if (border > fill * 1.5) observations.push('区域之间主要靠边框分隔');
    else if (fill > border * 1.5) observations.push('区域之间主要靠底色区分，较少用边框');
    if (shadow > 0) observations.push(`有 ${shadow} 处常驻内容使用阴影`);
  }

  // Three-axis structural quantification (spacing / typography / regions).
  const quantification = {
    method: label,
    spacing: {
      commonPx: f.spacing.map(s => (typeof s === 'number' ? s : s.px)).filter(Number.isFinite).slice(0, 6),
      marginX: f.marginX
    },
    typography: {
      bodySize: f.bodySize,
      bodyLineHeight: f.bodyLineHeight,
      headingSizes: f.headingSizes,
      headingToBodyRatio: f.bodySize && f.headingSizes.length
        ? round(f.headingSizes[f.headingSizes.length - 1] / f.bodySize, 2) : null
    },
    modules: {
      controlHeight: f.controlHeight,
      controlRadius: f.controlRadius,
      regions: f.regions
    }
  };

  return {
    kind: 'tasteprint-reference',
    version: 1,
    method: f.method,
    mode,
    knobs,
    undecided,
    knobInput: Object.fromEntries(Object.entries(knobs).map(([name, k]) => [name, k.value])),
    observations,
    quantification,
    features: f
  };
}
