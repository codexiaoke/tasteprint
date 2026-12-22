import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { scanSourceHardcoded, summarizeAudit } from './lib/audit.js';

const usage = `用法：
  node scripts/audit.mjs --print-auditor
      输出页面通用检查脚本。建议直接从文件 scripts/page/audit-page.js 注入浏览器执行，保存返回的 JSON。
  node scripts/audit.mjs [--input raw.json ...] [--scan-file 文件 ...] [--max 10] [--output summary.json]
      汇总一份或多份页面检查结果与本次改动文件的源码硬编码检查，按严重度排序并最多保留 --max 条（传 --output 时静默写文件，否则打印到标准输出）。`;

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
        'print-auditor': { type: 'boolean' },
        input: { type: 'string', multiple: true },
        'scan-file': { type: 'string', multiple: true },
        max: { type: 'string', default: '10' },
        output: { type: 'string' },
        help: { type: 'boolean', short: 'h' }
      }
    }));
  } catch {
    throw new Error('参数有误，请检查参数名和取值。\n' + usage);
  }
  if (values.help) return console.log(usage);
  if (values['print-auditor']) {
    return process.stdout.write(readFileSync(new URL('./page/audit-page.js', import.meta.url), 'utf8'));
  }
  const inputPaths = values.input || [];
  const scanPaths = values['scan-file'] || [];
  if (inputPaths.length === 0 && scanPaths.length === 0) {
    throw new Error('请提供 --input 或 --scan-file。\n' + usage);
  }
  const maxIssues = Number(values.max);
  const reports = inputPaths.map(readJson);
  const reportArg = reports.length === 0 ? null : reports.length === 1 ? reports[0] : reports;
  const files = scanPaths.map(path => {
    try {
      return { path, content: readFileSync(path, 'utf8') };
    } catch (error) {
      throw new Error(`无法读取源码文件 ${path}（${error.code}）`);
    }
  });
  const sourceIssues = scanSourceHardcoded(files);
  const summary = summarizeAudit(reportArg, { sourceIssues, maxIssues });
  const json = JSON.stringify(summary, null, 2) + '\n';
  if (values.output === undefined) return process.stdout.write(json);
  try {
    writeFileSync(values.output, json);
  } catch (error) {
    throw new Error(`无法写入文件 ${values.output}（${error.code}）`);
  }
}

try {
  main();
} catch (error) {
  console.error('检查失败：' + error.message);
  process.exitCode = 1;
}
