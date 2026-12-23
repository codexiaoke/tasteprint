import { generatePalette } from './palette.js';

export function normalizeKnobs(baseline, input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('旋钮输入必须是 JSON 对象');
  }
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(baseline.defaults, key)) throw new TypeError('未知旋钮：' + key);
  }
  const knobs = { ...baseline.defaults, ...input };
  for (const [key, choices] of Object.entries({
    density: baseline.density, neutral: baseline.colors.neutral,
    contrast: baseline.colors.contrast, motion: baseline.motion
  })) {
    if (typeof knobs[key] !== 'string' || !Object.hasOwn(choices, knobs[key])) {
      throw new TypeError(key + ' 必须为 ' + Object.keys(choices).join('、') + ' 之一');
    }
  }
  if (!Number.isFinite(knobs.radius) || knobs.radius < 0.5 || knobs.radius > 1.5) {
    throw new RangeError('radius 必须是 0.5 到 1.5 之间的数字');
  }
  if (typeof knobs.accent !== 'string' || !/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(knobs.accent)) {
    throw new TypeError('accent 必须是 #RGB 或 #RRGGBB 格式的十六进制颜色');
  }
  knobs.accent = knobs.accent.toUpperCase();
  if (knobs.accent.length === 4) knobs.accent = knobs.accent.replace(/[A-F\d]/g, '$&$&');
  return knobs;
}

export function generateTokens(baseline, input) {
  const knobs = normalizeKnobs(baseline, input);
  const adjustments = [];
  const colors = {};
  const semantic = {};
  for (const mode of ['light', 'dark']) {
    const palette = generatePalette(baseline, knobs, mode);
    adjustments.push(...palette.adjustments);
    colors[mode] = palette.scales;
    semantic[mode] = palette.semantic;
  }
  const { space, height, paddingX, paddingY, denseListFontSize } = baseline.density[knobs.density];
  const { typography, borderWidth, formatVersion, easing } = baseline;
  const pressScale = baseline.pressScale?.[knobs.motion] ?? 1;
  const radius = Object.fromEntries(Object.entries(baseline.radius)
    .map(([size, px]) => [size, size === 'full' ? px : Math.max(0, Math.round(px * knobs.radius))]));
  return {
    meta: { formatVersion, knobs, adjustments },
    base: {
      typography, space, radius, borderWidth,
      motion: baseline.motion[knobs.motion],
      ...(easing ? { easing } : {}),
      pressScale,
      colors
    },
    semantic,
    components: {
      control: { height, paddingX, paddingY },
      denseList: { fontSize: denseListFontSize ?? typography.size.body }
    }
  };
}
