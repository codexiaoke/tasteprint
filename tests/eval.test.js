import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBlindPlan, injectBlindEvalHtml, renderEvalReport, scoreBlindEval } from '../scripts/lib/eval.js';

const cli = fileURLToPath(new URL('../scripts/eval.mjs', import.meta.url));
const template = readFileSync(new URL('../evals/blind-eval.template.html', import.meta.url), 'utf8');

const samplePairs = [
  {
    taskId: '01-desktop-chat',
    taskTitle: '桌面对话主界面（浅色）',
    prompt: '哪边更像日常可用的桌面软件？',
    candidateA: { variant: 'SECRET_NO_SKILL', image: './img-a.png', audit: { blocking: 2, rough: 3 } },
    candidateB: { variant: 'SECRET_TASTEPRINT_V1', image: './img-b.png', audit: { blocking: 0, rough: 1 } }
  },
  {
    taskId: '02-workspace-tasks',
    taskTitle: '工作区任务列表（深色）',
    prompt: '哪边层级更清晰？',
    candidateA: { variant: 'SECRET_NO_SKILL', image: './img-c.png', audit: { blocking: 1, rough: 2 } },
    candidateB: { variant: 'SECRET_TASTEPRINT_V1', image: './img-d.png', audit: { blocking: 0, rough: 0 } }
  },
  {
    taskId: '02-workspace-settings',
    taskTitle: '工作区设置页',
    candidateA: { variant: 'SECRET_NO_SKILL', image: './img-e.png', audit: { blocking: 0, rough: 1 } },
    candidateB: { variant: 'SECRET_TASTEPRINT_V1', image: './img-f.png', audit: { blocking: 0, rough: 0 } }
  }
];

