import test from 'node:test';
import assert from 'node:assert/strict';
import { contrastRatio, hexToRgb, oklchToRgb, rgbToHex, rgbToOklch } from '../scripts/lib/color.js';

test('sRGB 三原色的 OKLCH 坐标和往返转换', () => {
  for (const [hex, l, c, h] of [
    ['#FF0000', 0.62796, 0.25768, 29.234],
    ['#00FF00', 0.86644, 0.29483, 142.495],
    ['#0000FF', 0.45201, 0.31321, 264.052]
  ]) {
    const color = rgbToOklch(hexToRgb(hex));
    assert.ok(Math.abs(color.l - l) < 0.00001);
    assert.ok(Math.abs(color.c - c) < 0.00001);
    assert.ok(Math.abs(color.h - h) < 0.001);
    assert.equal(rgbToHex(oklchToRgb(color)), hex);
  }
  for (const hex of ['#FFFFFF', '#000000', '#808080', '#5156B8', '#F5C400', '#00FFFF']) {
    assert.equal(rgbToHex(oklchToRgb(rgbToOklch(hexToRgb(hex)))), hex);
  }
  assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
});

test('超出色域时保留明度、色相，降低彩度，映射到 sRGB 边界', () => {
  for (const h of [0, 30, 95, 160, 220, 310]) {
    const rgb = oklchToRgb({ l: 0.65, c: 0.5, h });
    assert.ok(rgb.every(v => v >= 0 && v <= 1));
    assert.ok(rgb.some(v => v < 0.0001 || v > 0.9999));
    const mapped = rgbToOklch(rgb);
    assert.ok(mapped.c > 0 && mapped.c < 0.5);
    assert.ok(Math.abs(mapped.l - 0.65) < 0.00001);
    assert.ok(Math.abs(mapped.h - h) < 0.001 || Math.abs(mapped.h - h - 360) < 0.001);
  }
});
