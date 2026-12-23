import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateTokens } from '../scripts/lib/tokens.js';
import { inferKnobs, normalizeFeatures, summarizeSnapshot } from '../scripts/lib/reference.js';
import { scanPixels } from '../scripts/lib/scan.js';

const baseline = JSON.parse(readFileSync(new URL('../baseline/tokens.json', import.meta.url)));
const referenceCli = fileURLToPath(new URL('../scripts/reference.mjs', import.meta.url));
const tokensCli = fileURLToPath(new URL('../scripts/tokens.mjs', import.meta.url));

function featuresOf(knobs, mode) {
  const tokens = generateTokens(baseline, knobs);
  const s = tokens.semantic[mode];
  return {
    method: 'measured',
    canvas: s.canvas,
    text: s.text,
    mutedText: s['text-muted'],
    border: s.border,
    separator: s.separator,
    accent: s['accent-solid'],
    controlHeight: tokens.components.control.height.md,
    controlRadius: tokens.base.radius.md,
    motionMs: tokens.base.motion.state,
    greys: [s.canvas, s['surface-subtle'], s.fill, s.separator, s.border, s['text-muted'], s.text]
  };
}

function screenshot(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  const fill = (x0, y0, x1, y1, [r, g, b]) => {
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * width + x) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
      }
    }
  };
  return { img: { width, height, data }, fill };
}

function makeSyntheticScreenshot() {
  const { img, fill } = screenshot(600, 400);
  const { width, height } = img;
  fill(0, 0, width, height, [252, 252, 252]); // #FCFCFC canvas
  fill(0, 0, 128, height, [242, 243, 245]);   // cool sidebar (~21% width)
  fill(128, 0, 130, height, [216, 219, 224]); // separator
  // Primary buttons (32px tall, indigo accent #5156B8 = [81, 86, 184])
  fill(160, 40, 520, 72, [81, 86, 184]);
  fill(160, 88, 520, 120, [81, 86, 184]);
  // Dark text lines (#202020) and muted text (#595959)
  fill(160, 144, 500, 152, [32, 32, 32]);
  fill(160, 168, 500, 176, [89, 89, 89]);
  // Subtle input box (32px tall, bordered)
  fill(160, 200, 520, 232, [238, 238, 238]);
  fill(160, 248, 520, 280, [238, 238, 238]);
  return img;
}

function makeDarkEditorScreenshot() {
  const { img, fill } = screenshot(1000, 600);
  fill(0, 0, 1000, 600, [9, 9, 12]);
  fill(0, 0, 56, 600, [19, 19, 24]);
  fill(680, 0, 1000, 600, [19, 19, 24]);
  fill(56, 0, 59, 600, [33, 33, 38]);
  fill(680, 0, 683, 600, [33, 33, 38]);
  // 紧贴窄工具轨（6.5%）和顶栏（8%）的平坦暖色作品画布、深绿时间轴与低彩度标签。
  fill(65, 48, 620, 300, [201, 134, 84]);
  for (let y = 120; y < 220; y += 2) {
    fill(65, y, 620, y + 1, [188, 125, 75]);
  }
  fill(100, 450, 650, 510, [32, 51, 47]);
  fill(120, 462, 300, 474, [215, 240, 243]);
  fill(120, 480, 300, 492, [117, 141, 134]);
  fill(720, 90, 840, 99, [184, 184, 184]);
  fill(720, 120, 840, 129, [119, 119, 119]);
  // 顶栏和播控按钮合计仅占 0.066%，低于普通候选门槛。
  fill(930, 18, 954, 30, [56, 189, 249]);
  fill(360, 330, 372, 339, [56, 189, 249]);
  return img;
}

