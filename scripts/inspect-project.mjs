import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { inspectProjectData } from './lib/inspect.js';

const usage = `用法：node scripts/inspect-project.mjs [--project 目录] [--home ~/.tasteprint] [--output 结果.json]
只读扫描目标项目目录，识别框架、已有组件库、未提交 Git 改动和可用工程模板顺位。`;

function listMarkdown(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isFile() && e.name.endsWith('.md'))
    .map(e => ({ name: e.name, path: join(dir, e.name) }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

function readPackageJson(projectDir) {
  const file = join(projectDir, 'package.json');
  if (!existsSync(file)) return { packageJson: null, packageJsonError: null };
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { packageJson: null, packageJsonError: 'package.json 根节点不是 JSON 对象' };
    }
    return { packageJson: parsed, packageJsonError: null };
  } catch {
    return { packageJson: null, packageJsonError: 'package.json 不是有效的 JSON，请先检查语法' };
  }
}

function readGitStatus(projectDir) {
  const res = spawnSync('git', ['status', '--porcelain'], { cwd: projectDir, encoding: 'utf8' });
  if (res.status !== 0) return [];
  return res.stdout.split('\n').filter(Boolean);
}

function main() {
  let values;
  try {
    ({ values } = parseArgs({
      options: {
        project: { type: 'string', default: '.' },
        home: { type: 'string', default: join(homedir(), '.tasteprint') },
        output: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  if (values.help) return console.log(usage);

  const projectDir = resolve(values.project);
  if (!existsSync(projectDir)) {
    throw new Error(`项目目录不存在：${projectDir}`);
  }
  if (!statSync(projectDir).isDirectory()) {
    throw new Error(`目标路径不是目录：${projectDir}`);
  }

  const topEntries = readdirSync(projectDir).sort();
  const probePaths = ['src', 'src/ui', 'src/components/ui', 'DESIGN.md', '.tasteprint', 'components.json'];
  const existingPaths = probePaths.filter(rel => existsSync(join(projectDir, rel)));

  const builtinKitsDir = fileURLToPath(new URL('../templates/kits', import.meta.url));
  const { packageJson, packageJsonError } = readPackageJson(projectDir);
  const result = inspectProjectData({
    packageJson,
    packageJsonError,
    topEntries,
    existingPaths,
    gitStatusLines: readGitStatus(projectDir),
    templates: {
      project: listMarkdown(join(projectDir, '.tasteprint', 'templates')),
      home: listMarkdown(join(values.home, 'templates')),
      builtin: listMarkdown(builtinKitsDir)
    }
  });

  const json = JSON.stringify({ ...result, projectDir }, null, 2) + '\n';
  if (values.output === undefined) return process.stdout.write(json);
  try {
    writeFileSync(values.output, json);
  } catch (error) {
    throw new Error(`无法写入文件 ${values.output}（${error.code}）`);
  }
}

try {
  main();
} catch (error) {
  console.error('摸底失败：' + error.message);
  process.exitCode = 1;
}
