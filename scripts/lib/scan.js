// Pure pixel-buffer scanner for screenshot-only estimation (no DOM/Node dependencies).
import { contrastRatio, rgbToHex, rgbToOklch } from './color.js';

const toHex = (r, g, b) => rgbToHex([r / 255, g / 255, b / 255]);
const colorDist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const round = (v, digits = 1) => Math.round(v * 10 ** digits) / 10 ** digits;

function pixelAt(data, width, x, y) {
  const i = (y * width + x) * 4;
  return [data[i], data[i + 1], data[i + 2]];
}

// Quantize sampled pixels into deterministic buckets to extract canvas, greys, text, and accent.
function sampleColors(data, width, height, step) {
  const buckets = new Map();
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const [r, g, b] = pixelAt(data, width, x, y);
      const key = `${r >> 3}|${g >> 3}|${b >> 3}`;
      const entry = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
      entry.r += r;
      entry.g += g;
      entry.b += b;
      entry.count += 1;
      buckets.set(key, entry);
    }
  }
  return [...buckets.values()]
    .map(e => {
      const r = Math.round(e.r / e.count);
      const g = Math.round(e.g / e.count);
      const b = Math.round(e.b / e.count);
      const hex = toHex(r, g, b);
      const lch = rgbToOklch([r / 255, g / 255, b / 255]);
      return { hex, rgb: [r, g, b], count: e.count, l: lch.l, c: lch.c, h: lch.h };
    })
    .sort((a, b) => b.count - a.count || (a.hex < b.hex ? -1 : 1));
}

// Scan vertical/horizontal color transitions to estimate margins, regions, and control heights.
function scanBands(data, width, height, canvasRgb, scale) {
  const threshold = 24;
  const cols = [0.2, 0.35, 0.5, 0.65, 0.8].map(f => Math.min(width - 1, Math.floor(width * f)));
  const rows = [0.15, 0.3, 0.5, 0.7, 0.85].map(f => Math.min(height - 1, Math.floor(height * f)));

  const controlHeights = new Map();
  const gaps = new Map();
  const margins = [];

  for (const x of cols) {
    let runType = null; // 'bg' | 'fg'
    let runStart = 0;
    for (let y = 0; y <= height; y++) {
      const type = y < height
        ? (colorDist(pixelAt(data, width, x, y), canvasRgb) <= threshold ? 'bg' : 'fg')
        : null;
      if (type !== runType) {
        if (runType !== null) {
          const len = Math.round((y - runStart) / scale);
          if (runType === 'fg' && len >= 22 && len <= 56) {
            controlHeights.set(len, (controlHeights.get(len) ?? 0) + 1);
          } else if (runType === 'bg' && runStart > 0 && y < height && len >= 4 && len <= 48) {
            const snapped = Math.round(len / 2) * 2;
            gaps.set(snapped, (gaps.get(snapped) ?? 0) + 1);
          }
        }
        runType = type;
        runStart = y;
      }
    }
  }

  // Horizontal scan for left/right margins and sidebar split boundary.
  const splits = new Map();
  for (const y of rows) {
    let left = 0;
    while (left < width && colorDist(pixelAt(data, width, left, y), canvasRgb) <= threshold) left++;
    if (left > 0 && left < width * 0.4) margins.push(Math.round(left / scale));

    // Detect persistent vertical edge/fill boundary in 12%~38% width range (sidebar candidate).
    const minX = Math.floor(width * 0.12);
    const maxX = Math.floor(width * 0.38);
    for (let x = minX; x < maxX; x++) {
      const a = pixelAt(data, width, x, y);
      const b = pixelAt(data, width, x + 1, y);
      if (colorDist(a, b) >= 16) {
        const bucket = Math.round((x / scale) / 4) * 4;
        splits.set(bucket, (splits.get(bucket) ?? 0) + 1);
      }
    }
  }

  const pickTop = map => [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]);

  const topHeights = pickTop(controlHeights);
  const topGaps = pickTop(gaps).slice(0, 6).map(([px, count]) => ({ px, count }));
  const topSplits = pickTop(splits);
  const sidebarWidth = topSplits.length && topSplits[0][1] >= 3 ? topSplits[0][0] : null;
  const marginX = margins.length ? margins.sort((a, b) => a - b)[Math.floor(margins.length / 2)] : null;

  return {
    controlHeight: topHeights.length ? topHeights[0][0] : null,
    gaps: topGaps,
    marginX,
    sidebarWidth
  };
}