test('按旋钮生成的界面，能确定性推回同一组旋钮（深浅色）', () => {
  const cases = [
    {},
    { density: 'compact', radius: 0.5, neutral: 'warm', accent: '#0E8A5F', contrast: 'strong', motion: 'rich' },
    { density: 'comfortable', radius: 1.5, neutral: 'cool', accent: '#D9480F', contrast: 'soft', motion: 'none' },
    { density: 'compact', radius: 1.25, neutral: 'cool', accent: '#F5C400' },
    { radius: 0.75, neutral: 'warm', contrast: 'soft' }
  ];
  for (const input of cases) {
    const expected = generateTokens(baseline, input).meta.knobs;
    for (const mode of ['light', 'dark']) {
      const result = inferKnobs(baseline, featuresOf(input, mode));
      const solid = generateTokens(baseline, input).semantic[mode]['accent-solid'];
      assert.deepEqual(result.knobInput, { ...expected, accent: solid }, `${JSON.stringify(input)} ${mode}`);
      assert.equal(result.mode, mode);
      assert.deepEqual(result.undecided, []);
      assert.equal(result.quantification.method, '测量值');
    }
  }
});

test('截图像素扫描能估算底色、强调色、控件高度和侧栏宽度，并可接入 inferKnobs', () => {
  const img = makeSyntheticScreenshot();
  const scan = scanPixels(img);
  assert.equal(scan.kind, 'tasteprint-scan');
  assert.equal(scan.method, 'estimated');
  assert.equal(scan.canvas, '#FCFCFC');
  assert.equal(scan.accent, '#5156B8');
  assert.equal(scan.controlHeight, 32);
  assert.ok(scan.regions.some(r => r.role === 'sidebar-candidate' && Math.abs(r.width - 128) <= 8));
  assert.deepEqual(scan, scanPixels(img));

  const inferred = inferKnobs(baseline, scan);
  assert.equal(inferred.knobs.density.value, 'standard');
  assert.equal(inferred.knobs.accent.value, '#5156B8');
  assert.match(inferred.knobs.density.evidence, /估算值/);
  assert.equal(inferred.quantification.modules.controlHeight, 32);
});

test('暗色创作软件优先识别小面积实色按钮、中性边框和文字，并定位两侧面板', () => {
  const img = makeDarkEditorScreenshot();
  const scan = scanPixels(img);
  const { accent, border, text, mutedText } = scan;
  assert.deepEqual({ accent, border, text, mutedText }, {
    accent: '#38BDF9', border: '#212126', text: '#B8B8B8', mutedText: '#777777'
  });
  assert.deepEqual(scan.regions.find(r => r.role === 'icon-rail-candidate'),
    { role: 'icon-rail-candidate', width: 56, widthRatio: 0.06 });
  assert.deepEqual(scan.regions.find(r => r.role === 'right-panel-candidate'),
    { role: 'right-panel-candidate', width: 320, widthRatio: 0.32 });
  assert.deepEqual(scan, scanPixels(img));
});

test('截图缺少合适的中性灰时，正文、次要文字和边框各自回退到低彩度颜色', () => {
  const { img, fill } = screenshot(300, 200);
  fill(0, 0, 300, 200, [9, 9, 12]);
  fill(0, 0, 300, 2, [32, 51, 47]);
  fill(30, 30, 120, 42, [215, 240, 243]);
  fill(30, 60, 120, 72, [117, 141, 134]);
  const { text, mutedText, border } = scanPixels(img);
  assert.equal(text, '#D7F0F3');
  assert.equal(mutedText, '#758D86');
  assert.equal(border, '#20332F');
});

test('外围纹理和中央纯色按普通门槛筛选，无界面强调色时仍可回退', () => {
  const { img, fill } = screenshot(600, 400);
  fill(0, 0, 600, 400, [9, 9, 12]);
  fill(200, 160, 212, 172, [250, 125, 10]);
  for (let y = 0; y < 12; y += 2) fill(500, y, 512, y + 1, [30, 200, 80]);
  assert.equal(scanPixels(img).accent, null);
  fill(200, 160, 400, 260, [250, 125, 10]);
  assert.equal(scanPixels(img).accent, '#FA7D0A');
  fill(500, 30, 520, 50, [60, 120, 250]);
  assert.equal(scanPixels(img).accent, '#3C78FA');
});

