import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FORMAT_VERSION, recordDecision, renderTasteMarkdown, resolveKnobs, revokeDecision, summarizeTaste
} from '../scripts/lib/taste.js';

const baseline = JSON.parse(readFileSync(new URL('../baseline/tokens.json', import.meta.url)));
const cli = fileURLToPath(new URL('../scripts/taste.mjs', import.meta.url));

test('“你决定吧”和仅发参考图绝不记入个人偏好；跨两个项目同选同一候选后提示升级', () => {
  const skip1 = recordDecision([], { kind: 'knob', key: 'density', value: 'compact', project: 'app-a', quote: '你决定吧', userDeferred: true }, baseline);
  assert.equal(skip1.recorded, false);
  assert.equal(skip1.decisions.length, 0);

  const skip2 = recordDecision([], { kind: 'knob', key: 'density', value: 'compact', project: 'app-a', quote: '看下这张图', sourceKind: 'reference-only' }, baseline);
  assert.equal(skip2.recorded, false);

  const r1 = recordDecision([], { kind: 'knob', key: 'density', value: 'compact', scope: 'candidate', project: 'codex-clone', quote: '调成紧凑更顺手', sourceKind: 'preview-bar' }, baseline);
  assert.equal(r1.recorded, true);
  assert.equal(r1.entry.id, 'D001');
  assert.equal(r1.upgradeSuggestion, null);

  const r2 = recordDecision(r1.decisions, { kind: 'knob', key: 'density', value: 'compact', scope: 'candidate', project: 'notes-app', quote: '还是要紧凑一点', sourceKind: 'ab-choice' }, baseline);
  assert.equal(r2.entry.id, 'D002');
  assert.ok(r2.upgradeSuggestion);
  assert.deepEqual(r2.upgradeSuggestion.projects, ['codex-clone', 'notes-app']);
});

test('6 级冲突优先级合并、项目覆盖不改动全局偏好，并支持撤回', () => {
  let log = [];
  log = recordDecision(log, { kind: 'knob', key: 'density', value: 'compact', scope: 'global', project: 'codex-clone', quote: '长期偏好紧凑' }, baseline).decisions;
  log = recordDecision(log, { kind: 'knob', key: 'radius', value: 0.75, scope: 'candidate', project: 'codex-clone', quote: '圆角小一点' }, baseline).decisions;
  log = recordDecision(log, { kind: 'knob', key: 'density', value: 'comfortable', scope: 'project', project: 'reader-app', quote: '阅读软件宽松些' }, baseline).decisions;

  const summary = summarizeTaste(log);
  // In reader-app, project override beats global without altering global.
  const reader = resolveKnobs({ baseline, tasteSummary: summary, project: 'reader-app' });
  assert.equal(reader.knobs.density, 'comfortable');
  assert.equal(reader.provenance.density.priority, 2);
  assert.equal(reader.knobs.radius, 0.75);
  assert.equal(reader.provenance.radius.priority, 5);
  assert.equal(reader.conflictsWithGlobal.length, 1);
  assert.match(reader.conflictsWithGlobal[0].note, /未改动你的全局偏好/);
  assert.equal(summary.global.knobs.density.value, 'compact');

  // Explicit request beats everything.
  const explicit = resolveKnobs({ baseline, explicit: { density: 'standard' }, reference: { neutral: 'cool' }, tasteSummary: summary, project: 'reader-app' });
  assert.equal(explicit.knobs.density, 'standard');
  assert.equal(explicit.provenance.density.priority, 1);
  assert.equal(explicit.knobs.neutral, 'cool');
  assert.equal(explicit.provenance.neutral.priority, 3);

  // Revoking global density falls back to baseline default for a new project.
  const revoked = revokeDecision(log, 'D001', '不再偏好紧凑');
  const after = summarizeTaste(revoked.decisions);
  assert.equal(after.global.knobs.density, undefined);
  const fresh = resolveKnobs({ baseline, tasteSummary: after, project: 'brand-new' });
  assert.equal(fresh.knobs.density, 'standard');
  assert.equal(fresh.provenance.density.source, 'baseline-default');

  const md = renderTasteMarkdown(after);
  assert.match(md, /候选偏好/);
  assert.match(md, /reader-app/);
});

