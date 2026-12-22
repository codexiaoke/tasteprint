import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createBatchState, enqueueItems, markItem, nextBatch, renderProgressMarkdown, summarizeBatch
} from '../scripts/lib/batch.js';

const cli = fileURLToPath(new URL('../scripts/batch-learn.mjs', import.meta.url));

test('集中学习队列支持去重、小批切片、断点续学与真实界面/概念图分类', () => {
  let state = createBatchState({ source: '/shots', sourceKind: 'folder', batchSize: 2 });
  const enq = enqueueItems(state, [
    { key: 'a.png', target: '/shots/a.png' },
    { key: 'b.png', target: '/shots/b.png' },
    { key: 'a.png', target: '/shots/a.png' }, // duplicate
    { key: 'c.png', target: '/shots/c.png' }
  ]);
  assert.equal(enq.added.length, 3);
  assert.equal(enq.duplicates.length, 1);
  state = enq.state;

  const first = nextBatch(state);
  assert.deepEqual(first.batch.map(i => i.key), ['a.png', 'b.png']);
  assert.equal(first.remainingPending, 3);
  assert.equal(first.afterThisBatch, 1);

  state = markItem(state, 'a.png', {
    status: 'done', pageType: 'product', referenceId: 'codex-1', techniqueIds: ['T01', 'T02']
  }).state;
  state = markItem(state, 'b.png', {
    status: 'skipped', pageType: 'concept', note: '概念飞机稿，跳过'
  }).state;

  const second = nextBatch(state);
  assert.deepEqual(second.batch.map(i => i.key), ['c.png']);
  assert.equal(second.afterThisBatch, 0);

  const sum = summarizeBatch(state);
  assert.deepEqual(sum.counts, { total: 3, pending: 1, done: 1, skipped: 1 });
  assert.deepEqual(sum.byType, { product: 1, marketing: 0, concept: 0 });
  assert.deepEqual(sum.techniqueIds, ['T01', 'T02']);

  const md = renderProgressMarkdown(state);
  assert.match(md, /绝不自动修改个人审美偏好/);
  assert.match(md, /codex-1/);
  assert.match(md, /T01、T02/);
});

test('batch-learn.mjs CLI 支持文件夹/网址初始化、断点续学，且绝不触碰个人偏好文件', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-batch-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const shots = join(dir, 'shots');
  const home = join(dir, 'home');
  mkdirSync(shots, { recursive: true });
  writeFileSync(join(shots, '01-chat.png'), 'png');
  writeFileSync(join(shots, '02-settings.jpg'), 'jpg');
  writeFileSync(join(shots, 'notes.txt'), 'ignored');

  const init = spawnSync(process.execPath, [
    cli, 'init', '--source', shots, '--kind', 'folder', '--batch-size', '1', '--home', home
  ], { encoding: 'utf8' });
  assert.equal(init.status, 0, init.stderr);
  assert.equal(JSON.parse(init.stdout).added, 2);

  const b1 = spawnSync(process.execPath, [cli, 'next', '--home', home], { encoding: 'utf8' });
  assert.equal(b1.status, 0, b1.stderr);
  assert.equal(JSON.parse(b1.stdout).batch[0].key, '01-chat.png');

  const mk = spawnSync(process.execPath, [
    cli, 'mark', '--key', '01-chat.png', '--status', 'done', '--page-type', 'product',
    '--ref', 'codex-1', '--note', '首轮备注', '--home', home
  ], { encoding: 'utf8' });
  assert.equal(mk.status, 0, mk.stderr);
  // Second mark without --note preserves existing note while updating techniques.
  const mk2 = spawnSync(process.execPath, [
    cli, 'mark', '--key', '01-chat.png', '--status', 'done', '--techniques', 'T01,T02', '--home', home
  ], { encoding: 'utf8' });
  assert.equal(mk2.status, 0, mk2.stderr);
  assert.equal(JSON.parse(mk2.stdout).updated.note, '首轮备注');
  assert.match(readFileSync(join(home, 'progress.md'), 'utf8'), /已学 1 · 跳过 0 · 待学 1/);

  // Verify personal taste files were NEVER created or touched.
  assert.equal(existsSync(join(home, 'decisions.jsonl')), false);
  assert.equal(existsSync(join(home, 'taste.md')), false);

  // Corrupted batch-state schema yields Chinese error.
  const badHome = join(dir, 'bad-home');
  mkdirSync(badHome, { recursive: true });
  writeFileSync(join(badHome, 'batch-state.json'), '{"foo":"bar"}');
  const badStatus = spawnSync(process.execPath, [cli, 'status', '--home', badHome], { encoding: 'utf8' });
  assert.equal(badStatus.status, 1);
  assert.match(badStatus.stderr, /无效的集中学习进度状态/);

  // URL list source works and ignores comments / blank lines.
  const urlsFile = join(dir, 'urls.txt');
  writeFileSync(urlsFile, '# 注释行\n\nhttps://example.com/app\nhttps://example.com/settings\nhttps://example.com/app\n');
  const home2 = join(dir, 'home2');
  const initUrls = spawnSync(process.execPath, [
    cli, 'init', '--source', urlsFile, '--kind', 'urls', '--home', home2
  ], { encoding: 'utf8' });
  assert.equal(initUrls.status, 0, initUrls.stderr);
  const parsed = JSON.parse(initUrls.stdout);
  assert.equal(parsed.added, 2);
  assert.equal(parsed.duplicates, 1);
});