test('分栏按逻辑宽度判定，同一行内多次跳色不能冒充三行边界', () => {
  const { img, fill } = screenshot(1200, 400);
  fill(0, 0, 1200, 400, [9, 9, 12]);
  for (const x of [96, 240, 800]) {
    for (let i = 0; i < 6; i += 2) fill(x + i, 0, x + i + 1, 150, [100, 100, 100]);
  }
  fill(132, 0, 134, 400, [100, 100, 100]); // 超过总宽的 10%
  const retina = { ...img, devicePixelRatio: 2 };
  assert.deepEqual(scanPixels(retina).regions, []);
  fill(96, 150, 98, 400, [100, 100, 100]);
  fill(800, 150, 802, 400, [100, 100, 100]);
  assert.deepEqual(scanPixels(retina).regions, [
    { role: 'icon-rail-candidate', width: 48, widthRatio: 0.08 },
    { role: 'right-panel-candidate', width: 200, widthRatio: 0.33 }
  ]);
});

test('summarizeSnapshot 过滤代码块配色，并识别无彩色强调时的深色主按钮', () => {
  const snap = {
    kind: 'tasteprint-snapshot',
    version: 1,
    canvas: '#FCFCFB',
    fonts: [{ family: 'system-ui, "PingFang SC", sans-serif', chars: 200, count: 10 }],
    text: [
      { size: 14, weight: 400, lineHeight: 22, color: '#0A0A08', background: '#FCFCFB', heading: false, cjk: true, tracking: 0, link: false, code: false, chars: 150, count: 10 },
      { size: 14, weight: 400, lineHeight: 22, color: '#6B6B65', background: '#FCFCFB', heading: false, cjk: true, tracking: 0, link: false, code: false, chars: 80, count: 8 },
      { size: 13, weight: 400, lineHeight: 20, color: '#C026D3', background: '#F5F5F2', heading: false, cjk: false, tracking: 0, link: false, code: true, chars: 300, count: 20 }
    ],
    controls: [
      { kind: 'button', height: 28, radius: 6, background: '#171714', backgroundAlpha: 1, borderWidth: 0, borderColor: null, color: '#FAFAF8', hasText: true, shadow: false, count: 2 },
      { kind: 'input', height: 28, radius: 6, background: '#FFFFFF', backgroundAlpha: 1, borderWidth: 1, borderColor: '#E5E5E2', color: '#0A0A08', hasText: false, shadow: false, count: 2 }
    ],
    surfaces: [{ tag: 'aside', role: null, radius: 0, background: '#F8F8F6', borderColor: '#E5E5E2', shadow: false, large: true, count: 1 }],
    separators: [{ color: '#E5E5E2', width: 1, count: 6 }],
    transitions: [{ ms: 150, count: 5 }],
    spacing: [{ px: 8, count: 10 }, { px: 16, count: 8 }],
    regions: [{ tag: 'aside', role: null, width: 240, height: 800, widthRatio: 0.19 }]
  };
  const features = summarizeSnapshot(snap);
  assert.equal(features.accent, '#171714');
  assert.equal(features.accentIsNeutral, true);
  assert.equal(features.controlHeight, 28);
  const res = inferKnobs(baseline, features);
  assert.equal(res.knobs.density.value, 'compact');
  assert.equal(res.knobs.accent.value, '#171714');
  assert.ok(res.observations.some(o => o.includes('不用彩色强调色')));
  assert.equal(res.quantification.modules.regions[0].width, 240);

  // Dark-mode light neutral primary button reports 浅色实色, and neon promo surface does not hijack accent.
  const darkSnap = {
    kind: 'tasteprint-snapshot',
    version: 1,
    canvas: '#0F0F0E',
    fonts: [{ family: 'system-ui, sans-serif', chars: 120, count: 5 }],
    text: [
      { size: 14, weight: 400, lineHeight: 22, color: '#FAFAF9', background: '#0F0F0E', heading: false, cjk: true, tracking: 0, link: false, code: false, chars: 120, count: 6 }
    ],
    controls: [
      { kind: 'button', height: 28, radius: 6, background: '#E5E5E4', backgroundAlpha: 1, borderWidth: 0, borderColor: null, color: '#111111', hasText: true, shadow: false, count: 2 }
    ],
    surfaces: [
      { tag: 'div', role: null, radius: 8, background: '#FACC15', borderColor: null, shadow: false, large: false, count: 6 }
    ],
    separators: [{ color: '#27272A', width: 1, count: 4 }],
    transitions: [{ ms: 150, count: 3 }],
    spacing: [{ px: 8, count: 8 }],
    regions: []
  };
  const darkFeat = summarizeSnapshot(darkSnap);
  assert.equal(darkFeat.accent, '#E5E5E4');
  assert.equal(darkFeat.accentIsNeutral, true);
  const darkRes = inferKnobs(baseline, darkFeat);
  assert.match(darkRes.knobs.accent.evidence, /浅色实色/);
  assert.ok(darkRes.observations.some(o => o.includes('无彩色浅色实色')));

  // Linear-style dark page: interactive indigo link/button beats loud neon testimonial card surface.
  const linearLike = {
    ...darkSnap,
    text: [
      ...darkSnap.text,
      { size: 14, weight: 500, lineHeight: 20, color: '#5E6AD2', background: '#0F0F0E', heading: false, cjk: false, tracking: 0, link: true, code: false, chars: 40, count: 3 }
    ],
    controls: [
      { kind: 'button', height: 28, radius: 6, background: '#5E6AD2', backgroundAlpha: 1, borderWidth: 0, borderColor: null, color: '#FFFFFF', hasText: true, shadow: false, count: 1 }
    ]
  };
  assert.equal(summarizeSnapshot(linearLike).accent, '#5E6AD2');
});

