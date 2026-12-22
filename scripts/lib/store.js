// Pure logic for the technique library (techniques.md + reuse.md).
// Deterministic pure module without host APIs.

const DEVICES = new Set(['desktop', 'web', 'mobile', 'all']);

function cleanText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${field} 必须是非空文字`);
  }
  return value.trim().replace(/\s+/g, ' ').replace(/\|/g, '｜');
}

// Tokenize Chinese bigrams + ASCII words for deterministic overlap detection.
function tokensOf(text) {
  const s = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const set = new Set();
  for (const part of s.split(/\s+/)) {
    if (!part) continue;
    if (/^[\x00-\x7F]+$/.test(part)) {
      if (part.length >= 2) set.add(part);
    } else {
      for (let i = 0; i < part.length - 1; i++) set.add(part.slice(i, i + 2));
      if (part.length === 1) set.add(part);
    }
  }
  return set;
}

function similarity(a, b) {
  const sa = tokensOf(a);
  const sb = tokensOf(b);
  if (!sa.size || !sb.size) return 0;
  let shared = 0;
  for (const t of sa) if (sb.has(t)) shared++;
  return shared / (sa.size + sb.size - shared);
}

export function normalizeTechnique(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('技巧条目必须是 JSON 对象');
  }
  const device = input.device ?? 'desktop';
  if (!DEVICES.has(device)) {
    throw new TypeError('device 必须为 desktop、web、mobile 或 all 之一');
  }
  const tags = Array.isArray(input.tags)
    ? [...new Set(input.tags.filter(t => typeof t === 'string' && t.trim()).map(t => t.trim()))]
    : undefined;
  return {
    problem: cleanText(input.problem, 'problem'),
    technique: cleanText(input.technique, 'technique'),
    scope: cleanText(input.scope, 'scope'),
    source: cleanText(input.source, 'source'),
    device,
    ...(tags && tags.length ? { tags } : {})
  };
}

export function parseTechniquesJsonl(text) {
  if (!text || !text.trim()) return [];
  return text.split('\n').filter(line => line.trim()).map((line, i) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new Error(`技巧库第 ${i + 1} 行不是有效的 JSON`);
    }
  });
}

export function nextTechniqueId(existing) {
  const max = existing.reduce((acc, item) => {
    const m = /^T(\d+)$/.exec(item.id || '');
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 0);
  return 'T' + String(max + 1).padStart(2, '0');
}

/**
 * Add 1-3 techniques from a reference, skipping duplicates against existing entries.
 * Returns { added, skipped, items }.
 */
export function addTechniques(existing, candidates, { maxPerBatch = 3 } = {}) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new TypeError('待添加的技巧必须是非空数组');
  }
  if (candidates.length > maxPerBatch) {
    throw new RangeError(`每次最多提炼 ${maxPerBatch} 条可复用技巧，避免技巧库注水`);
  }
  const items = existing.map(e => ({ ...e }));
  const added = [];
  const skipped = [];

  for (const raw of candidates) {
    const entry = normalizeTechnique(raw);
    const dup = items.find(old =>
      similarity(old.technique, entry.technique) >= 0.65 ||
      (similarity(old.problem, entry.problem) >= 0.7 && similarity(old.technique, entry.technique) >= 0.45)
    );
    if (dup) {
      skipped.push({ candidate: entry, duplicateOf: dup.id, reason: `与已有技巧 ${dup.id} 高度重复` });
      continue;
    }
    const created = { id: nextTechniqueId(items), ...entry };
    items.push(created);
    added.push(created);
  }
  return { added, skipped, items };
}

export function mergeSeedTechniques(userItems, seedItems = []) {
  const merged = userItems.map(item => ({ ...item, builtin: false }));
  for (const seed of seedItems) {
    if (!seed || typeof seed !== 'object') continue;
    const dup = merged.find(u =>
      similarity(u.technique, seed.technique || '') >= 0.65 ||
      (similarity(u.problem, seed.problem || '') >= 0.7 && similarity(u.technique, seed.technique || '') >= 0.45)
    );
    if (!dup) merged.push({ ...seed, builtin: true });
  }
  return merged;
}

export function searchTechniques(items, query, { device = null, limit = 10 } = {}) {
  const filtered = items.filter(item => !device || item.device === device || item.device === 'all');
  if (typeof query !== 'string' || !query.trim()) {
    return filtered.slice(0, limit);
  }
  const q = query.trim().toLowerCase();
  const qParts = q.split(/\s+/).filter(Boolean);
  const qTokens = tokensOf(q);
  return filtered
    .map(item => {
      const tags = Array.isArray(item.tags) ? item.tags.join(' ') : '';
      const hay = `${item.problem} ${item.technique} ${item.scope} ${item.source} ${tags}`.toLowerCase();
      let score = 0;
      if (hay.includes(q)) score += 4;
      for (const part of qParts) {
        if (part.length >= 2 && tags.toLowerCase().includes(part)) score += 3;
        else if (part.length >= 2 && hay.includes(part)) score += 1.5;
      }
      const hTokens = tokensOf(hay);
      for (const t of qTokens) if (hTokens.has(t)) score += 1;
      // Slightly prefer user-learned techniques over built-in seed entries when both match.
      if (score > 0 && !item.builtin) score += 0.5;
      return { item, score };
    })
    .filter(r => r.score > 0)
    .sort((a, b) =>
      b.score - a.score ||
      Number(Boolean(a.item.builtin)) - Number(Boolean(b.item.builtin)) ||
      (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0)
    )
    .slice(0, limit)
    .map(r => r.item);
}

const DEVICE_LABEL = { desktop: '桌面', web: '网页', mobile: '移动', all: '通用' };

export function renderTechniquesMarkdown(items) {
  const lines = [
    '# 设计技巧库',
    '',
    '> 由 Tasteprint 维护。只记录可复用的结构招数，不自动影响个人审美偏好。',
    '',
    '| 编号 | 场景与问题 | 做法 | 适用范围 | 端 | 出处 |',
    '|---|---|---|---|---|---|'
  ];
  for (const item of items) {
    lines.push(`| ${item.id} | ${item.problem} | ${item.technique} | ${item.scope} | ${DEVICE_LABEL[item.device] || item.device} | ${item.source} |`);
  }
  if (items.length === 0) lines.push('| — | 暂无记录 | 学完参考后提炼 1～3 条可复用结构招数 | — | — | — |');
  return lines.join('\n') + '\n';
}

export function renderReuseMarkdown(items) {
  const groups = new Map();
  for (const item of items) {
    const group = groups.get(item.problem) ?? { ids: [], sources: new Set() };
    group.ids.push(item.id);
    group.sources.add(item.source);
    groups.set(item.problem, group);
  }
  const lines = [
    '# 问题 → 技巧检索表',
    '',
    '> 做新页面或诊断界面前先查此表，找到对应编号后到 `techniques.md` 看做法，到 `references/` 看原图。',
    '',
    '| 遇到什么问题 | 先看这些技巧 | 对照参考 |',
    '|---|---|---|'
  ];
  for (const [problem, { ids, sources }] of groups) {
    lines.push(`| ${problem} | ${ids.join('、')} | ${[...sources].join('、')} |`);
  }
  if (groups.size === 0) lines.push('| 暂无记录 | — | — |');
  return lines.join('\n') + '\n';
}
