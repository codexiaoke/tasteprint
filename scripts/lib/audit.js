// Pure audit post-processing & newly-modified source hardcoded-value scanner.
// Deterministic pure module without host APIs.

const SEVERITY_ORDER = { blocking: 0, rough: 1, detail: 2 };
const SEVERITY_LABEL = { blocking: '阻断', rough: '明显', detail: '细节' };

const THEME_FILE = /(?:^|[\\/])(?:theme|tokens|overrides)\.(?:css|scss|less|js|mjs|ts|json)$/i;
const SCRIPT_FILE = /\.(?:[cm]?js|jsx|tsx|ts)$/i;
const COLOR_LITERAL = /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(?:rgba?|hsla?|oklch)\s*\([^)]+\)/gi;
const NAMED_COLOR_LITERAL = /(?:^|[:\s,(])(white|black|red|blue|green|gray|grey|orange|yellow|purple|pink|silver)(?=[\s;,)]|$)/gi;
const PX_LITERAL = /(?<![\w.])(\d+(?:\.\d+)?|\.\d+)px\b/gi;
const REM_LITERAL = /(?<![\w.])(\d+(?:\.\d+)?|\.\d+)rem\b/gi;
const NATIVE_SELECT_TAG = /<select\b([^>]*)>/gi;
const NATIVE_DATALIST_TAG = /<datalist\b([^>]*)>/gi;
const NATIVE_POPUP_INPUT_TAG = /<input\b([^>]*\btype\s*=\s*(?:["']?(?:date|time|datetime-local|month|week|color|file|number)["']?)[^>]*)>/gi;
const REPORT_VALIDITY_CALL = /\.reportValidity\s*\(/g;
const IS_VISUALLY_HIDDEN_FILE = /\bhidden\b|\b(?:class|className)\s*=\s*["'][^"']*(?:sr-only|visually-hidden)[^"']*["']|\bstyle\s*=\s*["'][^"']*display\s*:\s*none/i;
const DIALOG_PICKER_TAG = /<dialog\b([^>]*)>/gi;
const DIALOG_PICKER_HINT = /\b(?:id|class|className|aria-label)\s*=\s*["'][^"']*(?:picker|calendar|date|select|dropdown|日历|日期|下拉)[^"']*["']/i;
const FORM_BLOCK = /<form\b([^>]*)>([\s\S]*?)<\/form>/gi;
const FORM_CONSTRAINTS = /\b(?:required|pattern\s*=|min\s*=|max\s*=|minlength\s*=|maxlength\s*=|type\s*=\s*["']?(?:email|url|number)["']?)\b/i;
const IS_HIDDEN_PROXY_ATTRS = /(?:\baria-hidden\s*=\s*(?:["']true["']|\{\s*true\s*\}))[\s\S]*(?:\btabindex\s*=\s*(?:["']-1["']|\{\s*-1\s*\})|\btabIndex\s*=\s*(?:["']-1["']|\{\s*-1\s*\}))|(?:\btabindex\s*=\s*(?:["']-1["']|\{\s*-1\s*\})|\btabIndex\s*=\s*(?:["']-1["']|\{\s*-1\s*\}))[\s\S]*(?:\baria-hidden\s*=\s*(?:["']true["']|\{\s*true\s*\}))/i;
const JS_STYLE_PROP = /\b(?:color|background(?:Color)?|border(?:Top|Right|Bottom|Left)?(?:Color|Width|Radius)?|padding(?:Top|Right|Bottom|Left)?|margin(?:Top|Right|Bottom|Left)?|gap|rowGap|columnGap|fontSize|lineHeight|width|height|minWidth|maxWidth|minHeight|maxHeight|top|right|bottom|left|outline(?:Width|Offset|Color)?|boxShadow)\s*[:=]\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/gi;

function stripComments(source, isHtml, isScript) {
  let out = source.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  if (isHtml) out = out.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
  if (isScript) out = out.replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  return out;
}

function stripCssCustomProps(css) {
  // Preserve line count while ignoring single- and multi-line CSS custom property declarations (--token: ...;).
  return css.replace(/(?<![\w-])--[\w-]+\s*:[^;{}]+;?/g, m => m.replace(/[^\n]/g, ' '));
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
    // Strip custom property declarations across full CSS / <style> blocks so multi-line :root extensions are cleanly supported.
    const normalized = !isHtml && !isScript
      ? stripCssCustomProps(cleaned)
      : isHtml
        ? cleaned.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a, b, c) => a + stripCssCustomProps(b) + c)
        : cleaned;
    const lines = normalized.split('\n');

    let inStyle = !isHtml && !isScript;
    let htmlStyleText = '';

    if (isMarkup) {
      for (const m of cleaned.matchAll(FORM_BLOCK)) {
        const attrs = m[1] || '';
        const body = m[2] || '';
        if (/\b(?:novalidate|noValidate)\b/.test(attrs)) continue;
        if (!FORM_CONSTRAINTS.test(body)) continue;
        const lineNo = cleaned.slice(0, m.index).split('\n').length;
        issues.push({
          rule: 'check:native-control',
          severity: 'rough',
          selector: `${file.path}:${lineNo}`,
          message: '表单未设置 novalidate，提交时会弹出随系统变化的浏览器默认校验气泡',
          fix: '给 <form> 加上 novalidate，并在字段下方用项目样式提示校验错误',
          box: null
        });
      }
    }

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
        for (const m of line.matchAll(NATIVE_DATALIST_TAG)) {
          issues.push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: `${file.path}:${i + 1}`,
            message: '源码中使用了原生 <datalist> 联想菜单（会弹出随系统变化的默认下拉列表）',
            fix: '改用自定义样式的联想浮层组件（保持键盘上下选择与 ARIA 语义）',
            box: null
          });
        }
        for (const m of line.matchAll(NATIVE_POPUP_INPUT_TAG)) {
          if (IS_HIDDEN_PROXY_ATTRS.test(m[1]) || /\bhidden\b/i.test(m[1])) continue;
          const typeMatch = /\btype\s*=\s*["']?([a-z-]+)["']?/i.exec(m[1]);
          const typeName = typeMatch ? typeMatch[1].toLowerCase() : 'date';
          if (typeName === 'file' && IS_VISUALLY_HIDDEN_FILE.test(m[1])) continue;
          const message = typeName === 'number'
            ? '源码中直接使用了原生 <input type="number"> 控件（会显示随系统变化的微调箭头）'
            : typeName === 'file'
              ? '源码中直接使用了可见的原生 <input type="file"> 控件（按钮与文案随系统变化）'
              : `源码中直接使用了原生 <input type="${typeName}"> 控件（会弹出随系统变化的默认选择器）`;
          const fix = typeName === 'number'
            ? '改用 type="text" 搭配 inputmode="decimal"（或 numeric），需要步进时使用项目样式的自绘加减按钮'
            : typeName === 'file'
              ? '改为自绘上传按钮触发隐藏的原生文件输入（加 hidden 或 aria-hidden="true" tabindex="-1"），并用项目样式展示文件名'
              : '改用自定义样式的日期/时间/取色浮层组件，仅提交用的原生代理控件需设 tabindex="-1" aria-hidden="true" 并隐藏';
          issues.push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: `${file.path}:${i + 1}`,
            message,
            fix,
            box: null
          });
        }
        for (const m of line.matchAll(DIALOG_PICKER_TAG)) {
          if (!DIALOG_PICKER_HINT.test(m[1])) continue;
          issues.push({
            rule: 'check:native-control',
            severity: 'rough',
            selector: `${file.path}:${i + 1}`,
            message: '使用居中模态 <dialog> 充当日期或下拉选择器，容易与表单弹窗叠层',
            fix: '改用锚定在触发控件旁的 popover 浮层（可参考 baseline/samples/controls.js）',
            box: null
          });
        }
      }
      if ((isScript || (isHtml && !inStyle)) && REPORT_VALIDITY_CALL.test(line)) {
        REPORT_VALIDITY_CALL.lastIndex = 0;
        issues.push({
          rule: 'check:native-control',
          severity: 'rough',
          selector: `${file.path}:${i + 1}`,
          message: '代码调用了 reportValidity()，会弹出随系统变化的浏览器原生校验气泡',
          fix: '改用字段下方的项目样式行内错误提示（可参考 baseline/samples/controls.js 的 bindFormValidation）',
          box: null
        });
      }
      REPORT_VALIDITY_CALL.lastIndex = 0;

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
          htmlStyleText += '\n' + cssChunk;
          inStyle = false;
        } else if (openMatch) {
          cssChunk = line.slice(openMatch.index + openMatch[0].length);
          htmlStyleText += '\n' + cssChunk;
          inStyle = true;
        } else if (closeMatch) {
          cssChunk = line.slice(0, closeMatch.index);
          htmlStyleText += '\n' + cssChunk;
          inStyle = false;
        } else if (inStyle) {
          cssChunk = line;
          htmlStyleText += '\n' + cssChunk;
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

      const colorScan = scanTarget
        .replace(/\bwhite-space\s*:[^;{}]+;?/gi, '')
        .replace(/\bfont(?:-family)?\s*:[^;{}]+;?/gi, '')
        .replace(/\bcontent\s*:\s*(?:'[^']*'|"[^"]*")/gi, '');
      const colorMatches = [
        ...(colorScan.match(COLOR_LITERAL) || []),
        ...[...colorScan.matchAll(NAMED_COLOR_LITERAL)].map(m => m[1])
      ];
      if (colorMatches.length) {
        issues.push({
          rule: 'check:hardcoded-color',
          severity: 'rough',
          selector: `${file.path}:${i + 1}`,
          message: `源码中直接写死了颜色（${colorMatches.slice(0, 3).join('、')}）`,
          fix: '改为引用主题 CSS 变量（如 var(--tp-text)、var(--tp-surface-subtle)）',
          box: null
        });
      }

      // Allow 2px focus ring width/offset and structural layout geometry (grid tracks, clamp/minmax, max-width).
      const pxTarget = scanTarget
        .replace(/\boutline(?:-(?:width|offset))?\s*:[^;{}]*?\b2px\b/gi, m => m.replace(/\b2px\b/gi, ''))
        .replace(/\b(?:grid-template-(?:columns|rows)|max-width)\s*:[^;{}]+;?/gi, '')
        .replace(/\b(?:minmax|clamp)\s*\([^)]*\)/gi, '');

      const pxMatches = [
        ...[...pxTarget.matchAll(PX_LITERAL)]
          .map(m => ({ raw: m[0], val: parseFloat(m[1]) }))
          .filter(m => m.val !== 0 && m.val !== 1),
        ...[...pxTarget.matchAll(REM_LITERAL)]
          .map(m => ({ raw: m[0], val: parseFloat(m[1]) }))
          .filter(m => m.val !== 0)
      ];
      if (pxMatches.length) {
        issues.push({
          rule: 'check:hardcoded-px',
          severity: 'detail',
          selector: `${file.path}:${i + 1}`,
          message: `源码中直接写死了像素或 rem 尺寸（${pxMatches.slice(0, 3).map(m => m.raw).join('、')}）`,
          fix: '改为引用间距、圆角、字号或控件高度变量（如 var(--tp-space-3)）',
          box: null
        });
      }
    }

    if (isHtml && htmlStyleText.trim() && (cleaned.match(/<button\b/gi) || []).length >= 2 && !/:active\b/.test(htmlStyleText)) {
      issues.push({
        rule: 'check:state-color',
        severity: 'rough',
        selector: `${file.path}:style`,
        message: '页面样式缺少 :active 按压态规则，按钮点击缺少按压反馈',
        fix: '为按钮与可点击项补充 :active 底色变化与轻微按压缩放（var(--tp-press-scale)）',
        box: null
      });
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
