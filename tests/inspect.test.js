import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectProjectData, resolveTemplates, sanitizePrefix } from '../scripts/lib/inspect.js';

const cli = fileURLToPath(new URL('../scripts/inspect-project.mjs', import.meta.url));

test('项目摸底自动识别多种框架、现成组件库、原生 Swift、空目录与未提交改动', () => {
  // 1. Empty directory -> asks two questions.
  const empty = inspectProjectData({});
  assert.equal(empty.isExistingProject, false);
  assert.equal(empty.recommendation.needsTwoQuestions, true);

  // 2. React + Element Plus / Vue + Element Plus (not hardcoded to Ant Design).
  const vue = inspectProjectData({
    packageJson: { name: '@acme/my-console', dependencies: { vue: '^3.5.0', 'element-plus': '^2.9.0' } },
    existingPaths: ['src', 'src/components/ui'],
    gitStatusLines: [' M src/App.vue']
  });
  assert.equal(vue.framework, 'vue');
  assert.deepEqual(vue.uiLibraries, ['element-plus']);
  assert.equal(vue.recommendedUiDir, 'src/components/ui');
  assert.equal(vue.recommendedPrefix, 'my-console');
  assert.equal(vue.hasDirtyGit, true);
  assert.match(vue.dirtyWarning, /1 处未提交/);
  assert.equal(vue.recommendation.how, 'existing-library');
  assert.equal(vue.recommendation.library, 'element-plus');
  assert.match(vue.recommendation.suggestedPrompt, /Element Plus/);

  // 3. React + Electron without UI library -> recommends custom + asks primitives.
  const electron = inspectProjectData({
    packageJson: { name: 'codex-desk', dependencies: { react: '^19.0.0' }, devDependencies: { electron: '^33.0.0' } },
    existingPaths: ['src']
  });
  assert.equal(electron.framework, 'react');
  assert.equal(electron.desktopShell, 'electron');
  assert.equal(electron.recommendedUiDir, 'src/ui');
  assert.equal(electron.recommendation.how, 'custom');
  assert.match(electron.recommendation.suggestedPrompt, /纯手写还是引入无样式底层/);

  // 4. Native Swift project -> recommends design guide + manual checklist.
  const swift = inspectProjectData({ topEntries: ['Package.swift', 'Sources'] });
  assert.equal(swift.desktopShell, 'swift-native');
  assert.equal(swift.recommendation.where, 'design-guide');
  assert.match(swift.recommendation.suggestedPrompt, /人工核对清单/);
});

test('三级模板解析严格遵循 项目 > 本机 > 内置，并正确清洗变量前缀', () => {
  const resolved = resolveTemplates({
    builtin: [
      { name: 'react-custom.md', path: '/builtin/react-custom.md' },
      { name: 'library-adapter.md', path: '/builtin/library-adapter.md' }
    ],
    home: [{ name: 'react-custom.md', path: '/home/react-custom.md' }],
    project: [{ name: 'react-custom.md', path: '/proj/react-custom.md' }]
  });
  const byName = Object.fromEntries(resolved.map(t => [t.name, t]));
  assert.equal(byName['react-custom.md'].tier, 'project');
  assert.equal(byName['react-custom.md'].path, '/proj/react-custom.md');
  assert.equal(byName['library-adapter.md'].tier, 'builtin');

  assert.equal(sanitizePrefix('@org/My_Chat_App'), 'my-chat');
  assert.equal(sanitizePrefix('abcdefghijklm-xyz'), 'abcdefghijklm');
  assert.equal(sanitizePrefix('1234'), 'app');
  assert.equal(sanitizePrefix('tp'), 'app');

  // Standalone HTML file counts as existing project.
  const plain = inspectProjectData({ topEntries: ['demo.html'] });
  assert.equal(plain.framework, 'plain-html');
  assert.equal(plain.isExistingProject, true);
});

test('inspect-project.mjs CLI 扫描临时项目并支持项目级与本机级自定义模板覆盖', t => {
  const dir = mkdtempSync(join(tmpdir(), 'tp-inspect-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const proj = join(dir, 'my-app');
  const home = join(dir, 'home');
  mkdirSync(join(proj, '.tasteprint', 'templates'), { recursive: true });
  mkdirSync(join(home, 'templates'), { recursive: true });
  writeFileSync(join(proj, 'package.json'), JSON.stringify({
    name: 'desk-helper',
    dependencies: { react: '^19.0.0', '@arco-design/web-react': '^2.60.0' }
  }));
  writeFileSync(join(proj, '.tasteprint', 'templates', 'react-custom.md'), '# 项目自定义\n');
  writeFileSync(join(home, 'templates', 'library-adapter.md'), '# 本机自定义\n');

  const res = spawnSync(process.execPath, [cli, '--project', proj, '--home', home], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.equal(data.framework, 'react');
  assert.deepEqual(data.uiLibraries, ['arco-design']);
  const map = Object.fromEntries(data.templates.map(x => [x.name, x.tier]));
  assert.equal(map['react-custom.md'], 'project');
  assert.equal(map['library-adapter.md'], 'home');
  assert.equal(map['design-guide.md'], 'builtin');

  const missing = spawnSync(process.execPath, [cli, '--project', join(dir, 'nope')], { encoding: 'utf8' });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /目录不存在/);

  // Passing a file instead of a directory returns a clear Chinese error.
  const fileArg = spawnSync(process.execPath, [cli, '--project', join(proj, 'package.json')], { encoding: 'utf8' });
  assert.equal(fileArg.status, 1);
  assert.match(fileArg.stderr, /不是目录/);

  // Broken package.json surfaces a warning and still marks as existing project.
  const brokenDir = join(dir, 'broken');
  mkdirSync(brokenDir, { recursive: true });
  writeFileSync(join(brokenDir, 'package.json'), '{ "name": ');
  const brokenRes = spawnSync(process.execPath, [cli, '--project', brokenDir, '--home', home], { encoding: 'utf8' });
  assert.equal(brokenRes.status, 0, brokenRes.stderr);
  const brokenData = JSON.parse(brokenRes.stdout);
  assert.equal(brokenData.isExistingProject, true);
  assert.match(brokenData.packageJsonWarning, /不是有效的 JSON/);
});
