// Pure blind-evaluation plan builder & scorer (deterministic, zero host APIs).

const DATA_SLOT = '/*__TASTEPRINT_BLIND_SHEET__*/null';

function nonEmpty(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${field} 必须是非空文字`);
  }
  return value.trim();
}

// Deterministic 32-bit FNV-1a hash for reproducible blind left/right assignment.
export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function normalizeCandidate(cand, field) {
  if (!cand || typeof cand !== 'object' || Array.isArray(cand)) {
    throw new TypeError(`${field} 必须是对象`);
  }
  return {
    variant: nonEmpty(cand.variant, `${field}.variant`),
    image: nonEmpty(cand.image, `${field}.image`),
    audit: cand.audit && typeof cand.audit === 'object' ? {
      blocking: Number(cand.audit.blocking ?? 0),
      rough: Number(cand.audit.rough ?? 0),
      detail: Number(cand.audit.detail ?? 0),
      tokens: cand.audit.tokens ?? null,
      durationSec: cand.audit.durationSec ?? null
    } : null
  };
}

/**
 * Deterministically assign each A/B pair to Left/Right and strictly separate
 * the public blindSheet (zero variant names) from the private answerKey.
 */
export function createBlindPlan({ title = 'Tasteprint 真人盲选评测', pairs, seed = 'tasteprint-eval-v1' } = {}) {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    throw new TypeError('pairs 必须是非空数组');
  }
  const cleanTitle = nonEmpty(title, 'title');
  const cleanSeed = nonEmpty(seed, 'seed');

  const blindPairs = [];
  const keyPairs = [];

  pairs.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') throw new TypeError(`第 ${idx + 1} 组对比必须是对象`);
    const taskId = nonEmpty(raw.taskId, `pairs[${idx}].taskId`);
    const taskTitle = nonEmpty(raw.taskTitle ?? taskId, `pairs[${idx}].taskTitle`);
    const prompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
    const a = normalizeCandidate(raw.candidateA, `pairs[${idx}].candidateA`);
    const b = normalizeCandidate(raw.candidateB, `pairs[${idx}].candidateB`);
    if (a.variant === b.variant) {
      throw new TypeError(`第 ${idx + 1} 组对比的两个候选版本名称不能相同（${a.variant}）`);
    }

    const pairId = 'P' + String(idx + 1).padStart(2, '0');
    const swap = (fnv1a(`${cleanSeed}|${pairId}|${taskId}|${a.variant}|${b.variant}`) & 1) === 1;
    const left = swap ? b : a;
    const right = swap ? a : b;

    blindPairs.push({
      pairId,
      taskId,
      taskTitle,
      prompt,
      leftImage: left.image,
      rightImage: right.image
    });
    keyPairs.push({
      pairId,
      taskId,
      taskTitle,
      leftVariant: left.variant,
      rightVariant: right.variant,
      leftOriginalImage: left.image,
      rightOriginalImage: right.image,
      leftAudit: left.audit,
      rightAudit: right.audit
    });
  });

  return {
    blindSheet: {
      kind: 'tasteprint-blind-sheet',
      version: 1,
      title: cleanTitle,
      pairs: blindPairs
    },
    answerKey: {
      kind: 'tasteprint-answer-key',
      version: 1,
      title: cleanTitle,
      seed: cleanSeed,
      pairs: keyPairs
    }
  };
}

export function injectBlindEvalHtml(templateSource, blindSheet) {
  if (typeof templateSource !== 'string' || !templateSource.includes(DATA_SLOT)) {
    throw new TypeError('盲选页面模板缺少数据占位符');
  }
  if (!blindSheet || blindSheet.kind !== 'tasteprint-blind-sheet' || blindSheet.version !== 1) {
    throw new TypeError('无效的盲选数据表');
  }
  const json = JSON.stringify(blindSheet).replace(/<\//g, '<\\/');
  return templateSource.replace(DATA_SLOT, () => json);
}

/**
 * Score human blind votes against the private answerKey and summarize floor audit metrics.
 */
export function scoreBlindEval({ answerKey, votes }) {
  if (!answerKey || answerKey.kind !== 'tasteprint-answer-key' || answerKey.version !== 1) {
    throw new TypeError('无效的盲选答案对照表');
  }
  if (!Array.isArray(votes) || votes.length === 0) {
    throw new TypeError('votes 必须是非空数组');
  }

  const keyById = new Map(answerKey.pairs.map(p => [p.pairId, p]));
  const seen = new Set();
  const variants = new Map();
  const ensureVariant = name => {
    if (!variants.has(name)) {
      variants.set(name, {
        variant: name,
        wins: 0,
        losses: 0,
        ties: 0,
        total: 0,
        decidedWinRate: null,
        auditsByTask: new Map()
      });
    }
    return variants.get(name);
  };

  for (const p of answerKey.pairs) {
    for (const [name, audit] of [[p.leftVariant, p.leftAudit], [p.rightVariant, p.rightAudit]]) {
      const { auditsByTask } = ensureVariant(name);
      if (!audit) continue;
      const previous = auditsByTask.get(p.taskId);
      auditsByTask.set(p.taskId, {
        blocking: Math.max(previous?.blocking ?? 0, audit.blocking ?? 0),
        rough: Math.max(previous?.rough ?? 0, audit.rough ?? 0),
        detail: Math.max(previous?.detail ?? 0, audit.detail ?? 0)
      });
    }
  }

  const details = [];
  for (const raw of votes) {
    if (!raw || typeof raw !== 'object') throw new TypeError('投票条目必须是对象');
    const pairId = nonEmpty(raw.pairId, 'pairId');
    const entry = keyById.get(pairId);
    if (!entry) throw new Error(`未知的对比编号：${pairId}`);
    if (seen.has(pairId)) throw new Error(`对比编号 ${pairId} 存在重复投票`);
    seen.add(pairId);

    const choice = raw.choice;
    if (choice !== 'left' && choice !== 'right' && choice !== 'tie') {
      throw new TypeError(`对比 ${pairId} 的 choice 必须为 left、right 或 tie`);
    }
    const lv = ensureVariant(entry.leftVariant);
    const rv = ensureVariant(entry.rightVariant);
    lv.total += 1;
    rv.total += 1;

    let winner = 'tie';
    if (choice === 'left') {
      lv.wins += 1;
      rv.losses += 1;
      winner = entry.leftVariant;
    } else if (choice === 'right') {
      rv.wins += 1;
      lv.losses += 1;
      winner = entry.rightVariant;
    } else {
      lv.ties += 1;
      rv.ties += 1;
    }

    details.push({
      pairId,
      taskId: entry.taskId,
      taskTitle: entry.taskTitle,
      choice,
      winner,
      leftVariant: entry.leftVariant,
      rightVariant: entry.rightVariant,
      note: typeof raw.note === 'string' ? raw.note.trim() : ''
    });
  }

  const summary = [...variants.values()]
    .map(({ auditsByTask, ...v }) => {
      const auditTotals = { blocking: 0, rough: 0, detail: 0, samples: auditsByTask.size };
      for (const audit of auditsByTask.values()) {
        auditTotals.blocking += audit.blocking;
        auditTotals.rough += audit.rough;
        auditTotals.detail += audit.detail;
      }
      const decided = v.wins + v.losses;
      return {
        ...v,
        auditTotals,
        decidedWinRate: decided > 0 ? Math.round((v.wins / decided) * 1000) / 10 : null
      };
    })
    .sort((a, b) => (b.decidedWinRate ?? -1) - (a.decidedWinRate ?? -1) || b.wins - a.wins || (a.variant < b.variant ? -1 : 1));

  return {
    kind: 'tasteprint-eval-report',
    version: 1,
    title: answerKey.title,
    votedPairs: details.length,
    totalPairs: answerKey.pairs.length,
    variants: summary,
    details
  };
}

const cell = v => String(v ?? '').replace(/\s+/g, ' ').replace(/\|/g, '｜');

export function renderEvalReport(report) {
  const lines = [
    `# 盲选评测报告：${report.title}`,
    '',
    `- **完成题数**：${report.votedPairs} / ${report.totalPairs}`,
    '',
    '## 各版本盲选胜率与程序检查下限',
    '',
    '各版本的程序检查结果按任务去重。同一任务多次出场时，各类问题分别取最大值。',
    '',
    '| 版本 | 胜 | 负 | 平 | 有效胜率 | 程序阻断故障 | 程序明显问题 |',
    '|---|---:|---:|---:|---:|---:|---:|'
  ];
  for (const v of report.variants) {
    const rate = v.decidedWinRate === null ? '—' : `${v.decidedWinRate}%`;
    const blk = v.auditTotals.samples ? v.auditTotals.blocking : '—';
    const rgh = v.auditTotals.samples ? v.auditTotals.rough : '—';
    lines.push(`| ${cell(v.variant)} | ${v.wins} | ${v.losses} | ${v.ties} | ${rate} | ${blk} | ${rgh} |`);
  }
  lines.push('', '## 逐题揭盲明细', '', '| 编号 | 题目 | 左图版本 | 右图版本 | 选择 | 胜出 | 备注 |', '|---|---|---|---|---|---|---|');
  for (const d of report.details) {
    const ch = d.choice === 'left' ? '左' : d.choice === 'right' ? '右' : '平';
    lines.push(`| ${d.pairId} | ${cell(d.taskTitle)} | ${cell(d.leftVariant)} | ${cell(d.rightVariant)} | ${ch} | ${cell(d.winner === 'tie' ? '平局' : d.winner)} | ${cell(d.note || '—')} |`);
  }
  return lines.join('\n') + '\n';
}
