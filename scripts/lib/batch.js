// Pure batch-learning queue & resumable progress logic (deterministic, no host APIs).

export const SOURCE_KINDS = ['folder', 'urls', 'board'];
export const PAGE_TYPES = ['product', 'marketing', 'concept'];
export const ITEM_STATUSES = ['pending', 'done', 'skipped'];

function nonEmpty(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${field} 必须是非空文字`);
  }
  return value.trim();
}

export function normalizeKey(raw) {
  return String(raw ?? '').trim().toLowerCase().replace(/\\/g, '/').replace(/\/+$/, '');
}

export function createBatchState({ source, sourceKind, batchSize = 5 } = {}) {
  const src = nonEmpty(source, 'source');
  if (!SOURCE_KINDS.includes(sourceKind)) {
    throw new TypeError(`sourceKind 必须为 ${SOURCE_KINDS.join('、')} 之一`);
  }
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 20) {
    throw new RangeError('batchSize 必须是 1 到 20 之间的整数（默认 5～10 张）');
  }
  return {
    kind: 'tasteprint-batch-state',
    version: 1,
    source: src,
    sourceKind,
    batchSize,
    items: []
  };
}

export function enqueueItems(state, rawItems) {
  if (!state || state.kind !== 'tasteprint-batch-state' || state.version !== 1) {
    throw new TypeError('无效的集中学习进度状态');
  }
  if (!Array.isArray(rawItems)) throw new TypeError('待入队素材必须是数组');

  const seenKeys = new Set(state.items.map(i => normalizeKey(i.key)));
  const seenTargets = new Set(state.items.map(i => normalizeKey(i.target)));
  const nextItems = state.items.map(i => ({ ...i }));
  const added = [];
  const duplicates = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') throw new TypeError('素材条目必须是对象');
    const target = nonEmpty(raw.target ?? raw.path ?? raw.url, 'target');
    const key = nonEmpty(raw.key ?? target, 'key');
    const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : key;
    const pageType = raw.pageType ?? 'product';
    if (!PAGE_TYPES.includes(pageType)) {
      throw new TypeError(`pageType 必须为 ${PAGE_TYPES.join('、')} 之一`);
    }
    const nk = normalizeKey(key);
    const nt = normalizeKey(target);
    if (seenKeys.has(nk) || seenTargets.has(nt)) {
      duplicates.push({ key, target, reason: '重复素材，已自动跳过' });
      continue;
    }
    seenKeys.add(nk);
    seenTargets.add(nt);
    const entry = {
      key,
      label,
      target,
      pageType,
      status: 'pending',
      referenceId: null,
      techniqueIds: [],
      note: ''
    };
    nextItems.push(entry);
    added.push(entry);
  }

  return {
    added,
    duplicates,
    state: { ...state, items: nextItems }
  };
}

export function nextBatch(state, limit = null) {
  if (!state || state.kind !== 'tasteprint-batch-state' || state.version !== 1) {
    throw new TypeError('无效的集中学习进度状态');
  }
  const size = limit === null || limit === undefined ? state.batchSize : limit;
  if (!Number.isInteger(size) || size < 1 || size > 20) {
    throw new RangeError('每批数量必须是 1 到 20 之间的整数');
  }
  const pending = state.items.filter(i => i.status === 'pending');
  const batch = pending.slice(0, size).map(i => ({ ...i }));
  return {
    batch,
    remainingPending: pending.length,
    afterThisBatch: Math.max(0, pending.length - batch.length),
    total: state.items.length
  };
}

export function markItem(state, key, { status, pageType = null, referenceId = null, techniqueIds = [], note = undefined } = {}) {
  if (!state || state.kind !== 'tasteprint-batch-state' || state.version !== 1) {
    throw new TypeError('无效的集中学习进度状态');
  }
  if (status !== 'done' && status !== 'skipped') {
    throw new TypeError('status 必须为 done 或 skipped');
  }
  if (pageType !== null && !PAGE_TYPES.includes(pageType)) {
    throw new TypeError(`pageType 必须为 ${PAGE_TYPES.join('、')} 之一`);
  }
  const nk = normalizeKey(nonEmpty(key, 'key'));
  const idx = state.items.findIndex(i => normalizeKey(i.key) === nk);
  if (idx === -1) throw new Error(`队列中找不到素材：${key}`);

  const cleanTechs = Array.isArray(techniqueIds)
    ? [...new Set(techniqueIds.map(t => String(t).trim()).filter(Boolean))]
    : [];
  const nextItems = state.items.map((item, i) => {
    if (i !== idx) return { ...item };
    return {
      ...item,
      status,
      pageType: pageType || item.pageType,
      referenceId: referenceId ? String(referenceId).trim() : item.referenceId,
      techniqueIds: cleanTechs.length ? cleanTechs : item.techniqueIds,
      note: typeof note === 'string' ? note.trim() : item.note
    };
  });

  return {
    updated: nextItems[idx],
    state: { ...state, items: nextItems }
  };
}

export function summarizeBatch(state) {
  if (!state || state.kind !== 'tasteprint-batch-state' || state.version !== 1 || !Array.isArray(state.items)) {
    throw new TypeError('无效的集中学习进度状态');
  }
  const counts = { total: state.items.length, pending: 0, done: 0, skipped: 0 };
  const byType = { product: 0, marketing: 0, concept: 0 };
  const techniqueSet = new Set();

  for (const item of state.items) {
    counts[item.status] = (counts[item.status] ?? 0) + 1;
    if (item.status === 'done') {
      byType[item.pageType] = (byType[item.pageType] ?? 0) + 1;
      for (const id of item.techniqueIds || []) techniqueSet.add(id);
    }
  }
  return {
    source: state.source,
    sourceKind: state.sourceKind,
    batchSize: state.batchSize,
    counts,
    byType,
    techniqueIds: [...techniqueSet].sort()
  };
}

const KIND_LABEL = { folder: '本地截图文件夹', urls: '网址列表', board: '画板 / 合集页' };
const TYPE_LABEL = { product: '真实产品界面', marketing: '营销页面', concept: '概念图' };
const STATUS_LABEL = { pending: '待学', done: '已学', skipped: '跳过' };
const cell = v => String(v ?? '').replace(/\s+/g, ' ').replace(/\|/g, '｜');

export function renderProgressMarkdown(state) {
  const sum = summarizeBatch(state);
  const lines = [
    '# 集中学习进度',
    '',
    '> 集中学习只往技巧库（`techniques.md` / `reuse.md`）沉淀结构招数，**绝不自动修改个人审美偏好（`taste.md`）**。中断后可随时续学。',
    '',
    `- **来源**：${cell(sum.source)}（${KIND_LABEL[sum.sourceKind] || sum.sourceKind}）`,
    `- **每批上限**：${sum.batchSize} 张`,
    `- **进度**：共 ${sum.counts.total} 项 · 已学 ${sum.counts.done} · 跳过 ${sum.counts.skipped} · 待学 ${sum.counts.pending}`,
    `- **已学分类**：真实产品界面 ${sum.byType.product} · 营销页面 ${sum.byType.marketing} · 概念图 ${sum.byType.concept}`,
    `- **沉淀技巧**：${sum.techniqueIds.length ? sum.techniqueIds.join('、') : '暂无'}`,
    '',
    '| 素材 | 类型 | 状态 | 参考编号 | 沉淀技巧 | 备注 |',
    '|---|---|---|---|---|---|'
  ];
  for (const item of state.items) {
    const techs = item.techniqueIds && item.techniqueIds.length ? item.techniqueIds.join('、') : '—';
    lines.push(
      `| ${cell(item.label)} | ${TYPE_LABEL[item.pageType] || item.pageType} | ${STATUS_LABEL[item.status] || item.status} | ${cell(item.referenceId || '—')} | ${cell(techs)} | ${cell(item.note || '—')} |`
    );
  }
  if (state.items.length === 0) lines.push('| 暂无待学素材 | — | — | — | — | — |');
  return lines.join('\n') + '\n';
}
