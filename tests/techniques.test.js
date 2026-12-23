import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addTechniques, renderReuseMarkdown, renderTechniquesMarkdown, searchTechniques
} from '../scripts/lib/store.js';

const cli = fileURLToPath(new URL('../scripts/techniques.mjs', import.meta.url));

test('技巧库支持顺序编号、每次上限 3 条、自动查重和按问题检索', () => {
  const first = addTechniques([], [
    {
      problem: '密集任务列表视觉噪音高',
      technique: '用 1px 分隔线代替卡片套卡片，行尾次要操作悬停或键盘聚焦时显示',
      scope: '桌面端列表与收件箱',
      source: 'linear-1',
      device: 'desktop'
    },
    {
      problem: '搜索结果从多条变零条时输入框跳动',
      technique: '固定搜索框在顶部固定高度，结果区向下独立伸缩并保留空态清空入口',
      scope: '命令面板与弹窗搜索',
      source: 'codex-1',
      device: 'desktop'
    }
  ]);
  assert.equal(first.added.length, 2);
  assert.equal(first.added[0].id, 'T01');
  assert.equal(first.added[1].id, 'T02');

  // Adding a near-duplicate should be skipped deterministically.
  const second = addTechniques(first.items, [
    {
      problem: '密集任务列表太乱',
      technique: '用 1px 分隔线代替卡片套卡片，行尾次要操作悬停或聚焦时显示',
      scope: '桌面列表',
      source: 'codex-2',
      device: 'desktop'
    }
  ]);
  assert.equal(second.added.length, 0);
  assert.equal(second.skipped.length, 1);
  assert.equal(second.skipped[0].duplicateOf, 'T01');

  // Exceeding 3 items per batch throws.
  assert.throws(() => addTechniques([], [1, 2, 3, 4].map(n => ({
    problem: `问题 ${n}`, technique: `做法 ${n}`, scope: '桌面', source: 'ref-1'
  }))), /最多提炼 3 条/);

  // Search finds relevant technique.
  const hits = searchTechniques(first.items, '搜索 输入框 跳动');
  assert.equal(hits[0].id, 'T02');

  const md = renderTechniquesMarkdown(first.items);
  const reuse = renderReuseMarkdown(first.items);
  assert.match(md, /\| T01 \|/);
  assert.match(reuse, /密集任务列表视觉噪音高 \| T01 \| linear-1/);
});

test('桌面与网页技巧相互召回，同分或空查询时优先本端和通用技巧，移动端独立', () => {
  const items = ['web', 'mobile', 'all', 'desktop'].map((device, i) => ({
    id: 'T0' + (i + 1), device, problem: '工作台拥挤', technique: '折叠侧栏', scope: '导航', source: '示例'
  }));
  const devices = (device, query) => searchTechniques(items, query, { device }).map(item => item.device);
  for (const query of ['工作台', '']) {
    assert.deepEqual(devices('desktop', query), ['all', 'desktop', 'web']);
    assert.deepEqual(devices('web', query), ['web', 'all', 'desktop']);
    assert.deepEqual(devices('mobile', query), ['mobile', 'all']);
    assert.deepEqual(devices('all', query), ['web', 'mobile', 'all', 'desktop']);
    assert.deepEqual(devices(undefined, query), devices('all', query));
  }
  assert.deepEqual(devices('desktop', '日历'), []);
  items[0].tags = ['工作台'];
  assert.equal(devices('desktop', '工作台')[0], 'web');
});

test('techniques.mjs CLI 写入 techniques.jsonl、techniques.md 与 reuse.md 并支持检索', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-tech-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const home = join(dir, 'home');
  const input = join(dir, 'tips.json');
  writeFileSync(input, JSON.stringify([{
    problem: '对话工作区侧栏切换杂乱',
    technique: '高频视图与项目分组之间用留白加小标签分隔，当前项用微弱底色加字重标出',
    scope: '桌面对话软件',
    source: 'codex-1',
    device: 'desktop'
  }]));

  const add = spawnSync(process.execPath, [cli, 'add', '--input', input, '--home', home], { encoding: 'utf8' });
  assert.equal(add.status, 0, add.stderr);
  assert.equal(JSON.parse(add.stdout).added[0].id, 'T01');
  assert.match(readFileSync(join(home, 'techniques.md'), 'utf8'), /T01/);
  assert.match(readFileSync(join(home, 'reuse.md'), 'utf8'), /对话工作区侧栏切换杂乱/);

  const found = spawnSync(process.execPath, [cli, 'search', '--query', '侧栏', '--home', home], { encoding: 'utf8' });
  assert.equal(found.status, 0, found.stderr);
  assert.equal(JSON.parse(found.stdout)[0].id, 'T01');
});
