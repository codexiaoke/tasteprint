// Pure preference & conflict-priority resolution engine (deterministic, no host APIs).
import { normalizeKnobs } from './tokens.js';

export const FORMAT_VERSION = 1;

const KNOB_KEYS = new Set(['density', 'radius', 'neutral', 'accent', 'contrast', 'motion']);
const SCOPES = new Set(['candidate', 'global', 'project']);
const NON_PREF_SOURCES = new Set(['deferred', 'reference-only']);

function nonEmpty(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${field} 必须是非空文字`);
  }
  return value.trim();
}

export function parseDecisionsJsonl(text) {
  if (!text || !text.trim()) return [];
  return text.split('\n').filter(line => line.trim()).map((line, i) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new Error(`偏好记录第 ${i + 1} 行不是有效的 JSON`);
    }
  });
}

export function serializeDecisionsJsonl(decisions) {
  return decisions.map(d => JSON.stringify(d)).join('\n') + (decisions.length ? '\n' : '');
}

export function nextDecisionId(decisions) {
  const max = decisions.reduce((acc, item) => {
    const m = /^D(\d+)$/.exec(item.id || '');
    return m ? Math.max(acc, Number(m[1])) : acc;
  }, 0);
  return 'D' + String(max + 1).padStart(3, '0');
}

function normalizeValue(baseline, key, value) {
  if (!baseline) return value;
  const normalized = normalizeKnobs(baseline, { [key]: value });
  return normalized[key];
}

/**
 * Record one explicit user preference choice (or reject non-preference signals).
 */
export function recordDecision(decisions, input, baseline = null) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('偏好记录必须是 JSON 对象');
  }
  if (input.userDeferred === true || NON_PREF_SOURCES.has(input.sourceKind)) {
    return {
      recorded: false,
      reason: input.sourceKind === 'reference-only'
        ? '仅发送参考图不代表长期喜好，不记入个人偏好'
        : '用户让 AI 自行决定（“你决定吧”），采用推荐值但不记入个人偏好',
      decisions: decisions.map(d => ({ ...d })),
      upgradeSuggestion: null
    };
  }
  const kind = input.kind ?? 'knob';
  if (kind !== 'knob' && kind !== 'rule') {
    throw new TypeError('kind 必须为 knob 或 rule');
  }
  const scope = input.scope ?? 'candidate';
  if (!SCOPES.has(scope)) {
    throw new TypeError('scope 必须为 candidate、global 或 project');
  }
  const key = nonEmpty(input.key, 'key');
  if (kind === 'knob' && !KNOB_KEYS.has(key)) {
    throw new TypeError(`未知旋钮：${key}`);
  }
  const value = kind === 'knob'
    ? normalizeValue(baseline, key, input.value)
    : nonEmpty(String(input.value ?? ''), 'value');
  const project = nonEmpty(input.project, 'project');
  const quote = nonEmpty(input.quote, 'quote');

  const entry = {
    id: nextDecisionId(decisions),
    action: 'set',
    kind,
    key,
    value,
    scope,
    project,
    productType: typeof input.productType === 'string' && input.productType.trim() ? input.productType.trim() : null,
    page: typeof input.page === 'string' && input.page.trim() ? input.page.trim() : null,
    sourceKind: input.sourceKind ?? 'explicit',
    quote
  };
  const next = [...decisions, entry];
  const summary = summarizeTaste(next);
  const upgradeSuggestion = summary.upgradeSuggestions.find(
    s => s.kind === entry.kind && s.key === entry.key && String(s.value) === String(entry.value)
  ) || null;
  return { recorded: true, entry, decisions: next, upgradeSuggestion };
}

/**
 * Revoke a previously recorded preference by ID without losing audit history.
 */
export function revokeDecision(decisions, targetId, reason = '用户撤回') {
  const id = nonEmpty(targetId, 'targetId');
  const target = decisions.find(d => d.id === id && d.action === 'set');
  if (!target) throw new Error(`找不到编号为 ${id} 的偏好记录`);
  const already = decisions.some(d => d.action === 'revoke' && d.targetId === id);
  if (already) throw new Error(`偏好记录 ${id} 已经被撤回`);
  const entry = {
    id: nextDecisionId(decisions),
    action: 'revoke',
    targetId: id,
    reason: typeof reason === 'string' && reason.trim() ? reason.trim() : '用户撤回'
  };
  return { entry, decisions: [...decisions, entry] };
}

/**
 * Replay decision log into active global, candidate, project-scoped preferences & upgrade prompts.
 */
export function summarizeTaste(decisions) {
  const revoked = new Set();
  for (const d of decisions) {
    if (d.action === 'revoke' && d.targetId) revoked.add(d.targetId);
  }
  const active = decisions.filter(d => d.action === 'set' && !revoked.has(d.id));

  const global = { knobs: {}, rules: new Map() };
  const candidate = { knobs: {}, rules: new Map() };
  const projects = {};
  const candidateHistory = new Map(); // kind|key|value -> { projects: Set, ids: [] }

  for (const d of active) {
    if (d.scope === 'global') {
      if (d.kind === 'knob') global.knobs[d.key] = d;
      else global.rules.set(d.key, d);
    } else if (d.scope === 'candidate') {
      if (d.kind === 'knob') candidate.knobs[d.key] = d;
      else candidate.rules.set(d.key, d);
      const histKey = `${d.kind}|${d.key}|${d.value}`;
      const h = candidateHistory.get(histKey) ?? {
        kind: d.kind, key: d.key, value: d.value, projects: new Set(), ids: []
      };
      h.projects.add(d.project);
      h.ids.push(d.id);
      candidateHistory.set(histKey, h);
    } else if (d.scope === 'project') {
      const p = projects[d.project] ?? { knobs: {}, rules: new Map() };
      if (d.kind === 'knob') p.knobs[d.key] = d;
      else p.rules.set(d.key, d);
      projects[d.project] = p;
    }
  }

  const upgradeSuggestions = [];
  for (const h of candidateHistory.values()) {
    if (h.projects.size < 2) continue;
    const alreadyGlobal = h.kind === 'knob'
      ? global.knobs[h.key] && String(global.knobs[h.key].value) === String(h.value)
      : global.rules.has(h.key) && String(global.rules.get(h.key).value) === String(h.value);
    if (alreadyGlobal) continue;
    const projList = [...h.projects].sort();
    upgradeSuggestions.push({
      kind: h.kind,
      key: h.key,
      value: h.value,
      projects: projList,
      ids: h.ids,
      prompt: `你在 ${projList.length} 个不同项目（${projList.join('、')}）都选择了 ${h.key}=${h.value}，要升级为你的长期全局偏好吗？`
    });
  }

  const mapToArray = map => [...map.values()];
  const projectsOut = {};
  for (const [name, p] of Object.entries(projects)) {
    projectsOut[name] = { knobs: p.knobs, rules: mapToArray(p.rules) };
  }

  return {
    formatVersion: FORMAT_VERSION,
    global: { knobs: global.knobs, rules: mapToArray(global.rules) },
    candidate: { knobs: candidate.knobs, rules: mapToArray(candidate.rules) },
    projects: projectsOut,
    upgradeSuggestions,
    revokedIds: [...revoked]
  };
}

const KNOB_LABEL = {
  density: '密度', radius: '圆角', neutral: '中性色倾向',
  accent: '强调色', contrast: '对比度', motion: '动效'
};

const cell = v => String(v ?? '').replace(/\s+/g, ' ').replace(/\|/g, '｜');

export function renderTasteMarkdown(summary) {
  const lines = [
    '# 个人审美偏好',
    '',
    '> 由 `~/.tasteprint/decisions.jsonl` 自动汇总。每条均可查来源、随时修改或撤回。仅记录明确选择，不因发参考图或集中学习自动改写。',
    '',
    '## 长期全局偏好',
    ''
  ];

  const gKnobs = Object.values(summary.global.knobs);
  const gRules = summary.global.rules;
  if (gKnobs.length === 0 && gRules.length === 0) {
    lines.push('暂无已确认的长期全局偏好。', '');
  } else {
    lines.push('| 编号 | 类型 | 维度 | 偏好值 | 来源项目 | 原话 |', '|---|---|---|---|---|---|');
    for (const d of gKnobs) {
      lines.push(`| ${d.id} | 旋钮 | ${KNOB_LABEL[d.key] || cell(d.key)} | \`${cell(d.value)}\` | ${cell(d.project)} | ${cell(d.quote)} |`);
    }
    for (const d of gRules) {
      lines.push(`| ${d.id} | 规则 | ${cell(d.key)} | ${cell(d.value)} | ${cell(d.project)} | ${cell(d.quote)} |`);
    }
    lines.push('');
  }

  lines.push('## 候选偏好（跨 2 个项目同选后会提议升级）', '');
  const cKnobs = Object.values(summary.candidate.knobs);
  const cRules = summary.candidate.rules;
  if (cKnobs.length === 0 && cRules.length === 0) {
    lines.push('暂无候选偏好。', '');
  } else {
    lines.push('| 编号 | 类型 | 维度 | 偏好值 | 来源项目 | 原话 |', '|---|---|---|---|---|---|');
    for (const d of cKnobs) {
      lines.push(`| ${d.id} | 旋钮 | ${KNOB_LABEL[d.key] || cell(d.key)} | \`${cell(d.value)}\` | ${cell(d.project)} | ${cell(d.quote)} |`);
    }
    for (const d of cRules) {
      lines.push(`| ${d.id} | 规则 | ${cell(d.key)} | ${cell(d.value)} | ${cell(d.project)} | ${cell(d.quote)} |`);
    }
    lines.push('');
  }

  if (summary.upgradeSuggestions.length) {
    lines.push('## 可升级为全局的提议', '');
    for (const u of summary.upgradeSuggestions) {
      lines.push(`- ${u.prompt}（记录：${u.ids.join('、')}）`);
    }
    lines.push('');
  }

  const projectNames = Object.keys(summary.projects).sort();
  if (projectNames.length) {
    lines.push('## 各项目单独覆盖（不影响全局偏好）', '');
    for (const name of projectNames) {
      const p = summary.projects[name];
      lines.push(`### ${name}`, '');
      for (const d of Object.values(p.knobs)) {
        lines.push(`- [${d.id}] ${KNOB_LABEL[d.key] || d.key}：\`${d.value}\`（原话：${d.quote}）`);
      }
      for (const d of p.rules) {
        lines.push(`- [${d.id}] 规则「${d.key}」：${d.value}（原话：${d.quote}）`);
      }
      lines.push('');
    }
  }
  return lines.join('\n').trimEnd() + '\n';
}

