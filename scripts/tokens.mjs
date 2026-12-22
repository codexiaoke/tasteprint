import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { generateTokens } from './lib/tokens.js';
import { exportTokens, EXPORTER_FORMATS } from './lib/exporters/index.js';

const usage = `用法：node scripts/tokens.mjs [--input 旋钮.json] [--format ${EXPORTER_FORMATS.join('|')}] [--output 文件] [--no-overwrite] [--prefix tp] [--name 项目名] [--baseline 基准目录]
默认使用基准旋钮，将 JSON 写到标准输出。--prefix 指定 CSS 变量前缀；--name 用于 design-md 标题；--no-overwrite 在目标文件已存在时拒绝覆盖。`;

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
        'no-overwrite': { type: 'boolean', default: false },
        format: { type: 'string', default: 'json' },
        prefix: { type: 'string', default: 'tp' },
        name: { type: 'string' },
        baseline: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  const { help, input, output, format, prefix, name, baseline: baselineDir } = values;
  const noOverwrite = values['no-overwrite'];
  if (help) return console.log(usage);
  const baselinePath = baselineDir
    ? join(baselineDir, 'tokens.json')
    : new URL('../baseline/tokens.json', import.meta.url);
  const baseline = readJson(baselinePath);
  const tokens = generateTokens(baseline, input === undefined ? {} : readJson(input));
  const result = exportTokens(format, tokens, { prefix, name: name || '项目设计系统' });
  if (output === undefined) return process.stdout.write(result);
  try {
    writeFileSync(output, result, noOverwrite ? { flag: 'wx' } : undefined);
  } catch (error) {
    if (noOverwrite && error.code === 'EEXIST') {
      throw new Error(`目标文件 ${output} 已存在，已中止写入以防覆盖（如需覆盖请先征得用户同意）`);
    }
    throw new Error(`无法写入文件 ${output}（${error.code}）`);
  }
}

try {
  main();
} catch (error) {
  console.error('生成失败：' + error.message);
  process.exitCode = 1;
}
