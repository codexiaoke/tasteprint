import assert from 'node:assert/strict';

export const accents = ['#5156B8', '#F5C400', '#FFFF00', '#C0FFFF', '#000000', '#FFFFFF', '#FF0000', '#797979'];
const roles = [
  'canvas', 'surface-subtle', 'fill', 'fill-hover', 'fill-active', 'separator',
  'border', 'border-hover', 'solid', 'solid-hover', 'text-muted', 'text'
];

// 从输出的十六进制独立复算，避免生成器和验收复用同一处实现。
export function ratio(a, b) {
  function luminance(hex) {
    const channels = hex.slice(1).match(/../g).map(pair => {
      const v = Number.parseInt(pair, 16) / 255;
      return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92;
    });
    return 0.05 + channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  const value = luminance(a) / luminance(b);
  return Math.max(value, 1 / value);
}

export function checkPalette(tokens, mode) {
  const scales = tokens.base.colors[mode];
  const semantic = tokens.semantic[mode];
  const surfaces = Object.values(scales).flatMap(steps => steps.slice(0, 2));
  const fills = Object.values(scales).map(steps => steps[2]);
  function check(fg, bg, min) {
    if (ratio(fg, bg) < min) {
      assert.fail(`${JSON.stringify(tokens.meta.knobs)} ${mode} ${fg} 对 ${bg} 未达到 ${min}:1`);
    }
  }

  for (const bg of surfaces) check(semantic['focus-ring'], bg, 3);
  for (const name of ['neutral', 'accent', 'danger', 'success', 'warning']) {
    const steps = scales[name];
    assert.equal(steps.length, 12);
    const prefix = name === 'neutral' ? '' : name + '-';
    const names = name === 'neutral' ? roles : [...roles.slice(0, 10), 'text', 'text-strong'];
    for (const [i, role] of names.entries()) {
      assert.match(steps[i], /^#[A-F0-9]{6}$/);
      assert.equal(semantic[prefix + role], steps[i]);
    }
    for (const bg of surfaces) {
      check(steps[11], bg, 7);
      check(steps[10], bg, 4.5);
    }
    for (const bg of fills) check(steps[10], bg, 4.5);
    const onSolid = semantic[name === 'neutral' ? 'on-solid' : 'on-' + name];
    assert.equal(onSolid, ratio('#FFFFFF', steps[8]) >= ratio('#111111', steps[8]) ? '#FFFFFF' : '#111111');
    check(onSolid, steps[8], 4.5);
    check(onSolid, steps[9], 4.5);
    assert.notEqual(steps[8], steps[9]);
  }
}
