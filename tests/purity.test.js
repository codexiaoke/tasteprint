import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const libDir = join(root, 'scripts/lib');
const pageDir = join(root, 'scripts/page');

function listJs(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listJs(full));
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

test('package.json 不包含任何第三方依赖', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});

test('scripts/lib 下模块保持纯函数且确定性（无 node:、DOM、随机数或当前时间）', () => {
  const files = listJs(libDir);
  assert.ok(files.length >= 6);
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /from\s+['"]node:/, `${file} 不应导入 node: 模块`);
    assert.doesNotMatch(src, /\b(process|fs|window|document)\b/, `${file} 不应依赖宿主全局对象`);
    assert.doesNotMatch(src, /\b(Math\.random|Date\.now|new\s+Date)\b/, `${file} 不应使用随机或当前时间`);
  }
});

test('scripts/page 下页面脚本均为合法独立表达式且不发起网络请求或碰 Cookie', () => {
  const files = listJs(pageDir);
  assert.deepEqual(
    files.map(f => f.split('/').pop()).sort(),
    ['audit-page.js', 'collect-style.js', 'preview-bar.js', 'scan-image.js']
  );
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    assert.doesNotThrow(() => new Function('return (' + src.replace(/;\s*$/, '') + '\n)'), `${file} 语法无效`);
    assert.doesNotMatch(src, /\b(fetch|XMLHttpRequest|sessionStorage|document\.cookie)\b/,
      `${file} 不应访问网络或 Cookie`);
    if (!file.endsWith('preview-bar.js')) {
      assert.doesNotMatch(src, /\blocalStorage\b/, `${file} 只读脚本不应访问 localStorage`);
    }
  }
});
