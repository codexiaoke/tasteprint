function scale(name, values, unit = '') {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [
    name + '-' + key, value + unit
  ]));
}

function declarations(prefix, values, indent = '  ') {
  return Object.entries(values).map(([key, value]) =>
    `${indent}--${prefix}-${key}: ${value};`).join('\n');
}

export function toCss({ base, components, semantic }, prefix = 'tp') {
  if (typeof prefix !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(prefix)) {
    throw new TypeError('变量前缀必须以英文字母开头，且只能包含字母、数字、下划线和连字符');
  }
  const { typography, space, radius, borderWidth, motion, easing, pressScale } = base;
  const { lineHeight, headingTracking } = typography;
  const { control, denseList } = components;
  const values = {
    'font-family': typography.family,
    ...scale('font-size', typography.size, 'px'),
    ...scale('font-weight', typography.weight),
    ...scale('space', space, 'px'),
    ...scale('radius', radius, 'px'),
    'border-width': borderWidth + 'px',
    ...scale('duration', motion, 'ms'),
    ...(easing ? scale('ease', easing) : {}),
    ...(pressScale !== undefined ? { 'press-scale': String(pressScale) } : {}),
    ...scale('control-height', control.height, 'px'),
    'control-height': `var(--${prefix}-control-height-md)`,
    'control-padding-x': control.paddingX + 'px',
    'control-padding-y': control.paddingY + 'px',
    'dense-list-font-size': denseList.fontSize + 'px',
    ...semantic.light
  };
  return `:root {
${declarations(prefix, values)}
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${declarations(prefix, semantic.dark, '    ')}
  }
}

:root[data-theme="dark"] {
${declarations(prefix, semantic.dark)}
}

:root, [lang] {
  --${prefix}-line-height-body: ${lineHeight.body}px;
  --${prefix}-heading-tracking: ${headingTracking.default};
}

:lang(zh), :lang(ja), :lang(ko) {
  --${prefix}-line-height-body: ${lineHeight.cjk}px;
}

:lang(en) {
  --${prefix}-heading-tracking: ${headingTracking.en};
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --${prefix}-duration-state: 0ms;
    --${prefix}-duration-overlay: 0ms;
    --${prefix}-press-scale: 1;
  }
}
`;
}

export function toTailwind(tokens, prefix = 'tp') {
  const css = toCss(tokens, prefix);
  const mappings = {};
  for (const role of Object.keys(tokens.semantic.light)) {
    const name = role.startsWith('shadow-') ? role : 'color-' + role;
    mappings[name] = role;
  }
  for (const size of Object.keys(tokens.base.radius)) {
    mappings['radius-' + size] = 'radius-' + size;
  }
  mappings['text-sm--line-height'] = 'line-height-body';
  const theme = Object.entries(mappings).map(([name, role]) =>
    `  --${name}: var(--${prefix}-${role});`).join('\n');
  return css + `\n@theme inline {\n${theme}\n}\n`;
}
