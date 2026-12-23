import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { generateTokens, normalizeKnobs } from '../scripts/lib/tokens.js';
import { rgbToOklch, hexToRgb } from '../scripts/lib/color.js';

const baseline = JSON.parse(readFileSync(new URL('../baseline/tokens.json', import.meta.url)));
const generate = knobs => generateTokens(baseline, knobs);
const densities = ['compact', 'standard', 'comfortable'];
const neutrals = ['cool', 'neutral', 'warm'];
const contrasts = ['soft', 'standard', 'strong'];
const motions = ['none', 'restrained', 'rich'];
const accents = ['#5156B8', '#F5C400', '#FFFF00', '#C0FFFF', '#000000', '#FFFFFF', '#FF0000', '#797979'];
const modes = ['light', 'dark'];
const roles = [
  'canvas', 'surface-subtle', 'fill', 'fill-hover', 'fill-active', 'separator',
  'border', 'border-hover', 'solid', 'solid-hover', 'text-muted', 'text'
];

// 从输出的十六进制独立复算，避免生成器和验收复用同一处实现。
function ratio(a, b) {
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

function checkPalette(tokens, mode) {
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

test('六个旋钮 1944 组 × 深浅两种模式，校验五套色阶、语义角色和对比度', () => {
  let count = 0;
  for (const density of densities)
    for (const radius of [0.5, 1, 1.5])
      for (const neutral of neutrals)
        for (const contrast of contrasts)
          for (const motion of motions)
            for (const accent of accents) {
              const tokens = generate({ density, radius, neutral, contrast, motion, accent });
              for (const mode of modes) checkPalette(tokens, mode);
              count++;
            }
  assert.equal(count, 1944);
});

test('默认值、确定性、相同输入不受旋钮键顺序影响', () => {
  const defaults = generate();
  assert.equal(defaults.meta.formatVersion, 1);
  assert.deepEqual(defaults.meta.knobs, baseline.defaults);
  assert.deepEqual(defaults.meta.adjustments, []);
  assert.deepEqual(Object.values(defaults.base.space), [4, 8, 12, 16, 20, 24, 32, 48]);
  assert.deepEqual(Object.values(defaults.base.typography.size), [12, 14, 16, 20, 24, 36]);
  assert.deepEqual(defaults.base.typography.weight, { body: 400, action: 500, heading: 600 });
  assert.deepEqual(defaults.base.typography.lineHeight, { body: 20, cjk: 22 });
  const input = Object.freeze({ radius: 0.75, accent: '#abc' });
  const first = JSON.stringify(generate(input));
  assert.equal(first, JSON.stringify(generate(input)));
  assert.equal(first, JSON.stringify(generate({ accent: '#AABBCC', radius: 0.75 })));
});

test('密度联动间距、控件和密集列表，正文不变，尺寸对齐网格，圆角倍率取整', () => {
  for (const [index, density] of densities.entries()) {
    for (const radius of [0.5, 0.75, 1, 1.25, 1.5]) {
      const { base, components: { control, denseList } } = generate({ density, radius });
      assert.deepEqual(Object.values(control.height), [24, 28, 32].map(v => v + index * 4));
      assert.equal(control.paddingX, 8 + index * 4);
      assert.equal(control.paddingY, 2 + index * 2);
      assert.equal(base.space[4], 12 + index * 4);
      assert.equal(base.typography.size.body, 14);
      assert.equal(denseList.fontSize, density === 'compact' ? 13 : 14);
      assert.equal(base.borderWidth, 1);
      for (const px of [...Object.values(control.height), control.paddingX, control.paddingY,
        ...Object.values(base.space), ...Object.values(base.typography.lineHeight)]) {
        assert.ok(Number.isInteger(px) && px > 0 && px % 2 === 0);
      }
      assert.deepEqual(base.radius, {
        sm: Math.round(4 * radius),
        md: Math.round(6 * radius),
        lg: Math.round(8 * radius),
        xl: Math.round(12 * radius),
        full: 9999
      });
    }
  }
  assert.deepEqual(motions.map(motion => Object.values(generate({ motion }).base.motion)),
    [[0, 0], [150, 200], [200, 280]]);
});

test('按需调整第 9 阶（文字不达标或极深/极浅无彩色反色），记录模式、原值、结果与原因', () => {
  for (const accent of [...accents, '#171714']) {
    const { meta, semantic } = generate({ accent });
    for (const mode of modes) {
      const solid = semantic[mode]['accent-solid'];
      const changes = meta.adjustments.filter(change => change.mode === mode && change.palette === 'accent');
      const isDarkAchromaticInDark = (accent === '#000000' || accent === '#171714') && mode === 'dark';
      const isLightAchromaticInLight = accent === '#FFFFFF' && mode === 'light';
      if (accent === '#797979') {
        assert.notEqual(solid, accent);
        assert.equal(changes.length, 1);
        assert.equal(changes[0].step, 9);
        assert.equal(changes[0].from, accent);
        assert.equal(changes[0].to, solid);
        assert.match(changes[0].reason, /明度/);
      } else if (isDarkAchromaticInDark || isLightAchromaticInLight) {
        assert.notEqual(solid, accent);
        assert.ok(ratio(solid, semantic[mode].canvas) >= 7, `${accent} in ${mode} 反转后应与画布清晰区分`);
        assert.equal(changes.length, 1);
        assert.equal(changes[0].step, 9);
        assert.equal(changes[0].from, accent);
        assert.equal(changes[0].to, solid);
        assert.match(changes[0].reason, /反转/);
      } else {
        assert.equal(solid, accent);
        assert.deepEqual(changes, []);
      }
    }
  }
});

test('灰阶倾向保持明度结构，文字和边框随对比度变化，状态色不跟随强调色', () => {
  const lightness = hex => rgbToOklch(hexToRgb(hex)).l;
  for (const mode of modes) {
    const scales = neutrals.map(neutral => generate({ neutral }).base.colors[mode].neutral);
    for (const [i, hex] of scales[1].entries()) {
      for (const tinted of [scales[0][i], scales[2][i]]) {
        assert.ok(Math.abs(lightness(hex) - lightness(tinted)) < 0.005);
      }
    }
    assert.notDeepEqual(scales[0], scales[2]);
    const variants = contrasts.map(contrast => generate({ contrast }).base.colors[mode]);
    for (const i of [5, 6, 7, 10, 11]) {
      const [soft, standard, strong] = variants.map(v => lightness(v.neutral[i]));
      assert.ok(mode === 'light' ? soft > standard && standard > strong : soft < standard && standard < strong);
    }
    for (const name of ['danger', 'success', 'warning']) {
      assert.deepEqual(variants[1][name], generate({ accent: '#F00' }).base.colors[mode][name]);
    }
  }
});

test('非法旋钮、非对象、未知字段均给出中文错误', () => {
  for (const input of [null, [], 2, 'cool', { extra: 1 }, { density: 'dense' }, { radius: 0.49 },
    { radius: 1.51 }, { radius: '1' }, { radius: NaN }, { neutral: 'toString' }, { accent: '#1234' },
    { accent: 123 }, { accent: '#gggggg' }, { accent: '123456' }, { contrast: null }, { motion: false }]) {
    assert.throws(() => normalizeKnobs(baseline, input), /[\u4e00-\u9fff]/);
  }
});

test('纯函数模块不使用宿主 API', () => {
  const dir = new URL('../scripts/lib/', import.meta.url);
  for (const file of readdirSync(dir, { recursive: true })) {
    if (!/\.m?js$/.test(file)) continue;
    assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8'), /node:|\b(process|fs|window|document)\b/);
  }
});
