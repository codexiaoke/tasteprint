import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createBlindPlan, injectBlindEvalHtml, renderEvalReport, scoreBlindEval } from './lib/eval.js';

const usage = `用法：
  node scripts/eval.mjs prepare --input pairs.json --out-dir 目录 [--seed 种子] [--title 标题]
      生成隐藏版本名与中性图片路径的离线盲选页（blind-eval.html）与独立答案表（answer-key.json）。
  node scripts/eval.mjs score --key answer-key.json --votes votes.json [--output report.json] [--markdown report.md]
      揭盲并汇总各版本有效胜率与程序检查故障数。`;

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

function blindImageFile(rawPath, inputDir, outDir, destBase) {
  if (/^(?:data:|https?:)/i.test(rawPath)) return rawPath;
  const fromInput = resolve(inputDir, rawPath);
  const fromCwd = resolve(rawPath);
  const src = existsSync(fromInput) ? fromInput : (existsSync(fromCwd) ? fromCwd : null);
  if (!src || !statSync(src).isFile()) {
    throw new Error(`找不到本地截图文件：${rawPath}（为避免盲选泄露原文件名，本地图片必须存在）`);
  }
  const assetsDir = join(outDir, 'assets');
  mkdirSync(assetsDir, { recursive: true });
  const ext = extname(src) || '.png';
  const name = `${destBase}${ext}`;
  copyFileSync(src, join(assetsDir, name));
  return `./assets/${name}`;
}

function writeOut(file, content) {
  try {
    mkdirSync(dirname(resolve(file)), { recursive: true });
    writeFileSync(file, content);
  } catch (error) {
    throw new Error(`无法写入文件 ${file}（${error.code}）`);
  }
}

function main() {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        input: { type: 'string' },
        'out-dir': { type: 'string' },
        seed: { type: 'string', default: 'tasteprint-eval-v1' },
        title: { type: 'string' },
        key: { type: 'string' },
        votes: { type: 'string' },
        output: { type: 'string' },
        markdown: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }

  const cmd = positionals[0];
  if (values.help || !cmd) return console.log(usage);

  if (cmd === 'prepare') {
    if (!values.input || !values['out-dir']) throw new Error('prepare 需要 --input 和 --out-dir');
    const raw = readJson(values.input);
    const pairs = Array.isArray(raw) ? raw : raw.pairs;
    const title = values.title || (!Array.isArray(raw) && raw.title) || 'Tasteprint 真人盲选评测';
    const { blindSheet, answerKey } = createBlindPlan({ title, pairs, seed: values.seed });

    const inputDir = dirname(resolve(values.input));
    const outDir = resolve(values['out-dir']);
    mkdirSync(outDir, { recursive: true });

    // Copy local screenshots under neutral filenames so image paths cannot leak variant names.
    const blindedPairs = blindSheet.pairs.map(p => ({
      ...p,
      leftImage: blindImageFile(p.leftImage, inputDir, outDir, `${p.pairId}-left`),
      rightImage: blindImageFile(p.rightImage, inputDir, outDir, `${p.pairId}-right`)
    }));
    const finalSheet = { ...blindSheet, pairs: blindedPairs };

    const templatePath = fileURLToPath(new URL('../evals/blind-eval.template.html', import.meta.url));
    const html = injectBlindEvalHtml(readFileSync(templatePath, 'utf8'), finalSheet);
    writeFileSync(join(outDir, 'blind-eval.html'), html);
    writeFileSync(join(outDir, 'blind-sheet.json'), JSON.stringify(finalSheet, null, 2) + '\n');
    writeFileSync(join(outDir, 'answer-key.json'), JSON.stringify(answerKey, null, 2) + '\n');

    process.stdout.write(JSON.stringify({
      outDir,
      blindHtml: join(outDir, 'blind-eval.html'),
      answerKey: join(outDir, 'answer-key.json'),
      pairs: finalSheet.pairs.length
    }, null, 2) + '\n');
    return;
  }

  if (cmd === 'score') {
    if (!values.key || !values.votes) throw new Error('score 需要 --key 和 --votes');
    const answerKey = readJson(values.key);
    const votes = readJson(values.votes);
    const report = scoreBlindEval({ answerKey, votes });
    const md = renderEvalReport(report);
    const json = JSON.stringify(report, null, 2) + '\n';
    if (values.markdown) writeOut(values.markdown, md);
    if (values.output) writeOut(values.output, json);
    else process.stdout.write(json);
    return;
  }

  throw new Error(`未知命令：${cmd}\n` + usage);
}

try {
  main();
} catch (error) {
  console.error('评测失败：' + error.message);
  process.exitCode = 1;
}
