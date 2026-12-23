import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BUILTIN_BASELINES, DEFAULT_BASELINE_ID, findBuiltinBaseline, recommendBaseline
} from '../scripts/lib/baselines.js';
import { resolveBaselineDir, resolveBaselineTokensPath } from '../scripts/resolve-baseline.mjs';
import { generateTokens } from '../scripts/lib/tokens.js';
import { inferKnobs } from '../scripts/lib/reference.js';
import { injectPreviewData } from '../scripts/lib/preview.js';
import { accents, checkPalette } from './check-palette.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const ids = ['productivity', 'editorial', 'consumer-calm', 'console-dense'];
const baselines = Object.fromEntries(ids.map(id => {
  const dir = id === 'productivity' ? 'baseline' : 'baselines/' + id;
  return [id, JSON.parse(readFileSync(join(root, dir, 'tokens.json'), 'utf8'))];
}));

test('内置基准只读，默认和大小写变体都从技能根目录解析', () => {
  assert.equal(DEFAULT_BASELINE_ID, 'productivity');
  assert.deepEqual(BUILTIN_BASELINES.map(item => item.id), ids);
  assert.ok(Object.isFrozen(BUILTIN_BASELINES));
  for (const item of BUILTIN_BASELINES) {
    assert.ok([item, item.bestFor, item.keywords].every(Object.isFrozen));
    assert.equal(findBuiltinBaseline(item.id.toUpperCase()), item);
    assert.equal(resolveBaselineTokensPath(item.id.toUpperCase()), join(root, item.dir, 'tokens.json'));
  }
  assert.equal(findBuiltinBaseline('missing'), null);
  for (const spec of [undefined, '', '  ', 'productivity']) {
    assert.equal(resolveBaselineDir(spec), join(root, 'baseline'));
  }
  assert.equal(resolveBaselineDir('./editorial'), join(process.cwd(), 'editorial'));
});

test('三套新增基准保留各自的默认旋钮、正文、圆角与响应时长', () => {
  const { editorial, 'consumer-calm': calm, 'console-dense': dense } = baselines;
  assert.deepEqual(editorial.defaults, {
    density: 'comfortable', radius: 0.75, neutral: 'warm', accent: '#2D6A4F', contrast: 'standard', motion: 'restrained'
  });
  assert.equal(editorial.typography.size.body, 15);
  assert.deepEqual(editorial.typography.lineHeight, { body: 24, cjk: 26 });
  assert.deepEqual(calm.defaults, {
    density: 'comfortable', radius: 1.25, neutral: 'cool', accent: '#0B74DE', contrast: 'standard', motion: 'rich'
  });
  assert.deepEqual(calm.radius, { sm: 6, md: 8, lg: 12, xl: 16, full: 9999 });
  assert.equal(calm.easing.enter, 'cubic-bezier(0.22, 1, 0.36, 1)');
  assert.deepEqual(dense.defaults, {
    density: 'compact', radius: 0.75, neutral: 'cool', accent: '#2563EB', contrast: 'strong', motion: 'restrained'
  });
  const { components, base } = generateTokens(dense);
  assert.equal(components.denseList.fontSize, 13);
  assert.equal(components.control.height.md, 28);
  assert.deepEqual(base.motion, { state: 120, overlay: 180 });
  assert.deepEqual(dense.motion.rich, { state: 160, overlay: 220 });
});

const paletteAccents = [...new Set([...accents, ...Object.values(baselines).map(b => b.defaults.accent)])];
for (const [id, baseline] of Object.entries(baselines)) {
  test(`${id} 深浅色 × 密度 × 冷暖 × 对比度 × ${paletteAccents.length} 种强调色满足对比度、网格和确定性`, () => {
    assert.equal(baseline.formatVersion, 1);
    assert.deepEqual(baseline.roles, baselines.productivity.roles);
    assert.deepEqual(generateTokens(baseline).meta.knobs, baseline.defaults);
    for (const density of ['compact', 'standard', 'comfortable'])
      for (const neutral of ['cool', 'neutral', 'warm'])
        for (const contrast of ['soft', 'standard', 'strong'])
          for (const accent of paletteAccents) {
            const input = { density, neutral, contrast, accent };
            const tokens = generateTokens(baseline, input);
            assert.deepEqual(tokens, generateTokens(baseline, input));
            for (const mode of ['light', 'dark']) checkPalette(tokens, mode);
            const { base, components: { control } } = tokens;
            for (const px of [...Object.values(base.space), ...Object.values(base.typography.lineHeight),
              ...Object.values(control.height), control.paddingX, control.paddingY]) {
              assert.ok(Number.isInteger(px) && px > 0 && px % 2 === 0);
            }
          }
  });
}

