import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { generateTokens } from './lib/tokens.js';
import { toCss, toTailwind } from './lib/styles.js';

const usage = `用法：node scripts/tokens.mjs [--input 旋钮.json] [--format json|css|tailwind] [--output 文件] [--prefix tp]
默认使用基准旋钮，将 JSON 写到标准输出。--prefix 指定 CSS 变量前缀。`;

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
        format: { type: 'string', default: 'json' },
        prefix: { type: 'string', default: 'tp' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  const { help, input, output, format, prefix } = values;
  if (help) return console.log(usage);
  const baseline = readJson(new URL('../baseline/tokens.json', import.meta.url));
  const tokens = generateTokens(baseline, input === undefined ? {} : readJson(input));
  let result;
  switch (format) {
    case 'json': result = JSON.stringify(tokens, null, 2) + '\n'; break;
    case 'css': result = toCss(tokens, prefix); break;
    case 'tailwind': result = toTailwind(tokens, prefix); break;
    default: throw new Error('输出格式必须是 json、css 或 tailwind');
  }
  if (output === undefined) return process.stdout.write(result);
  try {
    writeFileSync(output, result);
  } catch (error) {
    throw new Error(`无法写入文件 ${output}（${error.code}）`);
  }
}

try {
  main();
} catch (error) {
  console.error('生成失败：' + error.message);
  process.exitCode = 1;
}