/**
 * Resolve final knobs according to the 6-level conflict priority:
 * 1. explicit > 2. projectDirection > 3. reference > 4. global taste > 5. candidate taste > 6. baseline default.
 */
export function resolveKnobs({
  baseline,
  explicit = {},
  projectDirection = {},
  reference = {},
  tasteSummary = null,
  project = null
}) {
  const projectSaved = (project && tasteSummary?.projects?.[project]?.knobs) || {};
  const globalSaved = tasteSummary?.global?.knobs || {};
  const candidateSaved = tasteSummary?.candidate?.knobs || {};

  const rawKnobs = {};
  const provenance = {};
  const askUser = [];
  const conflictsWithGlobal = [];

  for (const key of Object.keys(baseline.defaults)) {
    let value;
    let priority;
    let source;
    let detail;

    if (Object.hasOwn(explicit, key) && explicit[key] !== undefined && explicit[key] !== null) {
      value = explicit[key]; priority = 1; source = 'explicit'; detail = '用户本次明确要求';
    } else if (Object.hasOwn(projectDirection, key) && projectDirection[key] !== undefined && projectDirection[key] !== null) {
      value = projectDirection[key]; priority = 2; source = 'project'; detail = '项目已定设计方向';
    } else if (Object.hasOwn(projectSaved, key)) {
      value = projectSaved[key].value; priority = 2; source = 'project'; detail = `项目记录 ${projectSaved[key].id}`;
    } else if (Object.hasOwn(reference, key) && reference[key] !== undefined && reference[key] !== null) {
      value = reference[key]; priority = 3; source = 'reference'; detail = '本次参考提取';
    } else if (Object.hasOwn(globalSaved, key)) {
      value = globalSaved[key].value; priority = 4; source = 'global-taste'; detail = `长期全局偏好 ${globalSaved[key].id}`;
    } else if (Object.hasOwn(candidateSaved, key)) {
      value = candidateSaved[key].value; priority = 5; source = 'candidate-taste'; detail = `候选偏好 ${candidateSaved[key].id}`;
    } else {
      value = baseline.defaults[key]; priority = 6; source = 'baseline-default'; detail = '基准默认值';
    }

    rawKnobs[key] = value;
    provenance[key] = { value, priority, source, detail };
    if (priority >= 5) {
      askUser.push({ knob: key, current: value, reason: detail });
    }
  }

  const knobs = normalizeKnobs(baseline, rawKnobs);
  for (const key of Object.keys(knobs)) {
    provenance[key].value = knobs[key];
    if (Object.hasOwn(globalSaved, key) && provenance[key].priority <= 3 &&
      String(globalSaved[key].value) !== String(knobs[key])) {
      conflictsWithGlobal.push({
        knob: key,
        used: knobs[key],
        usedFrom: provenance[key].detail,
        globalValue: globalSaved[key].value,
        note: `本次按${provenance[key].detail}将${KNOB_LABEL[key] || key}设为 ${knobs[key]}，未改动你的全局偏好（${globalSaved[key].value}）`
      });
    }
  }

  return { knobs, provenance, askUser, conflictsWithGlobal };
}

export function migrateStore(fromVersion, decisionsText) {
  if (fromVersion === FORMAT_VERSION) {
    return { migrated: false, version: FORMAT_VERSION, decisions: parseDecisionsJsonl(decisionsText) };
  }
  if (fromVersion === 0 || fromVersion === null || fromVersion === undefined) {
    return { migrated: true, version: FORMAT_VERSION, decisions: parseDecisionsJsonl(decisionsText) };
  }
  if (fromVersion > FORMAT_VERSION) {
    throw new Error(`本机偏好数据版本（v${fromVersion}）高于当前 Tasteprint 支持的版本（v${FORMAT_VERSION}），请先升级 Tasteprint`);
  }
  throw new Error(`不支持从版本 v${fromVersion} 迁移`);
}
