import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILTIN_BASELINES, DEFAULT_BASELINE_ID, findBuiltinBaseline } from './lib/baselines.js';

const skillRoot = fileURLToPath(new URL('../', import.meta.url));

export function resolveBaselineDir(spec) {
  const builtin = findBuiltinBaseline(spec?.trim() || DEFAULT_BASELINE_ID);
  if (builtin) return join(skillRoot, builtin.dir);

  const dir = resolve(spec);
  if (!spec.startsWith('.') && !/[\\/]/.test(spec) && !existsSync(dir)) {
    const ids = BUILTIN_BASELINES.map(item => item.id).join('、');
    throw new Error(`未知内置基准「${spec}」，可用基准为 ${ids}。也可传入包含 tokens.json 的目录路径。`);
  }
  return dir;
}

export function resolveBaselineTokensPath(spec) {
  return join(resolveBaselineDir(spec), 'tokens.json');
}