test('taste.mjs CLI 自动备份旧版本迁移，并完整支持 record/list/resolve/revoke', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-taste-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const home = join(dir, 'home');
  mkdirSync(home, { recursive: true });
  // Simulate old version 0 to verify backup before migration.
  writeFileSync(join(home, 'version'), '0\n');
  writeFileSync(join(home, 'decisions.jsonl'), '');

  const recFile = join(dir, 'd1.json');
  writeFileSync(recFile, JSON.stringify({
    kind: 'knob', key: 'neutral', value: 'warm', scope: 'global', project: 'p1', quote: '喜欢暖灰'
  }));
  const r1 = spawnSync(process.execPath, [cli, 'record', '--input', recFile, '--home', home], { encoding: 'utf8' });
  assert.equal(r1.status, 0, r1.stderr);
  assert.equal(readFileSync(join(home, 'version'), 'utf8').trim(), String(FORMAT_VERSION));
  assert.ok(existsSync(join(home, 'backups', 'v0-to-v1', 'version')));
  assert.match(readFileSync(join(home, 'taste.md'), 'utf8'), /喜欢暖灰/);

  const res = spawnSync(process.execPath, [cli, 'resolve', '--home', home, '--knobs', join(dir, 'out-knobs.json')], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, 'out-knobs.json'), 'utf8')).neutral, 'warm');

  // --direction works clearly for project direction JSON (with --project-dir kept as alias).
  const dirFile = join(dir, 'proj-direction.json');
  writeFileSync(dirFile, JSON.stringify({ radius: 0.75 }));
  const resDir = spawnSync(process.execPath, [cli, 'resolve', '--home', home, '--direction', dirFile], { encoding: 'utf8' });
  assert.equal(resDir.status, 0, resDir.stderr);
  assert.equal(JSON.parse(resDir.stdout).knobs.radius, 0.75);

  const rev = spawnSync(process.execPath, [cli, 'revoke', '--id', 'D001', '--home', home], { encoding: 'utf8' });
  assert.equal(rev.status, 0, rev.stderr);
  const list = spawnSync(process.execPath, [cli, 'list', '--home', home], { encoding: 'utf8' });
  assert.equal(list.status, 0, list.stderr);
  assert.deepEqual(JSON.parse(list.stdout).global.knobs, {});

  // Double revoke and unknown ID fail cleanly.
  const rev2 = spawnSync(process.execPath, [cli, 'revoke', '--id', 'D001', '--home', home], { encoding: 'utf8' });
  assert.equal(rev2.status, 1);
  assert.match(rev2.stderr, /已经被撤回/);
  const revMissing = spawnSync(process.execPath, [cli, 'revoke', '--id', 'D999', '--home', home], { encoding: 'utf8' });
  assert.equal(revMissing.status, 1);
  assert.match(revMissing.stderr, /找不到/);

  // Pipe characters in quote are escaped in taste.md Markdown table.
  const pipeFile = join(dir, 'pipe.json');
  writeFileSync(pipeFile, JSON.stringify({
    kind: 'knob', key: 'density', value: 'compact', scope: 'global', project: 'p|1', quote: 'A | B | C'
  }));
  const recPipe = spawnSync(process.execPath, [cli, 'record', '--input', pipeFile, '--home', home], { encoding: 'utf8' });
  assert.equal(recPipe.status, 0, recPipe.stderr);
  assert.match(readFileSync(join(home, 'taste.md'), 'utf8'), /p｜1 \| A ｜ B ｜ C/);

  // Higher data format version fails with clear upgrade prompt.
  const futureHome = join(dir, 'future-home');
  mkdirSync(futureHome, { recursive: true });
  writeFileSync(join(futureHome, 'version'), '99\n');
  const fut = spawnSync(process.execPath, [cli, 'list', '--home', futureHome], { encoding: 'utf8' });
  assert.equal(fut.status, 1);
  assert.match(fut.stderr, /高于当前 Tasteprint/);
});
