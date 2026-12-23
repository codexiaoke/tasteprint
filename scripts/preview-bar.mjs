import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { resolveBaselineTokensPath } from './resolve-baseline.mjs';
import { findBuiltinBaseline } from './lib/baselines.js';
import { injectPreviewData } from './lib/preview.js';

const usage = `用法：node scripts/preview-bar.mjs [--input 旋钮.json] [--output preview-bar.js] [--prefix tp] [--mode light|dark] [--baseline 内置名或目录路径]
生成试用页面右下角可收起的小调参条脚本（仅用于 .tasteprint/preview/，交付时不带走）。`;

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

function main() {
  let values;
  try {
    ({ values } = parseArgs({
      options: {
        input: { type: 'string' },
        output: { type: 'string' },
        prefix: { type: 'string', default: 'tp' },
        mode: { type: 'string' },
        baseline: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  if (values.help) return console.log(usage);
  const baseline = readJson(resolveBaselineTokensPath(values.baseline));
  const template = readFileSync(new URL('./page/preview-bar.js', import.meta.url), 'utf8');
  const knobs = values.input === undefined ? {} : readJson(values.input);
  const mode = values.mode ?? findBuiltinBaseline(values.baseline)?.defaultMode;
  const script = injectPreviewData(template, baseline, knobs, { prefix: values.prefix, mode });
  if (values.output === undefined) return process.stdout.write(script);
  try {
    writeFileSync(values.output, script);
  } catch (error) {
    throw new Error(`无法写入文件 ${values.output}（${error.code}）`);
  }
}

try {
  main();
} catch (error) {
  console.error('生成失败：' + error.message);
  process.exitCode = 1;
}
