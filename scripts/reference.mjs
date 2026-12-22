import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { inferKnobs, summarizeSnapshot } from './lib/reference.js';

const usage = `用法：
  node scripts/reference.mjs --print-collector
      输出网页采集脚本。交给浏览器的“执行页面脚本”能力，保存返回的 JSON。
  node scripts/reference.mjs --print-scanner
      输出截图像素扫描脚本。在浏览器标签页打开本地截图后执行，保存返回的 JSON。
  node scripts/reference.mjs --input 参考.json [--output 结果.json] [--knobs 旋钮.json] [--baseline 基准目录]
      参考.json 可以是采集快照、截图扫描结果，或手工估算的数值。`;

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

function write(file, content) {
  try {
    writeFileSync(file, content);
  } catch (error) {
    throw new Error(`无法写入文件 ${file}（${error.code}）`);
  }
}

function main() {
  let values;
  try {
    ({ values } = parseArgs({
      options: {
        'print-collector': { type: 'boolean' },
        'print-scanner': { type: 'boolean' },
        input: { type: 'string' },
        output: { type: 'string' },
        knobs: { type: 'string' },
        baseline: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  if (values.help) return console.log(usage);
  if (values['print-collector']) {
    return process.stdout.write(readFileSync(new URL('./page/collect-style.js', import.meta.url), 'utf8'));
  }
  if (values['print-scanner']) {
    return process.stdout.write(readFileSync(new URL('./page/scan-image.js', import.meta.url), 'utf8'));
  }
  if (values.input === undefined) throw new Error('缺少 --input。\n' + usage);

  const baselinePath = values.baseline
    ? join(values.baseline, 'tokens.json')
    : new URL('../baseline/tokens.json', import.meta.url);
  const baseline = readJson(baselinePath);
  const input = readJson(values.input);
  const features = input && input.kind === 'tasteprint-snapshot' ? summarizeSnapshot(input) : input;
  const result = inferKnobs(baseline, features);
  const json = JSON.stringify(result, null, 2) + '\n';
  if (values.knobs !== undefined) write(values.knobs, JSON.stringify(result.knobInput, null, 2) + '\n');
  if (values.output === undefined) return process.stdout.write(json);
  write(values.output, json);
}

try {
  main();
} catch (error) {
  console.error('分析失败：' + error.message);
  process.exitCode = 1;
}
