import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateTokens } from '../scripts/lib/tokens.js';
import { buildPreviewData, injectPreviewData } from '../scripts/lib/preview.js';

const baseline = JSON.parse(readFileSync(new URL('../baseline/tokens.json', import.meta.url)));
const template = readFileSync(new URL('../scripts/page/preview-bar.js', import.meta.url), 'utf8');
const cli = fileURLToPath(new URL('../scripts/preview-bar.mjs', import.meta.url));

test('小调参条的各档变量与 generateTokens 计算结果完全一致', () => {
  const input = { density: 'compact', radius: 0.75, neutral: 'cool', accent: '#171714', contrast: 'standard', motion: 'restrained' };
  const data = buildPreviewData(baseline, input, { prefix: 'my', mode: 'dark' });
  assert.equal(data.prefix, 'my');
  assert.equal(data.initial.mode, 'dark');

  for (const density of ['compact', 'standard', 'comfortable']) {
    const expected = generateTokens(baseline, { ...input, density });
    assert.equal(data.maps.density[density]['--my-control-height-md'], `${expected.components.control.height.md}px`);
    assert.equal(data.maps.density[density]['--my-space-4'], `${expected.base.space['4']}px`);
  }
  for (const radius of [0.5, 0.75, 1, 1.25, 1.5]) {
    const expected = generateTokens(baseline, { ...input, radius });
    assert.equal(data.maps.radius[String(radius)]['--my-radius-md'], `${expected.base.radius.md}px`);
  }
  for (const neutral of ['cool', 'neutral', 'warm']) {
    for (const contrast of ['soft', 'standard', 'strong']) {
      const expected = generateTokens(baseline, { ...input, neutral, contrast });
      for (const mode of ['light', 'dark']) {
        const map = data.maps.palette[`${neutral}|${contrast}|${mode}`];
        for (const [role, hex] of Object.entries(expected.semantic[mode])) {
          assert.equal(map[`--my-${role}`], hex, `${neutral}|${contrast}|${mode} ${role}`);
        }
      }
    }
  }
});

test('生成的 preview-bar.js 语法合法、确定性一致且 CLI 正常输出', t => {
  const s1 = injectPreviewData(template, baseline, { density: 'compact' }, { prefix: 'tp' });
  const s2 = injectPreviewData(template, baseline, { density: 'compact' }, { prefix: 'tp' });
  assert.equal(s1, s2);
  assert.doesNotThrow(() => new Function(s1));
  assert.match(s1, /data-tasteprint-preview-bar/);
  assert.match(s1, /attachShadow/);
  assert.match(s1, /复制设定/);
  assert.match(s1, /prefers-reduced-motion: reduce/);
  assert.match(s1, /移到左下角/);
  assert.match(s1, /<svg /);
  assert.doesNotMatch(s1, /⇄/);
  assert.match(s1, /initialSig/);
  assert.match(s1, /tasteprint:change/);
  assert.match(s1, /syncGroup/);
  assert.match(s1, /removeProperty/);

  // Regenerating preview data with new initial knobs changes initialSig so stale localStorage resets.
  const dA = buildPreviewData(baseline, { radius: 1.25 }, { prefix: 'tp', mode: 'light' });
  const dB = buildPreviewData(baseline, { radius: 0.75 }, { prefix: 'tp', mode: 'light' });
  assert.notEqual(dA.initialSig, dB.initialSig);

  // Motion map includes press-scale matching each motion preset.
  assert.equal(dA.maps.motion.none['--tp-press-scale'], '1');
  assert.equal(dA.maps.motion.restrained['--tp-press-scale'], '0.98');
  assert.equal(dA.maps.motion.rich['--tp-press-scale'], '0.96');

  const dir = mkdtempSync(join(tmpdir(), 'tp-bar-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'knobs.json'), '{"density":"compact","accent":"#0E8A5F"}');
  const res = spawnSync(process.execPath, [cli, '--input', 'knobs.json', '--output', 'bar.js', '--mode', 'dark'], {
    cwd: dir, encoding: 'utf8'
  });
  assert.equal(res.status, 0, res.stderr);
  const out = readFileSync(join(dir, 'bar.js'), 'utf8');
  assert.match(out, /#0E8A5F/);

  // Prefix with underscore matches styles.js rules.
  const under = buildPreviewData(baseline, {}, { prefix: 'my_app' });
  assert.equal(under.prefix, 'my_app');
  assert.ok(under.maps.density.standard['--my_app-control-height-md']);
});