/**
 * Scan raw RGBA pixels from a screenshot and produce normalized estimated features.
 * Pure & deterministic: works in Node (tests) and browser (canvas ImageData).
 */
export function scanPixels({ width, height, data, devicePixelRatio = 1 }) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16) {
    throw new RangeError('截图宽高必须是至少 16 像素的整数');
  }
  if (!data || data.length < width * height * 4) {
    throw new TypeError('截图像素数据不完整');
  }
  const scale = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const step = Math.max(1, Math.floor(Math.min(width, height) / 160));
  const palette = sampleColors(data, width, height, step);
  const canvasEntry = palette[0];
  const canvas = canvasEntry.hex;
  const isDark = canvasEntry.l < 0.5;

  // Greys (low chroma) sorted by area weight.
  const greys = palette.filter(p => p.c < 0.04).slice(0, 10);
  const textCandidates = greys.filter(p => contrastRatio(p.hex, canvas) >= 4.5);
  const text = textCandidates.length
    ? textCandidates.sort((a, b) => contrastRatio(b.hex, canvas) - contrastRatio(a.hex, canvas))[0].hex
    : (isDark ? '#EEEEEE' : '#1A1A1A');

  const strongest = contrastRatio(text, canvas);
  const mutedEntry = greys.find(p => {
    const ratio = contrastRatio(p.hex, canvas);
    return ratio >= 2.2 && ratio < strongest * 0.78;
  });
  const borderEntry = greys.find(p => {
    const ratio = contrastRatio(p.hex, canvas);
    return ratio >= 1.15 && ratio <= 2.6 && p.hex !== canvas;
  });

  // Chromatic accent candidate (meaningful area, chroma >= 0.06, distinct from canvas).
  const totalSamples = palette.reduce((s, p) => s + p.count, 0);
  const accents = palette.filter(p =>
    p.c >= 0.06 && contrastRatio(p.hex, canvas) >= 1.5 && p.count >= Math.max(2, totalSamples * 0.001)
  );
  const darkSolid = !isDark
    ? greys.find(p => p.l < 0.25 && p.count >= totalSamples * 0.004 && p.hex !== text)
    : greys.find(p => p.l > 0.85 && p.count >= totalSamples * 0.004 && p.hex !== text);

  const accent = accents.length ? accents[0].hex : (darkSolid ? darkSolid.hex : null);
  const accentIsNeutral = accents.length === 0 && darkSolid !== null;

  const bands = scanBands(data, width, height, canvasEntry.rgb, scale);
  const logicalWidth = Math.round(width / scale);
  const logicalHeight = Math.round(height / scale);
  const regions = [];
  if (bands.sidebarWidth) {
    regions.push({
      role: 'sidebar-candidate',
      width: bands.sidebarWidth,
      widthRatio: round(bands.sidebarWidth / logicalWidth, 2)
    });
  }

  return {
    kind: 'tasteprint-scan',
    version: 1,
    method: 'estimated',
    image: { width, height, scale, logicalWidth, logicalHeight },
    canvas,
    text,
    mutedText: mutedEntry ? mutedEntry.hex : null,
    border: borderEntry ? borderEntry.hex : null,
    accent,
    accentIsNeutral,
    controlHeight: bands.controlHeight,
    greys: greys.map(g => ({ hex: g.hex, weight: g.count })),
    spacing: bands.gaps,
    marginX: bands.marginX,
    regions,
    palette: palette.slice(0, 8).map(p => ({
      hex: p.hex,
      ratio: round(p.count / totalSamples, 3),
      chroma: round(p.c, 3)
    }))
  };
}
