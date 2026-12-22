// Pure audit post-processing & newly-modified source hardcoded-value scanner.
// Deterministic pure module without host APIs.

const SEVERITY_ORDER = { blocking: 0, rough: 1, detail: 2 };
const SEVERITY_LABEL = { blocking: '阻断', rough: '明显', detail: '细节' };

const THEME_FILE = /(?:^|[\\/])(?:theme|tokens)\.(?:css|scss|less|js|mjs|ts|json)$/i;
const SCRIPT_FILE = /\.(?:[cm]?js|jsx|tsx|ts)$/i;
const COLOR_LITERAL = /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(?:rgba?|hsla?|oklch)\s*\([^)]+\)/gi;
const PX_LITERAL = /\b(\d+(?:\.\d+)?)px\b/gi;
const NATIVE_SELECT_TAG = /<select\b([^>]*)>/gi;
const NATIVE_POPUP_INPUT_TAG = /<input\b([^>]*\btype\s*=\s*(?:["']?(?:date|time|datetime-local|month|week|color)["']?)[^>]*)>/gi;
const IS_HIDDEN_PROXY_ATTRS = /(?:\baria-hidden\s*=\s*(?:["']true["']|\{\s*true\s*\}))[\s\S]*(?:\btabindex\s*=\s*(?:["']-1["']|\{\s*-1\s*\})|\btabIndex\s*=\s*(?:["']-1["']|\{\s*-1\s*\}))|(?:\btabindex\s*=\s*(?:["']-1["']|\{\s*-1\s*\})|\btabIndex\s*=\s*(?:["']-1["']|\{\s*-1\s*\}))[\s\S]*(?:\baria-hidden\s*=\s*(?:["']true["']|\{\s*true\s*\}))/i;
const JS_STYLE_PROP = /\b(?:color|background(?:Color)?|border(?:Top|Right|Bottom|Left)?(?:Color|Width|Radius)?|padding(?:Top|Right|Bottom|Left)?|margin(?:Top|Right|Bottom|Left)?|gap|rowGap|columnGap|fontSize|lineHeight|width|height|minWidth|maxWidth|minHeight|maxHeight|top|right|bottom|left|outline(?:Width|Offset|Color)?|boxShadow)\s*[:=]\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/gi;

function stripComments(source, isHtml, isScript) {
  let out = source.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  if (isHtml) out = out.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
  if (isScript) out = out.replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  return out;
}

function extractScriptStyleChunks(line) {
  const parts = [];
  for (const m of line.matchAll(/\bstyle\s*=\s*\{\{([^}]*)\}\}/g)) parts.push(m[1]);
  for (const m of line.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) parts.push(m[1] ?? m[2] ?? '');
  for (const m of line.matchAll(/\.style\.cssText\s*[+]?=\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/g)) {
    parts.push(m[1] ?? m[2] ?? m[3] ?? '');
  }
  for (const m of line.matchAll(/\.style\.([a-zA-Z]+)\s*=\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/g)) {
    parts.push(`${m[1]}: ${m[2] ?? m[3] ?? m[4] ?? ''}`);
  }
  for (const m of line.matchAll(JS_STYLE_PROP)) {
    parts.push(m[0]);
  }
  return parts.join('; ');
}

/**
 * Scan ONLY newly created or modified files (excluding theme/token definitions)
 * for hardcoded colors and hardcoded pixel sizes.
 */
export function scanSourceHardcoded(files) {
  if (!Array.isArray(files)) throw new TypeError('files 必须是数组');
  const issues = [];
  for (const file of files) {
    if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') continue;
    if (THEME_FILE.test(file.path)) continue;
    const isHtml = /\.html?$/i.test(file.path);
    const isScript = SCRIPT_FILE.test(file.path);
    const isMarkup = isHtml || /\.[jt]sx$/i.test(file.path);
    const cleaned = stripComments(file.content, isHtml, isScript);
    const lines = cleaned.split('\n');

    let inStyle = !isHtml && !isScript;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (isMarkup && !inStyle) {
        for (const m of line.matchAll(NATIVE_SELECT_TAG)) {
          if (IS_HIDDEN_PROXY_ATTRS.test(m[1]) || /\bhidden\b/i.test(m[1])) continue;
          issues.push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: `${file.path}:${i + 1}`,
            message: '源码中直接使用了原生 <select> 下拉控件（会弹出随系统变化的默认菜单）',
            fix: '改用自定义样式的下拉浮层组件，仅提交用的原生代理控件需设 tabindex="-1" aria-hidden="true" 并隐藏',
            box: null
          });
        }
        for (const m of line.matchAll(NATIVE_POPUP_INPUT_TAG)) {
          if (IS_HIDDEN_PROXY_ATTRS.test(m[1]) || /\bhidden\b/i.test(m[1])) continue;
          const typeMatch = /\btype\s*=\s*["']?([a-z-]+)["']?/i.exec(m[1]);
          const typeName = typeMatch ? typeMatch[1].toLowerCase() : 'date';
          issues.push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: `${file.path}:${i + 1}`,
            message: `源码中直接使用了原生 <input type="${typeName}"> 控件（会弹出随系统变化的默认选择器）`,
            fix: '改用自定义样式的日期/时间/取色浮层组件，仅提交用的原生代理控件需设 tabindex="-1" aria-hidden="true" 并隐藏',
            box: null
          });
        }
      }
      let cssChunk = '';

      if (isScript) {
        cssChunk = extractScriptStyleChunks(line);
      } else if (!isHtml) {
        cssChunk = line;
      } else {
        const openMatch = /<style\b[^>]*>/i.exec(line);
        const closeMatch = /<\/style>/i.exec(line);
        if (openMatch && closeMatch && closeMatch.index > openMatch.index) {
          cssChunk = line.slice(openMatch.index + openMatch[0].length, closeMatch.index);
          inStyle = false;
        } else if (openMatch) {
          cssChunk = line.slice(openMatch.index + openMatch[0].length);
          inStyle = true;
        } else if (closeMatch) {
          cssChunk = line.slice(0, closeMatch.index);
          inStyle = false;
        } else if (inStyle) {
          cssChunk = line;
        } else {
          // Extract only inline style="..." attribute values so prose text on the same line never false-triggers.
          const inlineParts = [...line.matchAll(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)]
            .map(m => m[1] ?? m[2] ?? '');
          cssChunk = inlineParts.join('; ');
        }
      }

      if (!cssChunk || !cssChunk.trim()) continue;
      // Strip @media condition headers (keeping rule bodies on the same line) and custom property definitions.
      const scanTarget = cssChunk
        .replace(/@media\b[^{]*/gi, '')
        .replace(/--[\w-]+\s*:[^;{}]+;?/g, '');

      const colorMatches = scanTarget.match(COLOR_LITERAL);
      if (colorMatches) {
        issues.push({
          rule: 'check:hardcoded-color',
          severity: 'rough',
          selector: `${file.path}:${i + 1}`,
          message: `源码中直接写死了颜色（${colorMatches.slice(0, 3).join('、')}）`,
          fix: '改为引用主题 CSS 变量（如 var(--tp-text)、var(--tp-surface-subtle)）',
          box: null
        });
      }

      // Allow 2px focus ring width/offset while keeping color scanning intact.
      const pxTarget = scanTarget.replace(
        /\boutline(?:-(?:width|offset))?\s*:[^;{}]*?\b2px\b/gi,
        m => m.replace(/\b2px\b/gi, '')
      );

      const pxMatches = [...pxTarget.matchAll(PX_LITERAL)]
        .map(m => ({ raw: m[0], val: parseFloat(m[1]) }))
        .filter(m => m.val !== 0 && m.val !== 1);
      if (pxMatches.length) {
        issues.push({
          rule: 'check:hardcoded-px',
          severity: 'detail',
          selector: `${file.path}:${i + 1}`,
          message: `源码中直接写死了像素尺寸（${pxMatches.slice(0, 3).map(m => m.raw).join('、')}）`,
          fix: '改为引用间距、圆角、字号或控件高度变量（如 var(--tp-space-3)）',
          box: null
        });
      }
    }
  }
  return issues;
}

