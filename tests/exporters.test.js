import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateTokens } from '../scripts/lib/tokens.js';
import { contrastRatio } from '../scripts/lib/color.js';
import { EXPORTER_FORMATS, exportTokens } from '../scripts/lib/exporters/index.js';
import { toDtcg } from '../scripts/lib/exporters/dtcg.js';
import { toAntdTheme } from '../scripts/lib/exporters/antd.js';
import { toDesignMd } from '../scripts/lib/exporters/design-md.js';

const baseline = JSON.parse(readFileSync(new URL('../baseline/tokens.json', import.meta.url)));
const tokensCli = fileURLToPath(new URL('../scripts/tokens.mjs', import.meta.url));
const compactTokens = generateTokens(baseline, {
  density: 'compact', radius: 0.75, neutral: 'cool', accent: '#171714', contrast: 'standard', motion: 'none'
});

test('W3C DTCG 导出符合 $value / $type 与引用别名规范且确定性一致', () => {
  const dtcg = toDtcg(compactTokens);
  assert.deepEqual(dtcg, toDtcg(compactTokens));
  assert.equal(dtcg.color.light.neutral.$type, 'color');
  assert.equal(dtcg.color.light.neutral['1'].$value, compactTokens.base.colors.light.neutral[0]);
  assert.equal(dtcg.semantic.light.canvas.$value, '{color.light.neutral.1}');
  assert.equal(dtcg.semantic.dark['accent-text'].$value, '{color.dark.accent.11}');
  assert.equal(dtcg.semantic.light['on-accent'].$value, compactTokens.semantic.light['on-accent']);
  assert.equal(dtcg.spacing.$type, 'dimension');
  assert.equal(dtcg.spacing['4'].$value, '12px');
  assert.equal(dtcg.borderRadius.md.$value, '5px');
  assert.equal(dtcg.duration.$type, 'duration');
  assert.equal(dtcg.duration.state.$value, '0ms');
  assert.equal(dtcg.easing.$type, 'cubicBezier');
  assert.deepEqual(dtcg.easing.standard.$value, [0.2, 0, 0, 1]);
  assert.equal(dtcg.interaction.pressScale.$value, 1);
  assert.equal(dtcg.control.height.md.$value, '28px');
});

test('可选 Ant Design 主题导出器输出浅深两套配置、紧凑算法与关闭动效标记', () => {
  const antd = toAntdTheme(compactTokens);
  assert.equal(antd.kind, 'tasteprint-antd-theme');
  assert.equal(antd.compact, true);
  assert.deepEqual(antd.light.algorithms, ['defaultAlgorithm', 'compactAlgorithm']);
  assert.deepEqual(antd.dark.algorithms, ['darkAlgorithm', 'compactAlgorithm']);
  assert.equal(antd.light.token.colorPrimary, compactTokens.semantic.light['accent-solid']);
  assert.equal(antd.dark.token.colorBgBase, compactTokens.semantic.dark.canvas);
  assert.equal(antd.light.token.controlHeight, 28);
  assert.equal(antd.light.token.borderRadius, 5);
  assert.equal(antd.light.token.motion, false);
  assert.equal(antd.light.components.Button.primaryColor, compactTokens.semantic.light['on-accent']);
});

