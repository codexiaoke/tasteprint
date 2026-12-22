// Pure project inspector & 3-tier template resolver (deterministic, no host APIs).

const FRAMEWORKS = [
  ['next', 'next'],
  ['nuxt', 'nuxt'],
  ['astro', 'astro'],
  ['@sveltejs/kit', 'svelte'],
  ['svelte', 'svelte'],
  ['vue', 'vue'],
  ['react', 'react'],
  ['solid-js', 'solid'],
  ['@angular/core', 'angular']
];

const DESKTOP_SHELLS = [
  ['electron', 'electron'],
  ['@tauri-apps/api', 'tauri'],
  ['@tauri-apps/cli', 'tauri']
];

const UI_LIBRARIES = [
  ['antd', 'antd'],
  ['element-plus', 'element-plus'],
  ['@arco-design/web-react', 'arco-design'],
  ['@arco-design/web-vue', 'arco-design'],
  ['@mui/material', 'mui'],
  ['naive-ui', 'naive-ui'],
  ['tdesign-react', 'tdesign'],
  ['tdesign-vue-next', 'tdesign'],
  ['@chakra-ui/react', 'chakra'],
  ['@radix-ui/react-dialog', 'radix'],
  ['@radix-ui/react-popover', 'radix']
];

const STYLE_SYSTEMS = [
  ['tailwindcss', 'tailwind'],
  ['styled-components', 'css-in-js'],
  ['@emotion/react', 'css-in-js'],
  ['less', 'less'],
  ['sass', 'sass']
];

const LIB_LABEL = {
  antd: 'Ant Design',
  'element-plus': 'Element Plus',
  'arco-design': 'Arco Design',
  mui: 'MUI',
  'naive-ui': 'Naive UI',
  tdesign: 'TDesign',
  chakra: 'Chakra UI',
  radix: 'Radix Primitives',
  shadcn: 'shadcn/ui'
};

const FRAMEWORK_LABEL = {
  react: 'React',
  next: 'Next.js (React)',
  vue: 'Vue',
  nuxt: 'Nuxt (Vue)',
  svelte: 'Svelte',
  astro: 'Astro',
  solid: 'SolidJS',
  angular: 'Angular',
  'plain-html': '纯 HTML/CSS',
  unknown: '未识别'
};

