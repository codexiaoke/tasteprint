// Pure generator for the preview bar's orthogonal token map.
// Uses generateTokens directly so every live preview toggle matches tokens.mjs bit-for-bit.
import { generateTokens, normalizeKnobs } from './tokens.js';

const PREFIX = /^[a-zA-Z][a-zA-Z0-9_-]*$/;
const RADII = [0.5, 0.75, 1, 1.25, 1.5];
const DENSITIES = ['compact', 'standard', 'comfortable'];
const NEUTRALS = ['cool', 'neutral', 'warm'];
const CONTRASTS = ['soft', 'standard', 'strong'];
const MOTIONS = ['none', 'restrained', 'rich'];
const DATA_SLOT = '/*__TASTEPRINT_DATA__*/null';

function validatePrefix(prefix) {
  if (typeof prefix !== 'string' || !PREFIX.test(prefix)) {
    throw new TypeError('变量前缀必须以字母开头，只包含字母、数字和连字符');
  }
  return prefix;
}

function densityVars(tokens, p) {
  const vars = {};
  for (const [step, px] of Object.entries(tokens.base.space)) vars[`--${p}-space-${step}`] = `${px}px`;
  for (const [size, px] of Object.entries(tokens.components.control.height)) {
    vars[`--${p}-control-height-${size}`] = `${px}px`;
  }
  vars[`--${p}-control-height`] = `var(--${p}-control-height-md)`;
  vars[`--${p}-control-padding-x`] = `${tokens.components.control.paddingX}px`;
  vars[`--${p}-control-padding-y`] = `${tokens.components.control.paddingY}px`;
  vars[`--${p}-dense-list-font-size`] = `${tokens.components.denseList.fontSize}px`;
  return vars;
}

function radiusVars(tokens, p) {
  const vars = {};
  for (const [size, px] of Object.entries(tokens.base.radius)) vars[`--${p}-radius-${size}`] = `${px}px`;
  return vars;
}

function motionVars(tokens, p) {
  return {
    [`--${p}-duration-state`]: `${tokens.base.motion.state}ms`,
    [`--${p}-duration-overlay`]: `${tokens.base.motion.overlay}ms`,
    [`--${p}-press-scale`]: String(tokens.base.pressScale ?? 1)
  };
}

function semanticVars(tokens, mode, p) {
  const vars = {};
  for (const [role, value] of Object.entries(tokens.semantic[mode])) {
    vars[`--${p}-${role}`] = value;
  }
  return vars;
}

export function buildPreviewData(baseline, input = {}, { prefix = 'tp', mode = 'light' } = {}) {
  const p = validatePrefix(prefix);
  if (mode !== 'light' && mode !== 'dark') {
    throw new TypeError('mode 必须为 light 或 dark');
  }
  const knobs = normalizeKnobs(baseline, input);
  const radii = RADII.includes(knobs.radius) ? RADII : [...RADII, knobs.radius].sort((a, b) => a - b);

  const density = {};
  for (const d of DENSITIES) {
    density[d] = densityVars(generateTokens(baseline, { ...knobs, density: d }), p);
  }
  const radius = {};
  for (const r of radii) {
    radius[String(r)] = radiusVars(generateTokens(baseline, { ...knobs, radius: r }), p);
  }
  const motion = {};
  for (const m of MOTIONS) {
    motion[m] = motionVars(generateTokens(baseline, { ...knobs, motion: m }), p);
  }
  const palette = {};
  for (const n of NEUTRALS) {
    for (const c of CONTRASTS) {
      const tokens = generateTokens(baseline, { ...knobs, neutral: n, contrast: c });
      palette[`${n}|${c}|light`] = semanticVars(tokens, 'light', p);
      palette[`${n}|${c}|dark`] = semanticVars(tokens, 'dark', p);
    }
  }

  const initial = { ...knobs, mode, dataState: 'normal' };
  const initialSig = JSON.stringify([
    knobs.density, knobs.radius, knobs.neutral, knobs.accent, knobs.contrast, knobs.motion, mode
  ]);

  return {
    kind: 'tasteprint-preview-data',
    version: 1,
    prefix: p,
    radii,
    initialSig,
    initial,
    maps: { density, radius, motion, palette }
  };
}

export function injectPreviewData(templateSource, baseline, input = {}, options = {}) {
  if (typeof templateSource !== 'string' || !templateSource.includes(DATA_SLOT)) {
    throw new TypeError('小调参条模板缺少数据占位符');
  }
  const data = buildPreviewData(baseline, input, options);
  const json = JSON.stringify(data).replace(/<\//g, '<\\/');
  return templateSource.replace(DATA_SLOT, () => json);
}
