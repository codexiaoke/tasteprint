import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { BUILTIN_BASELINES, recommendBaseline } from './lib/baselines.js';
import { resolveBaselineDir } from './resolve-baseline.mjs';

const usage = `用法：
  node scripts/baselines.mjs list
      列出内置基准及其参数和设计原则文件路径。
  node scripts/baselines.mjs recommend [--query 场景描述]
      根据场景推荐基准，未命中时使用默认基准。`;

function withPaths(item) {
  const dir = resolveBaselineDir(item.id);
  return { ...item, dir, tokensPath: join(dir, 'tokens.json'), principlesPath: join(dir, 'principles.md') };
}

function main() {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: { query: { type: 'string' }, help: { type: 'boolean', short: 'h' } }
    });
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  const { values, positionals } = args;
  if (values.help || !positionals.length) return console.log(usage);
  const [cmd] = positionals;
  let result;
  if (positionals.length === 1 && cmd === 'list' && values.query === undefined) {
    result = BUILTIN_BASELINES.map(withPaths);
  } else if (positionals.length === 1 && cmd === 'recommend') {
    result = withPaths(recommendBaseline(values.query));
  } else {
    throw new Error('命令或参数有误。\n' + usage);
  }
  console.log(JSON.stringify(result, null, 2));
}

try {
  main();
} catch (error) {
  console.error('基准查询失败：' + error.message);
  process.exitCode = 1;
}