export function sanitizePrefix(name) {
  if (typeof name !== 'string') return 'ui';
  const base = name.replace(/^@[^/]+\//, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!base || !/^[a-z]/.test(base)) return 'app';
  const short = base.split('-').filter(Boolean).slice(0, 2).join('-').slice(0, 14).replace(/-+$/, '');
  return short === 'tp' ? 'app' : (short || 'app');
}

/**
 * Resolve templates by priority: project (.tasteprint/templates) > home (~/.tasteprint/templates) > builtin.
 */
export function resolveTemplates({ project = [], home = [], builtin = [] } = {}) {
  const byName = new Map();
  for (const item of builtin) byName.set(item.name, { ...item, tier: 'builtin' });
  for (const item of home) byName.set(item.name, { ...item, tier: 'home' });
  for (const item of project) byName.set(item.name, { ...item, tier: 'project' });
  return [...byName.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export function inspectProjectData({
  packageJson = null,
  packageJsonError = null,
  topEntries = [],
  existingPaths = [],
  gitStatusLines = [],
  templates = {}
} = {}) {
  const deps = {
    ...(packageJson?.dependencies || {}),
    ...(packageJson?.devDependencies || {}),
    ...(packageJson?.peerDependencies || {})
  };
  const hasDep = name => Object.hasOwn(deps, name);
  const pathSet = new Set(existingPaths);
  const entrySet = new Set(topEntries);

  let framework = 'unknown';
  for (const [dep, id] of FRAMEWORKS) {
    if (hasDep(dep)) { framework = id; break; }
  }
  if (framework === 'unknown' && [...entrySet].some(f => /\.html?$/i.test(f))) {
    framework = 'plain-html';
  }

  let desktopShell = 'none';
  for (const [dep, id] of DESKTOP_SHELLS) {
    if (hasDep(dep)) { desktopShell = id; break; }
  }
  if (desktopShell === 'none' && (entrySet.has('Package.swift') || [...entrySet].some(f => f.endsWith('.xcodeproj')))) {
    desktopShell = 'swift-native';
  }

  const uiLibraries = [];
  for (const [dep, id] of UI_LIBRARIES) {
    if (hasDep(dep) && !uiLibraries.includes(id)) uiLibraries.push(id);
  }
  if (pathSet.has('components.json') && !uiLibraries.includes('shadcn')) {
    uiLibraries.push('shadcn');
  }

  const styling = [];
  for (const [dep, id] of STYLE_SYSTEMS) {
    if (hasDep(dep) && !styling.includes(id)) styling.push(id);
  }
  if (styling.length === 0) styling.push('plain-css');

  const isExistingProject = Boolean(packageJson) || Boolean(packageJsonError) ||
    desktopShell !== 'none' || framework !== 'unknown' || pathSet.has('src') || entrySet.has('index.html');
  const dirtyFiles = gitStatusLines.map(l => l.trim()).filter(Boolean);
  const hasDirtyGit = dirtyFiles.length > 0;
  const hasDesignMd = pathSet.has('DESIGN.md');
  const hasTasteprintDir = pathSet.has('.tasteprint');

  const recommendedUiDir = pathSet.has('src/components/ui') ? 'src/components/ui' : 'src/ui';
  const projectName = typeof packageJson?.name === 'string' && packageJson.name.trim()
    ? packageJson.name.trim()
    : null;
  const recommendedPrefix = sanitizePrefix(projectName || 'app');

  const nonPrimitiveLib = uiLibraries.find(id => id !== 'radix');
  const resolvedTemplates = resolveTemplates(templates);

  let recommendation;
  if (!isExistingProject) {
    recommendation = {
      needsTwoQuestions: true,
      where: null,
      how: null,
      suggestedPrompt: '当前目录是新项目，请确认两件事：① 放在哪（放进现有项目 / 单独做组件库 / 只要设计指导）？② 怎么搭（自己写 / 基于某个现成组件库）？'
    };
  } else if (desktopShell === 'swift-native') {
    recommendation = {
      needsTwoQuestions: false,
      where: 'design-guide',
      how: 'design-guide',
      suggestedPrompt: '检测到这是原生 Swift 项目，浏览器无法自动检查渲染。推荐先交付 DESIGN.md、W3C DTCG 参数文件、项目专属 UI 指导技能和人工核对清单，可以吗？'
    };
  } else if (nonPrimitiveLib) {
    const libName = LIB_LABEL[nonPrimitiveLib] || nonPrimitiveLib;
    recommendation = {
      needsTwoQuestions: false,
      where: 'existing-project',
      how: 'existing-library',
      library: nonPrimitiveLib,
      suggestedPrompt: `检测到项目使用 ${FRAMEWORK_LABEL[framework] || framework} 和 ${libName}。按这样交付可以吗：① 放进现有项目（${recommendedUiDir}，变量前缀 --${recommendedPrefix}-）② 基于 ${libName} 配置主题并按需薄封装关键组件，附项目专属 UI 指导技能。要改哪项告诉我，或改选“单独做组件库 / 只要设计指导”。`
    };
  } else {
    recommendation = {
      needsTwoQuestions: false,
      where: 'existing-project',
      how: 'custom',
      suggestedPrompt: `检测到项目使用 ${FRAMEWORK_LABEL[framework] || framework}（未安装现成组件库）。按这样交付可以吗：① 放进现有项目（${recommendedUiDir}，变量前缀 --${recommendedPrefix}-）② 自己写确认页用到的组件，附项目专属 UI 指导技能。另确认一句：菜单/弹窗的键盘与焦点处理，要纯手写还是引入无样式底层？`
    };
  }

  return {
    kind: 'tasteprint-project-inspection',
    version: 1,
    isExistingProject,
    projectName,
    framework,
    desktopShell,
    uiLibraries,
    styling,
    hasDesignMd,
    hasTasteprintDir,
    hasDirtyGit,
    dirtyCount: dirtyFiles.length,
    dirtyWarning: hasDirtyGit ? `检测到 ${dirtyFiles.length} 处未提交的 Git 改动，交付时绝不覆盖用户未提交的修改` : null,
    packageJsonWarning: packageJsonError || null,
    recommendedUiDir,
    recommendedPrefix,
    templates: resolvedTemplates,
    recommendation
  };
}
