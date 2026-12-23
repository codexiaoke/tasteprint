// Tasteprint screenshot pixel scanner (self-contained browser expression).
// Open a local screenshot image in a browser tab and evaluate this expression.
// Read-only: reads pixels via an offscreen canvas, never modifies page state.
(() => {
  const img = document.querySelector('img');
  if (!img || !img.complete || !img.naturalWidth || !img.naturalHeight) {
    return { error: '当前页面没有加载完成的截图（<img>）。请先在标签页打开截图文件。' };
  }
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  const maxDim = 1600;
  const down = Math.max(1, Math.max(width, height) / maxDim);
  const cw = Math.max(16, Math.round(width / down));
  const ch = Math.max(16, Math.round(height / down));
  const canvasEl = document.createElement('canvas');
  canvasEl.width = cw;
  canvasEl.height = ch;
  const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, cw, ch);
  let data;
  try {
    data = ctx.getImageData(0, 0, cw, ch).data;
  } catch {
    return { error: '浏览器限制读取跨域图片像素，请将截图保存到本地后打开。' };
  }

  const linear = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const toHex = (r, g, b) => '#' + [r, g, b]
    .map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const luminance = ([r, g, b]) => 0.2126 * linear(r / 255) + 0.7152 * linear(g / 255) + 0.0722 * linear(b / 255);
  const ratio = (a, b) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const oklch = ([r0, g0, b0]) => {
    const [r, g, b] = [r0 / 255, g0 / 255, b0 / 255].map(linear);
    const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const l = 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z;
    const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
    const bb = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
    const c = Math.hypot(a, bb);
    return { l, c, h: c < 1e-7 ? 0 : (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360 };
  };
  const pxAt = (x, y) => {
    const i = (y * cw + x) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;

  const step = Math.max(1, Math.floor(Math.min(cw, ch) / 160));
  const buckets = new Map();
  for (let y = 0; y < ch; y += step) {
    for (let x = 0; x < cw; x += step) {
      const rgb = pxAt(x, y);
      const [r, g, b] = rgb;
      const key = `${r >> 3}|${g >> 3}|${b >> 3}`;
      const entry = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0, chromeCount: 0, flatCount: 0 };
      entry.r += r;
      entry.g += g;
      entry.b += b;
      entry.count += 1;
      if (y < ch * 0.07 || y >= ch * 0.88 || x < cw * 0.05 || x >= cw * 0.72) {
        entry.chromeCount++;
      }
      if (x + 1 < cw && y + 1 < ch &&
          dist(rgb, pxAt(x + 1, y)) <= 8 &&
          dist(rgb, pxAt(x, y + 1)) <= 8) {
        entry.flatCount++;
      }
      buckets.set(key, entry);
    }
  }
  const palette = [...buckets.values()].map(e => {
    const rgb = [Math.round(e.r / e.count), Math.round(e.g / e.count), Math.round(e.b / e.count)];
    const lch = oklch(rgb);
    const chromeRatio = e.chromeCount / e.count;
    const flatRatio = e.flatCount / e.count;
    // Stable area order within each tier: UI fills, mixed colors, then content/texture.
    const priority = chromeRatio >= 0.20 && flatRatio >= 0.45 ? 2
      : chromeRatio < 0.10 || flatRatio < 0.10 ? 0 : 1;
    return { hex: toHex(...rgb), rgb, count: e.count, l: lch.l, c: lch.c, priority };
  }).sort((a, b) => b.count - a.count || (a.hex < b.hex ? -1 : 1));

  const canvasEntry = palette[0];
  const isDark = canvasEntry.l < 0.5;
  const greys = palette.filter(p => p.c < 0.04).slice(0, 10);
  const neutrals = palette.filter(p => p.c < 0.022).slice(0, 10);
  const contrast = p => ratio(p.rgb, canvasEntry.rgb);
  const bestText = colors => colors.filter(p => contrast(p) >= 4.5)
    .sort((a, b) => contrast(b) - contrast(a))[0];
  const textEntry = bestText(neutrals) ?? bestText(greys);
  const textRgb = textEntry?.rgb ?? (isDark ? [238, 238, 238] : [26, 26, 26]);
  const text = toHex(...textRgb);
  const strongest = ratio(textRgb, canvasEntry.rgb);
  const findGrey = matches => neutrals.find(matches) ?? greys.find(matches);
  const mutedEntry = findGrey(p => contrast(p) >= 2.2 && contrast(p) < strongest * 0.78);
  const borderEntry = findGrey(p => contrast(p) >= 1.15 && contrast(p) <= 2.6);

  // Chromatic accent candidate (meaningful area, chroma >= 0.06, distinct from canvas).
  const totalSamples = palette.reduce((s, p) => s + p.count, 0);
  const accents = palette.filter(p =>
    p.c >= 0.06 && p.count >= Math.max(2, totalSamples * (p.priority === 2 ? 0.0003 : 0.001)) &&
    contrast(p) >= 1.5
  ).sort((a, b) => b.priority - a.priority);
  const darkSolid = !isDark
    ? greys.find(p => p.l < 0.25 && p.count >= totalSamples * 0.004 && p.hex !== text)
    : greys.find(p => p.l > 0.85 && p.count >= totalSamples * 0.004 && p.hex !== text);

  // Estimate retina scale (macOS screenshots are typically 2x when width >= 2000).
  const estScale = width >= 2000 ? 2 : 1;
  const effectiveScale = estScale / down;
  const cols = [0.2, 0.35, 0.5, 0.65, 0.8].map(f => Math.min(cw - 1, Math.floor(cw * f)));
  const rows = [0.15, 0.3, 0.5, 0.7, 0.85].map(f => Math.min(ch - 1, Math.floor(ch * f)));
  const heights = new Map();
  const gaps = new Map();
  const margins = [];

  for (const x of cols) {
    let runType = null;
    let runStart = 0;
    for (let y = 0; y <= ch; y++) {
      const type = y < ch ? (dist(pxAt(x, y), canvasEntry.rgb) <= 24 ? 'bg' : 'fg') : null;
      if (type !== runType) {
        if (runType !== null) {
          const len = Math.round((y - runStart) / effectiveScale);
          if (runType === 'fg' && len >= 22 && len <= 56) heights.set(len, (heights.get(len) ?? 0) + 1);
          else if (runType === 'bg' && runStart > 0 && y < ch && len >= 4 && len <= 48) {
            const snapped = Math.round(len / 2) * 2;
            gaps.set(snapped, (gaps.get(snapped) ?? 0) + 1);
          }
        }
        runType = type;
        runStart = y;
      }
    }
  }
  for (const y of rows) {
    let left = 0;
    while (left < cw && dist(pxAt(left, y), canvasEntry.rgb) <= 24) left++;
    if (left > 0 && left < cw * 0.4) margins.push(Math.round(left / effectiveScale));
  }
  const sortMap = m => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  const topH = sortMap(heights);
  const logicalWidth = Math.round(width / estScale);
  const regions = [];
  function addRegion(role, minX, maxX, grid = 1) {
    const splits = new Map();
    for (const y of rows) {
      const seen = new Set();
      for (let x = Math.ceil(minX); x <= maxX; x++) {
        if (dist(pxAt(x - 1, y), pxAt(x, y)) >= 16) {
          seen.add(Math.round(x / effectiveScale / grid) * grid);
        }
      }
      for (const split of seen) splits.set(split, (splits.get(split) ?? 0) + 1);
    }
    const [best] = sortMap(splits);
    if (!best || best[1] < 3) return;
    const size = role === 'right-panel-candidate' ? logicalWidth - best[0] : best[0];
    regions.push({ role, width: size, widthRatio: round(size / logicalWidth, 2) });
  }
  addRegion('sidebar-candidate', cw * 0.12, cw * 0.38, 4);
  addRegion('icon-rail-candidate', 40 * effectiveScale, Math.min(96 * effectiveScale, cw * 0.10));
  addRegion('right-panel-candidate', cw * 0.62, cw * 0.86);

  return {
    kind: 'tasteprint-scan',
    version: 1,
    method: 'estimated',
    image: { width, height, scale: estScale, logicalWidth, logicalHeight: Math.round(height / estScale) },
    canvas: canvasEntry.hex,
    text,
    mutedText: mutedEntry ? mutedEntry.hex : null,
    border: borderEntry ? borderEntry.hex : null,
    accent: accents.length ? accents[0].hex : (darkSolid ? darkSolid.hex : null),
    accentIsNeutral: accents.length === 0 && darkSolid !== null,
    controlHeight: topH.length ? topH[0][0] : null,
    greys: greys.map(g => ({ hex: g.hex, weight: g.count })),
    spacing: sortMap(gaps).slice(0, 6).map(([px, count]) => ({ px, count })),
    marginX: margins.length ? margins.sort((a, b) => a - b)[Math.floor(margins.length / 2)] : null,
    regions,
    palette: palette.slice(0, 8).map(p => ({ hex: p.hex, ratio: round(p.count / totalSamples, 3), chroma: round(p.c, 3) }))
  };
})()