test('推荐按中英文场景匹配，不重复计分，空输入和无匹配回退生产力基准', () => {
  for (const [id, queries] of Object.entries({
    editorial: ['团队知识库', '阅读笔记与读书摘录', '长文写作工作台', 'Reading notes'],
    'consumer-calm': ['个人订阅管理', '日历', '习惯打卡', 'Subscription calendar'],
    'console-dense': ['运维', '日志监控', '多列数据控制台', 'CI/CD Pipeline', 'API 与 SQL 工作台'],
    productivity: ['团队任务管理', '协作看板', 'Team tasks']
  })) {
    for (const query of queries) {
      const result = recommendBaseline(query);
      assert.equal(result.id, id, query);
      assert.ok(result.matchedKeywords.length > 0);
      assert.equal(result.candidates[0].id, id);
      assert.deepEqual(result, recommendBaseline(query));
    }
  }
  assert.deepEqual(recommendBaseline('API API'), recommendBaseline('api'));
  for (const query of [undefined, '', '   ', '做一个页面', 'rapid']) {
    const result = recommendBaseline(query);
    assert.equal(result.id, 'productivity');
    assert.deepEqual(result.matchedKeywords, []);
    assert.match(result.reason, /默认/);
  }
});

function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'tp-baselines-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

function run(cwd, name, ...args) {
  return spawnSync(process.execPath, [join(root, 'scripts', name + '.mjs'), ...args], { cwd, encoding: 'utf8' });
}

function output(cwd, name, ...args) {
  const result = run(cwd, name, ...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('基准命令列出绝对路径，推荐结果可直接定位参数和原则文件', t => {
  const cwd = workspace(t);
  const list = JSON.parse(output(cwd, 'baselines', 'list'));
  assert.deepEqual(list.map(b => b.id), ids);
  for (const item of list) {
    const meta = findBuiltinBaseline(item.id);
    assert.equal(item.dir, join(root, meta.dir));
    assert.equal(item.tokensPath, join(item.dir, 'tokens.json'));
    assert.equal(item.principlesPath, join(item.dir, 'principles.md'));
    assert.ok(readFileSync(item.principlesPath, 'utf8').includes(item.name));
    assert.deepEqual(item.bestFor, meta.bestFor);
    assert.equal(item.summary, meta.summary);
    assert.equal(item.defaultMode, item.id === 'console-dense' ? 'dark' : 'light');
  }
  const rec = JSON.parse(output(cwd, 'baselines', 'recommend', '--query', '日志监控'));
  assert.equal(rec.id, 'console-dense');
  assert.equal(rec.tokensPath, list[3].tokensPath);
  assert.equal(rec.principlesPath, list[3].principlesPath);
  assert.equal(JSON.parse(output(cwd, 'baselines', 'recommend')).id, 'productivity');
});

const reference = { canvas: '#FFFFFF', text: '#222222', bodySize: 14, controlRadius: 6, motionMs: 160 };
const template = readFileSync(join(root, 'scripts/page/preview-bar.js'), 'utf8');
const commands = {
  tokens: [], 'preview-bar': [], reference: ['--input', 'ref.json'], taste: ['resolve', '--home', 'home']
};

test('四个命令使用内置名和自定义目录中的实际参数，省略基准等同于 productivity', t => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'ref.json'), JSON.stringify(reference));
  const custom = structuredClone(baselines.editorial);
  custom.defaults.accent = '#A83275';
  custom.radius.md = 10;
  const dir = join(cwd, '自定义');
  mkdirSync(dir);
  writeFileSync(join(dir, 'tokens.json'), JSON.stringify(custom));

  for (const [spec, baseline] of Object.entries({ ...baselines, 自定义: custom, [dir]: custom })) {
    const args = ['--baseline', spec];
    const mode = spec === 'console-dense' ? 'dark' : 'light';
    assert.deepEqual(JSON.parse(output(cwd, 'tokens', ...args)), generateTokens(baseline));
    assert.equal(output(cwd, 'preview-bar', ...args), injectPreviewData(template, baseline, {}, { mode }));
    assert.deepEqual(JSON.parse(output(cwd, 'reference', ...commands.reference, ...args)), inferKnobs(baseline, reference));
    assert.deepEqual(JSON.parse(output(cwd, 'taste', ...commands.taste, ...args)).knobs, baseline.defaults);
  }
  for (const [name, args] of Object.entries(commands)) {
    assert.equal(output(cwd, name, ...args), output(cwd, name, ...args, '--baseline', 'productivity'));
  }
  assert.equal(output(cwd, 'preview-bar', '--baseline', 'console-dense', '--mode', 'light'),
    injectPreviewData(template, baselines['console-dense'], {}, { mode: 'light' }));
});

test('四个命令针对未知内置名列出选项，明确的缺失路径仍报文件读取错误', t => {
  const cwd = workspace(t);
  for (const [name, args] of Object.entries(commands)) {
    const result = run(cwd, name, ...args, '--baseline', 'missing');
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /未知内置基准.*missing.*productivity、editorial、consumer-calm、console-dense/);
  }
  assert.match(run(cwd, 'tokens', '--baseline', './missing').stderr, /无法读取文件.*tokens.json/);
});
