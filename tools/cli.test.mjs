// Ca mà bộ JSON không chở được: mã thoát theo đầu vào và tham số, sổ mã hỏng.
//   node --test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const run = (root, tool, args, input = '') => {
  const r = spawnSync(process.execPath, [join(root, 'tools', tool), ...args], { input, encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
};
const LINE = JSON.stringify(JSON.parse(readFileSync(join(ROOT, 'testdata/logcheck.json'), 'utf8')).cases[0].line);

test('logcheck: dòng đúng ⇒ thoát 0', () => {
  assert.deepEqual(run(ROOT, 'logcheck.mjs', ['-'], LINE + '\n'), { code: 0, out: '1/1 dòng đúng chuẩn\n' });
});

for (const [name, input] of [['rỗng', ''], ['chỉ dòng trắng', '\n \n']])
  test(`logcheck: đầu vào ${name} ⇒ đỏ, không phải "0/0 đúng"`, () => {
    assert.equal(run(ROOT, 'logcheck.mjs', ['-'], input).code, 1);
  });

test('logcheck: số dòng báo lỗi là số dòng thật, tính cả dòng trắng', () => {
  assert.match(run(ROOT, 'logcheck.mjs', ['-'], `\n${LINE}\nkhông phải JSON\n`).out, /^dòng 3: json$/m);
});

test('logcheck: tham số rỗng (biến shell chưa đặt) ⇒ đỏ, không rơi sang bộ test chung', () => {
  assert.equal(run(ROOT, 'logcheck.mjs', ['']).code, 2);
});

test('logcheck: hai tệp ⇒ đỏ, không im lặng bỏ tệp thứ hai', () => {
  const file = join(ROOT, 'README.md');
  assert.equal(run(ROOT, 'logcheck.mjs', [file, file]).code, 2);
});

for (const tool of ['problem.mjs', 'fingerprint.mjs'])
  test(`${tool}: tham số lạ ⇒ đỏ, không chạy như không có gì`, () => {
    assert.equal(run(ROOT, tool, ['--updte']).code, 2);
  });

/** Chạy `problem.mjs` trên bản sao có mã đầu của sổ bị sửa. */
function withRegistry(change) {
  const root = mkdtempSync(join(tmpdir(), 'es-'));
  try {
    for (const d of ['tools', 'testdata', 'errors']) cpSync(join(ROOT, d), join(root, d), { recursive: true });
    const file = join(root, 'errors/codes.json');
    const registry = JSON.parse(readFileSync(file, 'utf8'));
    Object.assign(registry.codes[0], change);
    writeFileSync(file, JSON.stringify(registry));
    return run(root, 'problem.mjs', []);
  } finally {
    rmSync(root, { recursive: true });
  }
}

test('sổ mã: deprecated là ngày ⇒ xanh', () => {
  assert.equal(withRegistry({ deprecated: '2027-01-01' }).code, 0);
});

for (const [name, change, want] of [
  ['deprecated không phải ngày', { deprecated: true }, /: deprecated$/m],
  ['gõ sai tên trường', { depricated: '2027-01-01' }, /: trường lạ depricated$/m],
  ['status là chuỗi', { status: '403' }, /: status "403"$/m],
])
  test(`sổ mã: ${name} ⇒ đỏ`, () => {
    const r = withRegistry(change);
    assert.equal(r.code, 1);
    assert.match(r.out, want);
  });