/**
 * Deduplicate, sort by severity, and cap at maxIssues (default 10) for concise reporting.
 * Accepts a single page audit report, an array of multi-viewport/theme reports, or null.
 */
export function summarizeAudit(report, { sourceIssues = [], maxIssues = 10 } = {}) {
  const reports = Array.isArray(report) ? report : (report ? [report] : []);
  for (const r of reports) {
    if (!r || r.kind !== 'tasteprint-audit' || r.version !== 1) {
      throw new TypeError('不是 Tasteprint 检查脚本（第 1 版）的结果');
    }
  }
  if (!Number.isInteger(maxIssues) || maxIssues < 1) {
    throw new RangeError('maxIssues 必须是正整数');
  }
  const multi = reports.length > 1;
  const pageIssues = reports.flatMap(r => {
    const vp = r.viewport ? `${r.viewport.width}×${r.viewport.height}` : '';
    const tag = [vp, r.theme || ''].filter(Boolean).join(' ');
    return (r.issues || []).map(item => (
      multi && tag
        ? { ...item, selector: `[${tag}] ${item.selector || 'page'}` }
        : item
    ));
  });
  const combined = [...pageIssues, ...sourceIssues];
  const deduped = new Map();

  for (const item of combined) {
    const severity = Object.hasOwn(SEVERITY_ORDER, item.severity) ? item.severity : 'detail';
    const key = `${item.rule}|${item.selector}|${item.message}`;
    const existing = deduped.get(key);
    if (existing) {
      existing.occurrences += 1;
    } else {
      deduped.set(key, {
        rule: item.rule,
        severity,
        selector: item.selector || 'page',
        message: item.message,
        fix: item.fix || '',
        box: item.box || null,
        occurrences: 1
      });
    }
  }

  const sorted = [...deduped.values()].sort((a, b) =>
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
    b.occurrences - a.occurrences ||
    (a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : 0) ||
    (a.selector < b.selector ? -1 : a.selector > b.selector ? 1 : 0)
  );

  const counts = { blocking: 0, rough: 0, detail: 0 };
  for (const item of sorted) counts[item.severity] += 1;

  const top = sorted.slice(0, maxIssues);
  const summaryLines = top.length === 0
    ? ['检查通过，未发现明显问题。']
    : [
      `共发现 ${sorted.length} 类问题（阻断 ${counts.blocking}、明显 ${counts.rough}、细节 ${counts.detail}），列出最关键的 ${top.length} 条：`,
      ...top.map((item, idx) =>
        `${idx + 1}. [${SEVERITY_LABEL[item.severity]}] ${item.selector}：${item.message}${item.occurrences > 1 ? `（同处 ${item.occurrences} 项）` : ''} → ${item.fix}`
      )
    ];

  const primary = reports[0] || null;
  return {
    kind: 'tasteprint-audit-summary',
    version: 1,
    passed: counts.blocking === 0 && counts.rough === 0,
    viewport: primary?.viewport || null,
    theme: primary?.theme || null,
    ...(multi ? { environments: reports.map(r => ({ viewport: r.viewport || null, theme: r.theme || null })) } : {}),
    counts,
    totalFound: sorted.length,
    truncated: sorted.length > maxIssues,
    issues: top,
    textSummary: summaryLines.join('\n')
  };
}
