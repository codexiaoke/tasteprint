import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanSourceHardcoded, summarizeAudit } from '../scripts/lib/audit.js';

const cli = fileURLToPath(new URL('../scripts/audit.mjs', import.meta.url));

test('源码硬编码扫描检出新增文件里的硬编码色值与像素，忽略主题文件、变量定义与 0/1px', () => {
  const issues = scanSourceHardcoded([
    {
      path: 'theme.css',
      content: ':root { --tp-canvas: #FFFFFF; --tp-space-4: 16px; }'
    },
    {
      path: 'page.css',
      content: [
        '/* #123456 24px 注释不报 */',
        ':root { --local-gap: 12px; }',
        '@media (max-width: 960px) { .box { border: 1px solid var(--tp-border); margin: 0px; } }',
        '.bad { color: #FF0000; padding: 18px; }'
      ].join('\n')
    },
    {
      path: 'view.html',
      content: '<div style="background: rgb(10, 20, 30); width: 240px;">正文里的 #FF0000 不算样式</div>'
    }
  ]);

  const rules = issues.map(i => `${i.rule}@${i.selector}`);
  assert.deepEqual(rules, [
    'check:hardcoded-color@page.css:4',
    'check:hardcoded-px@page.css:4',
    'check:hardcoded-color@view.html:1',
    'check:hardcoded-px@view.html:1'
  ]);

  // Regression: single-line <style>, single-line @media body, inline style next to prose, and 2px focus outline.
  const edge = scanSourceHardcoded([
    { path: 'single-style.html', content: '<style>.x { color: #ABCDEF; padding: 20px; }</style>' },
    { path: 'inline-prose.html', content: '<div style="color: var(--tp-text);">说明文字里提到 #FF0000 和 24px</div>' },
    { path: 'media.css', content: '@media (max-width: 960px) { .bad { color: #123456; padding: 18px; } }' },
    {
      path: 'focus.css',
      content: [
        'button:focus-visible { outline: 2px solid var(--tp-focus-ring); outline-offset: 2px; }',
        '.inset:focus-visible { outline: 2px solid var(--tp-focus-ring); outline-offset: -2px; }',
        '.bad-outline:focus-visible { outline: 2px solid #FF0000; padding: 2px; }',
        '.thick-outline:focus-visible { outline: 4px solid var(--tp-focus-ring); }'
      ].join('\n')
    }
  ]);
  assert.deepEqual(edge.map(i => `${i.rule}@${i.selector}`), [
    'check:hardcoded-color@single-style.html:1',
    'check:hardcoded-px@single-style.html:1',
    'check:hardcoded-color@media.css:1',
    'check:hardcoded-px@media.css:1',
    'check:hardcoded-color@focus.css:3',
    'check:hardcoded-px@focus.css:3',
    'check:hardcoded-px@focus.css:4'
  ]);

  // Regression: JS/TS mock copy strings and // comments should not trigger hardcoded-px, while inline styles must.
  const scriptIssues = scanSourceHardcoded([
    {
      path: 'app.js',
      content: [
        '// 注释里提到 #123456 和 960px 不报',
        'const copy = "保持 28px 紧凑控件，窄窗宽 960px，强调色 #5E6AD2";',
        'el.style.padding = "18px";',
        'const v = <div style={{ color: "#FF0000", gap: "12px" }} />;'
      ].join('\n')
    }
  ]);
  assert.deepEqual(scriptIssues.map(i => `${i.rule}@${i.selector}`), [
    'check:hardcoded-px@app.js:3',
    'check:hardcoded-color@app.js:4',
    'check:hardcoded-px@app.js:4'
  ]);

  // Regression: raw native <select>, <datalist>, <input type="date|file|number">, and reportValidity() are flagged,
  // while hidden submit proxies and sr-only/hidden file proxies are allowed.
  const nativeIssues = scanSourceHardcoded([
    {
      path: 'modal.html',
      content: [
        '<dialog><input type="date" id="d"><select id="s"><option>A</option></select></dialog>',
        '<select tabindex="-1" aria-hidden="true" hidden><option>A</option></select>',
        '<input type="text" inputmode="decimal" placeholder="ok">',
        '<input type="number" min="1"><input type="file"><datalist id="dl"></datalist>',
        '<input type="file" hidden><input type="file" class="sr-only">',
        '<script>field.reportValidity();</script>'
      ].join('\n')
    },
    {
      path: 'Form.tsx',
      content: [
        'export const F = () => <><input type="time" /><select aria-hidden={true} tabIndex={-1} /></>;'
      ].join('\n')
    }
  ]);
  assert.deepEqual(nativeIssues.map(i => `${i.rule}@${i.selector}`), [
    'check:native-control@modal.html:1',
    'check:native-control@modal.html:1',
    'check:native-control@modal.html:4',
    'check:native-control@modal.html:4',
    'check:native-control@modal.html:4',
    'check:native-control@modal.html:6',
    'check:native-control@Form.tsx:1'
  ]);

  // Regression: rem literals, CSS named colors, native form validation without novalidate, modal picker dialogs, and missing :active.
  const craftIssues = scanSourceHardcoded([
    {
      path: 'craft.html',
      content: [
        '<style>',
        '.chip { background: white; width: 2.5rem; white-space: nowrap; }',
        '.backdrop { background: color-mix(in srgb, black 30%, transparent); }',
        '</style>',
        '<form><input required placeholder="名称"><button>保存</button><button>取消</button></form>',
        '<form novalidate><input required placeholder="自定义校验"></form>',
        '<dialog id="date-picker" aria-label="选择扣费日期"></dialog>'
      ].join('\n')
    }
  ]);
  assert.deepEqual(craftIssues.map(i => `${i.rule}@${i.selector}`), [
    'check:native-control@craft.html:5',
    'check:hardcoded-color@craft.html:2',
    'check:hardcoded-px@craft.html:2',
    'check:hardcoded-color@craft.html:3',
    'check:native-control@craft.html:7',
    'check:state-color@craft.html:style'
  ]);

  // Regression: multi-line :root / [data-theme] token extensions and structural layout geometry are allowed.
  const openTokenIssues = scanSourceHardcoded([
    {
      path: 'open.html',
      content: [
        '<style>',
        ':root {',
        '  --app-canvas: #111214;',
        '  --app-shadow: 0 12px 48px rgba(0, 0, 0, 0.45),',
        '                0 4px 10px rgba(0, 0, 0, 0.2);',
        '  --app-fine: #ffffff0c;',
        '  --sidebar-w: 216px;',
        '}',
        '.shell { max-width: 1370px; display: grid; grid-template-columns: minmax(155px, 1.45fr) 1fr; padding: clamp(20px, 3vw, 48px); }',
        '.card { background: var(--app-canvas); border: 1px solid var(--app-fine); box-shadow: var(--app-shadow); }',
        'button:active { transform: scale(var(--tp-press-scale)); }',
        '</style>',
        '<button>保存</button><button>取消</button>'
      ].join('\n')
    }
  ]);
  assert.deepEqual(openTokenIssues, []);
});