test('盲选计划确定性一致、绝不在盲选页泄露版本名，并正确揭盲计分', () => {
  const plan1 = createBlindPlan({ title: 'V0.1 盲选', pairs: samplePairs, seed: 'seed-42' });
  const plan2 = createBlindPlan({ title: 'V0.1 盲选', pairs: samplePairs, seed: 'seed-42' });
  assert.deepEqual(plan1, plan2);

  // Strict anti-leak: no variant names anywhere in blindSheet or rendered HTML.
  const html = injectBlindEvalHtml(template, plan1.blindSheet);
  assert.doesNotMatch(html, /SECRET_NO_SKILL/);
  assert.doesNotMatch(html, /SECRET_TASTEPRINT_V1/);
  assert.doesNotMatch(JSON.stringify(plan1.blindSheet), /SECRET_NO_SKILL|SECRET_TASTEPRINT_V1/);

  // Simulate human voting for SECRET_TASTEPRINT_V1 on P01 & P02, tie on P03.
  const pickVariant = (pair, wanted) => pair.leftVariant === wanted ? 'left' : 'right';
  const votes = [
    { pairId: 'P01', choice: pickVariant(plan1.answerKey.pairs[0], 'SECRET_TASTEPRINT_V1'), note: '清晰克制' },
    { pairId: 'P02', choice: pickVariant(plan1.answerKey.pairs[1], 'SECRET_TASTEPRINT_V1') },
    { pairId: 'P03', choice: 'tie' }
  ];
  const report = scoreBlindEval({ answerKey: plan1.answerKey, votes });
  assert.equal(report.votedPairs, 3);
  assert.equal(report.variants[0].variant, 'SECRET_TASTEPRINT_V1');
  assert.equal(report.variants[0].wins, 2);
  assert.equal(report.variants[0].losses, 0);
  assert.equal(report.variants[0].ties, 1);
  assert.equal(report.variants[0].decidedWinRate, 100);
  assert.equal(report.variants[0].auditTotals.blocking, 0);

  assert.equal(report.variants[1].variant, 'SECRET_NO_SKILL');
  assert.equal(report.variants[1].wins, 0);
  assert.equal(report.variants[1].losses, 2);
  assert.equal(report.variants[1].decidedWinRate, 0);
  assert.equal(report.variants[1].auditTotals.blocking, 3);

  const md = renderEvalReport(report);
  assert.match(md, /100%/);
  assert.match(md, /平局/);

  // Duplicate pair vote or unknown pairId throws.
  assert.throws(() => scoreBlindEval({
    answerKey: plan1.answerKey,
    votes: [{ pairId: 'P01', choice: 'left' }, { pairId: 'P01', choice: 'right' }]
  }), /重复投票/);
  assert.throws(() => scoreBlindEval({
    answerKey: plan1.answerKey,
    votes: [{ pairId: 'P99', choice: 'left' }]
  }), /未知的对比编号/);

  // Special replacement tokens ($&, $$, $') must never corrupt injected JSON.
  const special = createBlindPlan({
    title: "价格 $' $& $$ 测试",
    pairs: [{
      taskId: 't1',
      taskTitle: '任务 <b id="x">标题</b>',
      prompt: "说明 $' <b>加粗</b>",
      candidateA: { variant: 'v1', image: 'data:image/png;base64,AA==' },
      candidateB: { variant: 'v2', image: 'data:image/png;base64,BB==' }
    }]
  });
  const specialHtml = injectBlindEvalHtml(template, special.blindSheet);
  assert.match(specialHtml, /价格 \$' \$& \$\$ 测试/);
});

test('同一版本同一任务多次出场，审计各项分别取最大值，投票仍按场计数', () => {
  const a = { variant: 'A', image: 'a.png', audit: { blocking: 4, rough: 100, detail: 3 } };
  const b = { variant: 'B', image: 'b.png', audit: { blocking: 1, rough: 2 } };
  const c = { variant: 'C', image: 'c.png' };
  const { answerKey } = createBlindPlan({ pairs: [
    { taskId: 'chat', candidateA: a, candidateB: b },
    { taskId: 'chat', candidateA: c, candidateB: { ...a, audit: { blocking: 2, rough: 110, detail: 1 } } },
    { taskId: 'chat', candidateA: b, candidateB: c },
    { taskId: 'settings', candidateA: a, candidateB: c }
  ] });
  const votes = answerKey.pairs.map(({ pairId }) => ({ pairId, choice: 'tie' }));
  const report = scoreBlindEval({ answerKey, votes });
  const [first, second, third] = report.variants;
  assert.equal(first.ties, 3);
  assert.deepEqual(first.auditTotals, { blocking: 8, rough: 210, detail: 6, samples: 2 });
  assert.deepEqual(second.auditTotals, { blocking: 1, rough: 2, detail: 0, samples: 1 });
  assert.equal(third.auditTotals.samples, 0);
  assert.match(renderEvalReport(report), /按任务去重/);
});

test('eval.mjs CLI 脱敏复制本地截图文件名，生成盲选页并揭盲输出报告', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-eval-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const imgA = join(dir, 'without-tasteprint-chat.png');
  const imgB = join(dir, 'with-tasteprint-v1-chat.png');
  writeFileSync(imgA, 'fake-png-a');
  writeFileSync(imgB, 'fake-png-b');

  const pairsFile = join(dir, 'pairs.json');
  writeFileSync(pairsFile, JSON.stringify({
    title: '本地文件脱敏测试',
    pairs: [{
      taskId: '01-desktop-chat',
      taskTitle: '主对话页',
      candidateA: { variant: 'without-tasteprint', image: imgA, audit: { blocking: 1, rough: 2 } },
      candidateB: { variant: 'with-tasteprint-v1', image: imgB, audit: { blocking: 0, rough: 0 } }
    }]
  }));

  const outDir = join(dir, 'out');
  const prep = spawnSync(process.execPath, [
    cli, 'prepare', '--input', pairsFile, '--out-dir', outDir, '--seed', 'demo-seed'
  ], { encoding: 'utf8' });
  assert.equal(prep.status, 0, prep.stderr);

  const html = readFileSync(join(outDir, 'blind-eval.html'), 'utf8');
  // Neither variant names nor original filenames may leak into blind-eval.html!
  assert.doesNotMatch(html, /without-tasteprint/);
  assert.doesNotMatch(html, /with-tasteprint-v1/);
  assert.ok(existsSync(join(outDir, 'assets', 'P01-left.png')));
  assert.ok(existsSync(join(outDir, 'assets', 'P01-right.png')));

  const key = JSON.parse(readFileSync(join(outDir, 'answer-key.json'), 'utf8'));
  const choice = key.pairs[0].leftVariant === 'with-tasteprint-v1' ? 'left' : 'right';
  const votesFile = join(dir, 'votes.json');
  writeFileSync(votesFile, JSON.stringify([{ pairId: 'P01', choice, note: '更耐看' }]));

  const score = spawnSync(process.execPath, [
    cli, 'score', '--key', join(outDir, 'answer-key.json'), '--votes', votesFile,
    '--output', join(dir, 'nested/report.json'), '--markdown', join(dir, 'nested/report.md')
  ], { encoding: 'utf8' });
  assert.equal(score.status, 0, score.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, 'nested/report.json'), 'utf8')).variants[0].variant, 'with-tasteprint-v1');
  assert.match(readFileSync(join(dir, 'nested/report.md'), 'utf8'), /更耐看/);

  // Relative paths inside pairs.json resolve against pairs.json's directory even from another cwd.
  const relPairsFile = join(dir, 'pairs-rel.json');
  writeFileSync(relPairsFile, JSON.stringify({
    pairs: [{
      taskId: '01-chat',
      taskTitle: '异目录相对路径',
      candidateA: { variant: 'without-tasteprint', image: './without-tasteprint-chat.png' },
      candidateB: { variant: 'with-tasteprint-v1', image: './with-tasteprint-v1-chat.png' }
    }]
  }));
  const relOut = join(dir, 'rel-out');
  const relPrep = spawnSync(process.execPath, [
    cli, 'prepare', '--input', relPairsFile, '--out-dir', relOut
  ], { cwd: tmpdir(), encoding: 'utf8' });
  assert.equal(relPrep.status, 0, relPrep.stderr);
  assert.doesNotMatch(readFileSync(join(relOut, 'blind-eval.html'), 'utf8'), /without-tasteprint|with-tasteprint-v1/);
  assert.ok(existsSync(join(relOut, 'assets', 'P01-left.png')));

  // Missing local image MUST fail instead of leaking the raw filename.
  const badPairs = join(dir, 'pairs-missing.json');
  writeFileSync(badPairs, JSON.stringify({
    pairs: [{
      taskId: '01',
      candidateA: { variant: 'a', image: './missing-secret-a.png' },
      candidateB: { variant: 'b', image: imgB }
    }]
  }));
  const badPrep = spawnSync(process.execPath, [
    cli, 'prepare', '--input', badPairs, '--out-dir', join(dir, 'bad-out')
  ], { cwd: dir, encoding: 'utf8' });
  assert.equal(badPrep.status, 1);
  assert.match(badPrep.stderr, /找不到本地截图文件/);
});
