import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  addTechniques, mergeSeedTechniques, parseTechniquesJsonl, renderReuseMarkdown, renderTechniquesMarkdown, searchTechniques
} from './lib/store.js';

const SEED_FILE = new URL('../baseline/techniques-seed.json', import.meta.url);

const usage = `用法：
  node scripts/techniques.mjs add --input 技巧.json [--home ~/.tasteprint]
      添加 1～3 条技巧（自动查重、编号并同步更新 techniques.md 与 reuse.md）。
  node scripts/techniques.mjs search [--query 关键词] [--device desktop|web|mobile|all] [--no-builtin] [--home ~/.tasteprint]
      按问题或关键词检索技巧（默认合并用户已攒技巧与内置大厂工艺技巧库）。
  node scripts/techniques.mjs list [--all] [--home ~/.tasteprint]
      列出当前技巧（默认仅列用户已攒技巧，加 --all 同时含内置大厂技巧）。`;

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

function loadItems(home) {
  const file = join(home, 'techniques.jsonl');
  if (!existsSync(file)) return [];
  return parseTechniquesJsonl(readFileSync(file, 'utf8'));
}

function loadSeedItems() {
  if (!existsSync(SEED_FILE)) return [];
  try {
    const parsed = JSON.parse(readFileSync(SEED_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveItems(home, items) {
  mkdirSync(home, { recursive: true });
  const jsonl = items.map(item => JSON.stringify(item)).join('\n') + (items.length ? '\n' : '');
  writeFileSync(join(home, 'techniques.jsonl'), jsonl);
  writeFileSync(join(home, 'techniques.md'), renderTechniquesMarkdown(items));
  writeFileSync(join(home, 'reuse.md'), renderReuseMarkdown(items));
}

function main() {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        input: { type: 'string' },
        query: { type: 'string', default: '' },
        device: { type: 'string' },
        'no-builtin': { type: 'boolean', default: false },
        all: { type: 'boolean', default: false },
        home: { type: 'string', default: join(homedir(), '.tasteprint') },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  const cmd = positionals[0];
  if (values.help || !cmd) return console.log(usage);

  const items = loadItems(values.home);
  if (cmd === 'add') {
    if (!values.input) throw new Error('add 需要 --input 指向包含 1～3 条技巧的 JSON 文件');
    const raw = readJson(values.input);
    const list = Array.isArray(raw) ? raw : [raw];
    const result = addTechniques(items, list);
    saveItems(values.home, result.items);
    process.stdout.write(JSON.stringify({ added: result.added, skipped: result.skipped }, null, 2) + '\n');
    return;
  }
  if (cmd === 'search') {
    const pool = values['no-builtin'] ? items : mergeSeedTechniques(items, loadSeedItems());
    const found = searchTechniques(pool, values.query, { device: values.device || null });
    process.stdout.write(JSON.stringify(found, null, 2) + '\n');
    return;
  }
  if (cmd === 'list') {
    const out = values.all ? mergeSeedTechniques(items, loadSeedItems()) : items;
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    return;
  }
  throw new Error(`未知命令：${cmd}\n` + usage);
}

try {
  main();
} catch (error) {
  console.error('执行失败：' + error.message);
  process.exitCode = 1;
}