const page = {
  kind: 'tasteprint-snapshot', version: 1, canvas: '#F4F7FA',
  text: [], controls: [], fonts: [], surfaces: [], separators: [], transitions: []
};

test('缺少严格灰阶时，Stripe 风格蓝灰正文和次要文字参与旋钮推算', () => {
  const body = { background: page.canvas, size: 14, lineHeight: 22, chars: 120 };
  const text = [
    { ...body, color: '#1A2C44' },
    { ...body, color: '#50617A', chars: 60 },
    { ...body, color: '#0000FF', chars: 300, link: true }
  ];
  const features = summarizeSnapshot({ ...page, text });
  assert.equal(features.text, '#1A2C44');
  assert.equal(features.mutedText, '#50617A');
  assert.deepEqual(features.greys.map(g => g.hex), [page.canvas, '#1A2C44', '#50617A']);
  assert.equal(inferKnobs(baseline, features).knobs.neutral.value, 'cool');
  assert.equal(summarizeSnapshot({ ...page, text: [...text, { ...body, color: '#555555' }] }).text, '#555555');
});

test('只有高彩度文字时，兜底只取对比度足够的非链接正文', () => {
  const body = { background: page.canvas, size: 14, lineHeight: 22, chars: 120 };
  const text = [
    { ...body, color: '#0000FF', link: true },
    { ...body, color: '#FFFF00' },
    { ...body, color: '#000000', code: true },
    { ...body, color: '#AA2255' }
  ];
  const features = summarizeSnapshot({ ...page, text });
  assert.equal(features.text, '#AA2255');
  assert.deepEqual(features.greys.map(g => g.hex), [page.canvas, '#AA2255']);
});