test('summarizeAudit 按严重度排序、合并重复项并限制最多 10 条', () => {
  const raw = {
    kind: 'tasteprint-audit',
    version: 1,
    viewport: { width: 1280, height: 800 },
    theme: 'light',
    issues: [
      ...Array.from({ length: 12 }, (_, i) => ({
        rule: 'check:text-clipping', severity: 'detail', selector: `.item-${i}`, message: `截断 ${i}`, fix: '补全文'
      })),
      { rule: 'check:text-contrast', severity: 'rough', selector: '.muted', message: '对比度 3.2:1', fix: '加深' },
      { rule: 'check:text-contrast', severity: 'rough', selector: '.muted', message: '对比度 3.2:1', fix: '加深' },
      { rule: 'check:horizontal-scroll', severity: 'blocking', selector: 'html', message: '横向滚动', fix: '修宽' }
    ]
  };
  const summary = summarizeAudit(raw, { maxIssues: 10 });
  assert.equal(summary.passed, false);
  assert.equal(summary.issues.length, 10);
  assert.equal(summary.truncated, true);
  assert.equal(summary.issues[0].rule, 'check:horizontal-scroll');
  assert.equal(summary.issues[1].rule, 'check:text-contrast');
  assert.equal(summary.issues[1].occurrences, 2);
  assert.match(summary.textSummary, /\[阻断\]/);
});

test('audit.mjs CLI 输出检查脚本并汇总源码与页面检查结果', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const printed = spawnSync(process.execPath, [cli, '--print-auditor'], { encoding: 'utf8' });
  assert.equal(printed.status, 0, printed.stderr);
  assert.match(printed.stdout, /tasteprint-audit/);

  writeFileSync(join(dir, 'raw.json'), JSON.stringify({
    kind: 'tasteprint-audit', version: 1, viewport: { width: 960, height: 720 }, theme: 'dark', issues: []
  }));
  writeFileSync(join(dir, 'app.css'), '.card { color: #333333; }\n');

  const res = spawnSync(process.execPath, [
    cli, '--input', 'raw.json', '--scan-file', 'app.css', '--output', 'summary.json'
  ], { cwd: dir, encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  const out = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8'));
  assert.equal(out.passed, false);
  assert.equal(out.issues[0].rule, 'check:hardcoded-color');

  // Multi-environment --input merging preserves issues from all viewports/themes without overwriting.
  writeFileSync(join(dir, 'raw-light.json'), JSON.stringify({
    kind: 'tasteprint-audit', version: 1, viewport: { width: 1280, height: 800 }, theme: 'light',
    issues: [{ rule: 'check:text-contrast', severity: 'rough', selector: '.sub', message: '浅色对比不足', fix: '加深' }]
  }));
  writeFileSync(join(dir, 'raw-narrow.json'), JSON.stringify({
    kind: 'tasteprint-audit', version: 1, viewport: { width: 960, height: 720 }, theme: 'dark',
    issues: [{ rule: 'check:horizontal-scroll', severity: 'blocking', selector: 'html', message: '窄窗横滚', fix: '放宽' }]
  }));
  const multi = spawnSync(process.execPath, [
    cli, '--input', 'raw-light.json', '--input', 'raw-narrow.json'
  ], { cwd: dir, encoding: 'utf8' });
  assert.equal(multi.status, 0, multi.stderr);
  const multiOut = JSON.parse(multi.stdout);
  assert.equal(multiOut.passed, false);
  assert.equal(multiOut.environments.length, 2);
  assert.equal(multiOut.totalFound, 2);
  assert.equal(multiOut.issues[0].selector, '[960×720 dark] html');
  assert.equal(multiOut.issues[1].selector, '[1280×800 light] .sub');
});