test('Ant Design 深浅主题映射焦点、链接、控件对比度和开关尺寸，并去除默认阴影', () => {
  const antd = toAntdTheme(compactTokens);
  for (const mode of ['light', 'dark']) {
    const s = compactTokens.semantic[mode];
    const { token, components: { Button, Input, Switch, Checkbox } } = antd[mode];
    assert.equal(token.colorTextPlaceholder, s['text-muted']);
    assert.equal(token.colorPrimaryBorder, s['focus-ring']);
    assert.equal(token.colorLink, s['accent-text']);
    assert.equal(token.colorLinkHover, s.text);
    assert.equal(Button.defaultColor, s.text);
    assert.equal(Button.defaultHoverBg, s['fill-hover']);
    assert.equal(Button.defaultHoverBorderColor, s['border-hover']);
    assert.equal(Button.defaultShadow, 'none');
    assert.equal(Button.primaryShadow, 'none');
    assert.equal(Input.activeShadow, 'none');
    assert.equal(Input.errorActiveShadow, 'none');
    assert.equal(Switch.trackHeight, 24);
    assert.equal(Switch.handleSize, 20);
    assert.equal(Switch.handleShadow, 'none');
    assert.equal(Switch.colorTextQuaternary, s.solid);
    assert.equal(Switch.colorTextTertiary, s['solid-hover']);
    assert.equal(Checkbox.colorBorder, s.solid);
    for (const color of [Switch.colorTextQuaternary, Switch.colorTextTertiary, Checkbox.colorBorder]) {
      assert.ok(contrastRatio(color, token.colorBgContainer) >= 3);
    }
  }
});

test('Google DESIGN.md 双层导出包含 YAML 精确数值与中文设计规则', () => {
  const md = toDesignMd(compactTokens, { name: 'Codex 工作台', prefix: 'cx' });
  assert.ok(md.startsWith('---\nname: "Codex 工作台"\n'));
  assert.match(md, /cssPrefix: "cx"/);
  assert.match(md, /heightMd: "28px"/);
  assert.match(md, /easeStandard: "cubic-bezier\(0\.2, 0, 0, 1\)"/);
  assert.match(md, /pressScale: 1/);
  assert.match(md, /`--cx-canvas`/);
  assert.match(md, /## 颜色与对比度/);
  assert.match(md, /## 禁止事项/);
  // YAML quoting safely escapes quotes and newlines, and H1 matches front matter on a single line.
  const quoted = toDesignMd(compactTokens, { name: 'A "B"\nC', prefix: 'cx' });
  assert.match(quoted, /name: "A \\"B\\" C"/);
  assert.match(quoted, /\n# A "B" C\n/);

  // Invalid prefixes are rejected just like CSS/Tailwind exporters.
  for (const bad of ['', '123bad', '-lead', 'a b', 'a\nb']) {
    assert.throws(() => toDesignMd(compactTokens, { prefix: bad }), /变量前缀/);
  }
});

test('tokens.mjs CLI 支持 dtcg、antd、design-md 全部导出格式并拒绝未知格式', t => {
  assert.deepEqual(EXPORTER_FORMATS, ['json', 'css', 'tailwind', 'dtcg', 'antd', 'design-md']);
  assert.throws(() => exportTokens('unknown', compactTokens), /输出格式必须是/);

  const dir = mkdtempSync(join(tmpdir(), 'tp-exp-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'knobs.json'), JSON.stringify({ density: 'compact', accent: '#2563EB' }));

  const dtcgRes = spawnSync(process.execPath, [tokensCli, '--input', 'knobs.json', '--format', 'dtcg'], { cwd: dir, encoding: 'utf8' });
  assert.equal(dtcgRes.status, 0, dtcgRes.stderr);
  assert.equal(JSON.parse(dtcgRes.stdout).control.height.md.$value, '28px');

  const antdRes = spawnSync(process.execPath, [tokensCli, '--input', 'knobs.json', '--format', 'antd'], { cwd: dir, encoding: 'utf8' });
  assert.equal(antdRes.status, 0, antdRes.stderr);
  assert.equal(JSON.parse(antdRes.stdout).compact, true);

  const mdRes = spawnSync(process.execPath, [
    tokensCli, '--input', 'knobs.json', '--format', 'design-md', '--prefix', 'app', '--name', '测试台', '--output', 'DESIGN.md'
  ], { cwd: dir, encoding: 'utf8' });
  assert.equal(mdRes.status, 0, mdRes.stderr);
  const md = readFileSync(join(dir, 'DESIGN.md'), 'utf8');
  assert.match(md, /name: "测试台"/);
  assert.match(md, /--app-accent-solid/);
});