test('控件尺寸优先采样实框控件，仅有小透明按钮时保留原采样', () => {
  const small = { kind: 'button', height: 21, radius: 0, backgroundAlpha: 0, borderWidth: 0, count: 40 };
  const controls = [
    small, { ...small, radius: 11, count: 60 },
    { ...small, height: 32, radius: 6, borderWidth: 1, borderColor: '#DDDDDD', count: 3 }
  ];
  const features = summarizeSnapshot({ ...page, controls });
  assert.equal(features.controlHeight, 32);
  assert.equal(features.controlRadius, 6);
  assert.equal(features.controlSamples, 3);
  assert.equal(features.pill, false);
  const mixed = summarizeSnapshot({ ...page, controls: [
    small,
    { ...small, kind: 'input', count: 1 },
    { ...small, backgroundAlpha: 0.08, count: 1 },
    { ...small, borderWidth: 1, borderColor: '#DDDDDD', count: 1 },
    { ...small, height: 26, count: 1 }
  ] });
  assert.equal(mixed.controlSamples, 4);
  const fallback = summarizeSnapshot({ ...page, controls: [small] });
  assert.equal(fallback.controlHeight, 21);
  assert.equal(fallback.controlSamples, 40);
});

test('缺失数值记为待定，非法输入抛出中文错误', () => {
  const res = inferKnobs(baseline, { canvas: '#FFF', text: '#111', controlHeight: 28 });
  assert.equal(res.knobs.density.value, 'compact');
  assert.deepEqual(res.undecided.map(u => u.knob).sort(), ['accent', 'contrast', 'motion', 'radius']);
  assert.throws(() => normalizeFeatures({ text: '#111' }), /canvas/);
  assert.throws(() => scanPixels({ width: 8, height: 8, data: new Uint8ClampedArray(256) }), /至少 16/);
});

test('CLI 输出采集/扫描脚本，并无缝衔接 tokens.mjs', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-ref-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const col = spawnSync(process.execPath, [referenceCli, '--print-collector'], { encoding: 'utf8' });
  assert.equal(col.status, 0, col.stderr);
  assert.match(col.stdout, /tasteprint-snapshot/);

  const scn = spawnSync(process.execPath, [referenceCli, '--print-scanner'], { encoding: 'utf8' });
  assert.equal(scn.status, 0, scn.stderr);
  assert.match(scn.stdout, /tasteprint-scan/);
  const scanPage = new Function('document', 'return (' + scn.stdout + '\n)');
  for (const img of [makeSyntheticScreenshot(), makeDarkEditorScreenshot()]) {
    const result = scanPage({
      querySelector: () => ({ complete: true, naturalWidth: img.width, naturalHeight: img.height }),
      createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => img }) })
    });
    assert.deepEqual(result, scanPixels(img));
  }

  writeFileSync(join(dir, 'est.json'), JSON.stringify({
    canvas: '#FFFFFF', text: '#111111', mutedText: '#595959', accent: '#2563EB', controlHeight: 28, controlRadius: 6
  }));
  const run = spawnSync(process.execPath, [
    referenceCli, '--input', 'est.json', '--output', 'res.json', '--knobs', 'knobs.json'
  ], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const res = JSON.parse(readFileSync(join(dir, 'res.json'), 'utf8'));
  assert.equal(res.kind, 'tasteprint-reference');

  const css = spawnSync(process.execPath, [tokensCli, '--input', 'knobs.json', '--format', 'css'], {
    cwd: dir, encoding: 'utf8'
  });
  assert.equal(css.status, 0, css.stderr);
  assert.match(css.stdout, /--tp-control-height-md: 28px;/);

  // Explicit --baseline works cleanly.
  const withBase = spawnSync(process.execPath, [
    referenceCli, '--input', 'est.json', '--baseline', fileURLToPath(new URL('../baseline', import.meta.url))
  ], { cwd: dir, encoding: 'utf8' });
  assert.equal(withBase.status, 0, withBase.stderr);
  assert.equal(JSON.parse(withBase.stdout).knobs.density.value, 'compact');
});
