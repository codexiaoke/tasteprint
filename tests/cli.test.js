import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('../scripts/tokens.mjs', import.meta.url));

function run(cwd, ...args) {
  return spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8' });
}

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), 'tasteprint-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('命令行从任意目录运行，默认输出 JSON，读取文件生成 CSS 和 Tailwind', t => {
  const cwd = workspace(t);
  const json = run(cwd);
  assert.equal(json.status, 0, json.stderr);
  assert.equal(JSON.parse(json.stdout).semantic.light['accent-solid'], '#5156B8');
  writeFileSync(join(cwd, '旋钮.json'), '{"density":"compact","accent":"#F5C400"}');
  const css = run(cwd, '--input', '旋钮.json', '--format', 'css', '--output', '主题.css');
  assert.equal(css.status, 0, css.stderr);
  assert.equal(css.stdout, '');
  const contents = readFileSync(join(cwd, '主题.css'), 'utf8');
  assert.match(contents, /--tp-control-height-md: 28px/);
  assert.match(contents, /--tp-accent-solid: #F5C400/);
  const theme = run(cwd, '--format', 'tailwind', '--prefix', 'demo');
  assert.equal(theme.status, 0, theme.stderr);
  assert.match(theme.stdout, /--color-canvas: var\(--demo-canvas\)/);
});

test('命令行出错时用中文写入标准错误，非零退出且不覆盖已有输出', t => {
  const cwd = workspace(t);
  writeFileSync(join(cwd, 'bad.json'), '{');
  writeFileSync(join(cwd, 'invalid.json'), '{"motion":"fast"}');
  writeFileSync(join(cwd, 'out.css'), '原内容');
  for (const args of [
    ['--format', 'html'], ['--unknown'], ['--input'], ['--input', 'missing.json'],
    ['--input', 'bad.json'], ['--input', 'invalid.json', '--output', 'out.css'],
    ['--output', 'missing/out.css'], ['--format', 'css', '--prefix', 'a;']
  ]) {
    const result = run(cwd, ...args);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /生成失败：[\s\S]*[\u4e00-\u9fff]/);
    assert.equal(result.stdout, '');
  }
  assert.equal(readFileSync(join(cwd, 'out.css'), 'utf8'), '原内容');

  // --no-overwrite protects existing project files like DESIGN.md from silent overwrite.
  writeFileSync(join(cwd, 'DESIGN.md'), '已有设计文档');
  const blocked = run(cwd, '--format', 'design-md', '--output', 'DESIGN.md', '--no-overwrite');
  assert.notEqual(blocked.status, 0);
  assert.match(blocked.stderr, /已存在/);
  assert.equal(readFileSync(join(cwd, 'DESIGN.md'), 'utf8'), '已有设计文档');
  const fresh = run(cwd, '--format', 'design-md', '--output', 'NEW-DESIGN.md', '--no-overwrite');
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.match(readFileSync(join(cwd, 'NEW-DESIGN.md'), 'utf8'), /项目设计系统/);
});
