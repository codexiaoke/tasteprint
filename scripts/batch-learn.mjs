import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  createBatchState, enqueueItems, markItem, nextBatch, renderProgressMarkdown, summarizeBatch
} from './lib/batch.js';

const IMAGE_EXT = /\.(?:png|jpe?g|webp|gif)$/i;

const usage = `用法：
  node scripts/batch-learn.mjs init --source 路径或网址 --kind folder|urls|board [--batch-size 5] [--home ~/.tasteprint]
      初始化集中学习队列（folder 自动扫图片，urls 读取网址清单文件，board 初始化合集队列）。
  node scripts/batch-learn.mjs enqueue --input 素材.json [--home ~/.tasteprint]
      向当前队列追加素材并自动去重。
  node scripts/batch-learn.mjs next [--limit 5] [--home ~/.tasteprint]
      取出下一小批待学素材（断点续学）。
  node scripts/batch-learn.mjs mark --key 标识 --status done|skipped [--page-type product|marketing|concept] [--ref 编号] [--techniques T01,T02] [--note 备注] [--home ~/.tasteprint]
      标记单条素材学习结果并同步更新 progress.md（绝不碰 taste.md / decisions.jsonl）。
  node scripts/batch-learn.mjs status [--home ~/.tasteprint]
      查看当前集中学习进度汇总。`;

function stateFile(home) {
  return join(home, 'batch-state.json');
}

function loadState(home) {
  const file = stateFile(home);
  if (!existsSync(file)) throw new Error('还没有初始化集中学习队列，请先运行 init');
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`进度文件损坏：${file}`);
  }
}

function saveState(home, state) {
  mkdirSync(home, { recursive: true });
  writeFileSync(stateFile(home), JSON.stringify(state, null, 2) + '\n');
  writeFileSync(join(home, 'progress.md'), renderProgressMarkdown(state));
}

function scanFolderImages(folderPath) {
  const dir = resolve(folderPath);
  if (!existsSync(dir)) throw new Error(`截图目录不存在：${dir}`);
  if (!statSync(dir).isDirectory()) throw new Error(`目标路径不是目录：${dir}`);
  return readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isFile() && IMAGE_EXT.test(e.name))
    .map(e => e.name)
    .sort()
    .map(name => ({ key: name, label: name, target: join(dir, name), pageType: 'product' }));
}

function readUrlList(filePath) {
  const file = resolve(filePath);
  if (!existsSync(file)) throw new Error(`网址列表文件不存在：${file}`);
  if (!statSync(file).isFile()) throw new Error(`网址列表路径不是文件：${file}`);
  const raw = readFileSync(file, 'utf8').trim();
  if (!raw) return [];
  if (raw.startsWith('[')) {
    let parsed;
    try { parsed = JSON.parse(raw); } catch {
      throw new Error(`网址列表 JSON 语法有误：${file}`);
    }
    if (!Array.isArray(parsed)) throw new Error('网址列表 JSON 必须是数组');
    return parsed.map(item => typeof item === 'string'
      ? { key: item, label: item, target: item, pageType: 'product' }
      : item);
  }
  return raw.split('\n')
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))
    .map(url => ({ key: url, label: basename(url.replace(/\/+$/, '')) || url, target: url, pageType: 'product' }));
}

function main() {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        source: { type: 'string' },
        kind: { type: 'string' },
        'batch-size': { type: 'string', default: '5' },
        input: { type: 'string' },
        limit: { type: 'string' },
        key: { type: 'string' },
        status: { type: 'string' },
        'page-type': { type: 'string' },
        ref: { type: 'string' },
        techniques: { type: 'string', default: '' },
        note: { type: 'string' },
        home: { type: 'string', default: join(homedir(), '.tasteprint') },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }

  const cmd = positionals[0];
  if (values.help || !cmd) return console.log(usage);

  if (cmd === 'init') {
    if (!values.source || !values.kind) throw new Error('init 需要 --source 和 --kind');
    const batchSize = Number(values['batch-size']);
    let state = createBatchState({ source: values.source, sourceKind: values.kind, batchSize });
    let initial = [];
    if (values.kind === 'folder') initial = scanFolderImages(values.source);
    else if (values.kind === 'urls') initial = readUrlList(values.source);
    const enq = enqueueItems(state, initial);
    state = enq.state;
    saveState(values.home, state);
    process.stdout.write(JSON.stringify({
      initialized: true,
      added: enq.added.length,
      duplicates: enq.duplicates.length,
      summary: summarizeBatch(state)
    }, null, 2) + '\n');
    return;
  }

  if (cmd === 'enqueue') {
    if (!values.input) throw new Error('enqueue 需要 --input');
    const state = loadState(values.home);
    let raw;
    try { raw = JSON.parse(readFileSync(values.input, 'utf8')); } catch {
      throw new Error(`无法解析素材 JSON 文件：${values.input}`);
    }
    const enq = enqueueItems(state, Array.isArray(raw) ? raw : [raw]);
    saveState(values.home, enq.state);
    process.stdout.write(JSON.stringify({
      added: enq.added.length,
      duplicates: enq.duplicates.length,
      summary: summarizeBatch(enq.state)
    }, null, 2) + '\n');
    return;
  }

  if (cmd === 'next') {
    const state = loadState(values.home);
    const limit = values.limit !== undefined ? Number(values.limit) : null;
    const res = nextBatch(state, limit);
    process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    return;
  }

  if (cmd === 'mark') {
    if (!values.key || !values.status) throw new Error('mark 需要 --key 和 --status');
    const state = loadState(values.home);
    const techniqueIds = values.techniques
      ? values.techniques.split(/[,，\s]+/).filter(Boolean)
      : [];
    const res = markItem(state, values.key, {
      status: values.status,
      pageType: values['page-type'] || null,
      referenceId: values.ref || null,
      techniqueIds,
      note: values.note
    });
    saveState(values.home, res.state);
    process.stdout.write(JSON.stringify({ updated: res.updated, summary: summarizeBatch(res.state) }, null, 2) + '\n');
    return;
  }

  if (cmd === 'status') {
    const state = loadState(values.home);
    process.stdout.write(JSON.stringify(summarizeBatch(state), null, 2) + '\n');
    return;
  }

  throw new Error(`未知命令：${cmd}\n` + usage);
}

try {
  main();
} catch (error) {
  console.error('集中学习失败：' + error.message);
  process.exitCode = 1;
}
