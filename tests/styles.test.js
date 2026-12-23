import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateTokens } from '../scripts/lib/tokens.js';
import { toCss, toTailwind } from '../scripts/lib/styles.js';

const baseline = JSON.parse(readFileSync(new URL('../baseline/tokens.json', import.meta.url)));
const tokens = generateTokens(baseline, { density: 'compact', radius: 0.5, motion: 'rich' });

test('CSS 的默认浅色、跟随系统及指定深色均提供所有角色和阴影', () => {
  const css = toCss(tokens);
  const [light, system, dark] = css.split(/@media \(prefers-color-scheme: dark\) \{|:root\[data-theme="dark"\] \{/);
  assert.ok(light.startsWith(':root {'));
  assert.match(system, /:root:not\(\[data-theme="light"\]\) \{/);
  for (const [role, value] of Object.entries(tokens.semantic.light)) {
    assert.ok(light.includes(`--tp-${role}: ${value};`));
    for (const rule of [system, dark]) {
      assert.ok(rule.includes(`--tp-${role}: ${tokens.semantic.dark[role]};`));
    }
  }
  assert.match(dark, /--tp-shadow-menu: 0 0 0 1px/);
  assert.match(dark, /--tp-shadow-dialog: 0 0 0 1px/);
});

test('CSS 输出控件、字号、语言切换与减少动态效果', () => {
  const css = toCss(tokens);
  assert.match(css, /--tp-control-height: var\(--tp-control-height-md\)/);
  assert.match(css, /--tp-control-height-md: 28px/);
  assert.match(css, /--tp-control-padding-x: 8px/);
  assert.match(css, /--tp-dense-list-font-size: 13px/);
  assert.match(css, /--tp-font-size-body: 14px/);
  assert.match(css, /:root, \[lang\] \{\s*--tp-line-height-body: 20px/);
  assert.match(css, /:lang\(zh\), :lang\(ja\), :lang\(ko\) \{\s*--tp-line-height-body: 22px/);
  assert.match(css, /:lang\(en\) \{\s*--tp-heading-tracking: -0.02em/);
  assert.match(css, /--tp-duration-state: 200ms;\s*--tp-duration-overlay: 280ms/);
  assert.match(css, /--tp-ease-standard: cubic-bezier\(0\.2, 0, 0, 1\)/);
  assert.match(css, /--tp-ease-enter: cubic-bezier\(0\.16, 1, 0\.3, 1\)/);
  assert.match(css, /--tp-ease-exit: cubic-bezier\(0\.4, 0, 1, 1\)/);
  assert.match(css, /--tp-press-scale: 0\.96;/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*:root \{\s*--tp-duration-state: 0ms;\s*--tp-duration-overlay: 0ms;\s*--tp-press-scale: 1;/);
});

test('Tailwind v4 复用带前缀的 CSS，内联映射颜色、阴影、圆角和正文行高', () => {
  const theme = toTailwind(tokens, 'my-app');
  assert.ok(theme.startsWith(toCss(tokens, 'my-app') + '\n@theme inline {'));
  assert.doesNotMatch(theme, /--tp-|--spacing:/);
  for (const role of Object.keys(tokens.semantic.light)) {
    const namespace = role.startsWith('shadow-') ? '' : 'color-';
    assert.ok(theme.includes(`--${namespace}${role}: var(--my-app-${role});`));
  }
  for (const [size, value] of Object.entries({ sm: 2, md: 3, lg: 4, xl: 6, full: 9999 })) {
    assert.ok(theme.includes(`--my-app-radius-${size}: ${value}px;`));
    assert.ok(theme.includes(`--radius-${size}: var(--my-app-radius-${size});`));
  }
  assert.match(theme, /--text-sm--line-height: var\(--my-app-line-height-body\)/);
  for (const invalid of ['', 'a;}', 'tp x', null]) {
    assert.throws(() => toCss(tokens, invalid), /变量前缀/);
  }
});
