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
  const base = name.replace(/^@[^/]+\//, '').toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(?:-(?:workspace|monorepo|repo))+$/, '')
    .replace(/^-+|-+$/g, '');
  if (!base || !/^[a-z]/.test(base)) return 'app';
  const [first, second] = base.split(/-+/, 2);
  const short = second && first.length + 1 + second.length <= 14
    ? `${first}-${second}` : first.slice(0, 14);
  return short === 'tp' ? 'app' : short;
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
  workspacePackages = [],
  topEntries = [],
  existingPaths = [],
  hasCssModules = false,
  gitStatusLines = [],
  templates = {}
} = {}) {
  const pkgList = [packageJson, ...(Array.isArray(workspacePackages) ? workspacePackages : [])].filter(Boolean);
  const deps = Object.assign({}, ...pkgList.flatMap(pkg => [
    pkg.peerDependencies || {},
    pkg.devDependencies || {},
    pkg.dependencies || {}
  ]));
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
  if (hasCssModules && !styling.includes('css-modules')) styling.push('css-modules');
  if (styling.length === 0) styling.push('plain-css');

  const isMonorepo = Boolean(
    pathSet.has('pnpm-workspace.yaml') || pathSet.has('packages') ||
    Array.isArray(packageJson?.workspaces) ||
    (packageJson?.workspaces && typeof packageJson.workspaces === 'object')
  );
  const isExistingProject = Boolean(packageJson) || Boolean(packageJsonError) ||
    desktopShell !== 'none' || framework !== 'unknown' || pathSet.has('src') ||
    pathSet.has('app') || isMonorepo || entrySet.has('index.html');
  const dirtyFiles = gitStatusLines.map(l => l.trim()).filter(Boolean);
  const hasDirtyGit = dirtyFiles.length > 0;
  const hasDesignMd = pathSet.has('DESIGN.md');
  const hasAgentsMd = pathSet.has('AGENTS.md');
  const hasTasteprintDir = pathSet.has('.tasteprint');

  const detectedUiDir = pathSet.has('packages/react/src/components') ? 'packages/react/src/components'
    : pathSet.has('packages/ui') ? 'packages/ui'
    : pathSet.has('src/components/ui') ? 'src/components/ui'
    : pathSet.has('components/ui') ? 'components/ui'
    : pathSet.has('src/ui') ? 'src/ui'
    : pathSet.has('src/components') ? 'src/components/ui'
    : pathSet.has('components') ? 'components/ui'
    : null;
  const recommendedUiDir = detectedUiDir || 'src/ui';

  const detectedThemeDir = pathSet.has('packages/react/src/components') ? 'packages/react/src/theme'
    : pathSet.has('src/theme') ? 'src/theme'
    : pathSet.has('src/styles') ? 'src/styles'
    : pathSet.has('styles') ? 'styles'
    : pathSet.has('assets/styles') ? 'assets/styles'
    : null;
  const recommendedThemeDir = detectedThemeDir || (isExistingProject ? `${recommendedUiDir}/theme` : 'src/theme');

  const detectedSkillDir = pathSet.has('.agents/skills') ? '.agents/skills'
    : pathSet.has('.claude/skills') ? '.claude/skills'
    : pathSet.has('.codex/skills') ? '.codex/skills'
    : pathSet.has('.cursor/rules') ? '.cursor/rules'
    : null;
  const recommendedSkillDir = detectedSkillDir || '.agents/skills';

  const architectureMode = isExistingProject ? 'adopt-existing' : 'greenfield-nibferry';
  const existingConventions = {
    uiDir: detectedUiDir,
    themeDir: detectedThemeDir,
    skillDir: detectedSkillDir,
    hasAgentsMd,
    isMonorepo,
    hasCssModules: Boolean(hasCssModules)
  };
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
    architectureMode,
    projectName,
    framework,
    desktopShell,
    uiLibraries,
    styling,
    isMonorepo,
    hasDesignMd,
    hasAgentsMd,
    hasTasteprintDir,
    hasDirtyGit,
    dirtyCount: dirtyFiles.length,
    dirtyWarning: hasDirtyGit ? `检测到 ${dirtyFiles.length} 处未提交的 Git 改动，交付时绝不覆盖用户未提交的修改` : null,
    packageJsonWarning: packageJsonError || null,
    recommendedUiDir,
    recommendedThemeDir,
    recommendedSkillDir,
    recommendedPrefix,
    existingConventions,
    templates: resolvedTemplates,
    recommendation
  };
}
