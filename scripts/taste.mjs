import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  FORMAT_VERSION, migrateStore, parseDecisionsJsonl, recordDecision,
  renderTasteMarkdown, resolveKnobs, revokeDecision, serializeDecisionsJsonl, summarizeTaste
} from './lib/taste.js';

const usage = `用法：
  node scripts/taste.mjs record --input 选择.json [--home ~/.tasteprint] [--baseline 基准目录]
      记录一条明确选择，自动更新 decisions.jsonl 与 taste.md，并检查跨项目升级提议。
  node scripts/taste.mjs revoke --id D001 [--reason 原因] [--home ~/.tasteprint]
      撤回指定编号的偏好记录并重新生成 taste.md。
  node scripts/taste.mjs list [--home ~/.tasteprint]
      查看当前生效的全局偏好、候选偏好与项目覆盖。
  node scripts/taste.mjs resolve [--explicit f] [--direction 项目方向.json] [--reference f] [--project 名称] [--home dir] [--knobs out.json] [--output out.json]
      按 6 级冲突优先级合并最终旋钮并标明来源（--project-dir 为 --direction 的兼容别名）。`;

function readJson(file) {
  let source;
  try {
    source = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`无法读取文件 ${file}（${error.code}）`);
  }
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`文件 ${file} 不是有效的 JSON`);
  }
}

function ensureHome(home) {
  mkdirSync(home, { recursive: true });
  const versionFile = join(home, 'version');
  const logFile = join(home, 'decisions.jsonl');
  const existingVersion = existsSync(versionFile) ? Number(readFileSync(versionFile, 'utf8').trim()) : null;
  const rawLog = existsSync(logFile) ? readFileSync(logFile, 'utf8') : '';

  if (existingVersion === FORMAT_VERSION) {
    return parseDecisionsJsonl(rawLog);
  }

  // Backup existing files before any version migration; restore on failure.
  const hasExistingData = existsSync(logFile) || existsSync(join(home, 'taste.md')) || existsSync(versionFile);
  let backupDir = null;
  if (hasExistingData && existingVersion !== null && existingVersion < FORMAT_VERSION) {
    backupDir = join(home, 'backups', `v${existingVersion}-to-v${FORMAT_VERSION}`);
    mkdirSync(backupDir, { recursive: true });
    for (const name of readdirSync(home)) {
      if (name === 'backups' || name === 'references') continue;
      const src = join(home, name);
      try { copyFileSync(src, join(backupDir, name)); } catch {}
    }
  }

  try {
    const { decisions, version } = migrateStore(existingVersion, rawLog);
    writeFileSync(versionFile, `${version}\n`);
    if (decisions.length || existsSync(logFile)) {
      writeFileSync(logFile, serializeDecisionsJsonl(decisions));
      writeFileSync(join(home, 'taste.md'), renderTasteMarkdown(summarizeTaste(decisions)));
    }
    return decisions;
  } catch (error) {
    if (backupDir && existsSync(backupDir)) {
      for (const name of readdirSync(backupDir)) {
        copyFileSync(join(backupDir, name), join(home, name));
      }
    }
    throw error;
  }
}

function persist(home, decisions) {
  const summary = summarizeTaste(decisions);
  writeFileSync(join(home, 'version'), `${FORMAT_VERSION}\n`);
  writeFileSync(join(home, 'decisions.jsonl'), serializeDecisionsJsonl(decisions));
  writeFileSync(join(home, 'taste.md'), renderTasteMarkdown(summary));
  return summary;
}

function main() {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        input: { type: 'string' },
        id: { type: 'string' },
        reason: { type: 'string', default: '用户撤回' },
        explicit: { type: 'string' },
        direction: { type: 'string' },
        'project-dir': { type: 'string' },
        reference: { type: 'string' },
        project: { type: 'string' },
        baseline: { type: 'string' },
        home: { type: 'string', default: join(homedir(), '.tasteprint') },
        output: { type: 'string' },
        knobs: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  const cmd = positionals[0];
  if (values.help || !cmd) return console.log(usage);

  const baselinePath = values.baseline
    ? join(values.baseline, 'tokens.json')
    : new URL('../baseline/tokens.json', import.meta.url);
  const baseline = readJson(baselinePath);
  const decisions = ensureHome(values.home);

  if (cmd === 'record') {
    if (!values.input) throw new Error('record 需要 --input');
    const result = recordDecision(decisions, readJson(values.input), baseline);
    if (result.recorded) persist(values.home, result.decisions);
    process.stdout.write(JSON.stringify({
      recorded: result.recorded,
      reason: result.reason || null,
      entry: result.entry || null,
      upgradeSuggestion: result.upgradeSuggestion
    }, null, 2) + '\n');
    return;
  }

  if (cmd === 'revoke') {
    if (!values.id) throw new Error('revoke 需要 --id');
    const result = revokeDecision(decisions, values.id, values.reason);
    const summary = persist(values.home, result.decisions);
    process.stdout.write(JSON.stringify({ revoked: result.entry, activeGlobal: Object.keys(summary.global.knobs) }, null, 2) + '\n');
    return;
  }

  if (cmd === 'list') {
    const summary = summarizeTaste(decisions);
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
    return;
  }

  if (cmd === 'resolve') {
    const summary = summarizeTaste(decisions);
    const directionFile = values.direction || values['project-dir'];
    const resolved = resolveKnobs({
      baseline,
      explicit: values.explicit ? readJson(values.explicit) : {},
      projectDirection: directionFile ? readJson(directionFile) : {},
      reference: values.reference ? readJson(values.reference) : {},
      tasteSummary: summary,
      project: values.project || null
    });
    const json = JSON.stringify(resolved, null, 2) + '\n';
    if (values.knobs) writeFileSync(values.knobs, JSON.stringify(resolved.knobs, null, 2) + '\n');
    if (values.output) writeFileSync(values.output, json);
    else process.stdout.write(json);
    return;
  }

  throw new Error(`未知命令：${cmd}\n` + usage);
}

try {
  main();
} catch (error) {
  console.error('偏好操作失败：' + error.message);
  process.exitCode = 1;
}
