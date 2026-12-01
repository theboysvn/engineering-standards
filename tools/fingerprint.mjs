// Bản tham chiếu dấu vân tay lỗi (docs/logging.md §2) + chạy bộ test chung.
//   node tools/fingerprint.mjs            # so với testdata/fingerprint.json, sai ⇒ thoát 1
//   node tools/fingerprint.mjs --update   # ghi lại các trường "out" (chỉ khi luật đổi có PO chốt)
// Regex cố ý chỉ dùng thứ Rust `regex` cũng hiểu giống hệt: không lookaround, không \d \w \b \s
// (Rust mặc định Unicode cho chúng, JS thì không ⇒ hai bên ra khác nhau).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const RULES = [
  [/"[^"]*"|'[^']*'|`[^`]*`/g, '<s>'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>'],
  [/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g, '<id>'],
  [/(?:::ffff:)?[0-9]{1,3}(?:\.[0-9]{1,3}){3}(?::[0-9]{1,5})?/g, '<ip>'],
  [/[0-9a-fA-F]{16,}/g, '<id>'],
  [/0[xX][0-9a-fA-F]+/g, '<n>'],
  [/[0-9]+(?:\.[0-9]+)?/g, '<n>'],
];

export function pattern(text) {
  let s = (text ?? '').trim().split('\n')[0].replace(/\r/g, '');
  for (const [re, to] of RULES) s = s.replace(re, to);
  return s.replace(/[ \t]+/g, ' ').trim();
}

export function frameJs(stack, root) {
  for (const line of stack.split('\n')) {
    const m = /^[ \t]*at (?:async )?(?:(.+?) \()?(.+?):[0-9]+:[0-9]+\)?$/.exec(line);
    if (!m) continue;
    const file = m[2].replace(/^file:\/\//, '');
    if (!file.startsWith(root + '/') || file.includes('/node_modules/')) continue;
    const fn = (m[1] ?? '<anonymous>').replace(/^new /, '');
    return `${file.slice(root.length + 1)}::${fn}`;
  }
  return '';
}

export function frameRust(backtrace, crates) {
  for (const line of backtrace.split('\n')) {
    const m = /^[ \t]*[0-9]+: (.+)$/.exec(line);
    if (!m) continue;
    const sym = m[1].trim().replace(/::h[0-9a-f]{16}$/, '').replaceAll('::{{closure}}', '');
    const bare = sym.replace(/^<+/, '');
    if (crates.some((c) => bare.startsWith(c + '::'))) return sym;
  }
  return '';
}

export function fingerprint({ service, type, message, body, frame }) {
  const input = [service, type ?? '', pattern(message || body), frame ?? ''].join('\n');
  return createHash('sha256').update(input, 'utf8').digest('hex').slice(0, 16);
}

const file = new URL('../testdata/fingerprint.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
const update = process.argv.includes('--update');
let bad = 0;
const check = (c, got) => {
  if (update) c.out = got;
  else if (c.out !== got) bad++, console.log(`SAI ${c.name}\n  mong: ${c.out}\n  ra:   ${got}`);
};
for (const c of data.pattern) check(c, pattern(c.in));
for (const c of data.frame) check(c, c.lang === 'js' ? frameJs(c.stack, c.root) : frameRust(c.stack, c.crates));
for (const c of data.fingerprint) check(c, fingerprint(c));
const n = data.pattern.length + data.frame.length + data.fingerprint.length;
if (update) writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log(update ? `đã ghi ${n} ca` : `${n - bad}/${n} ca đúng`);
process.exit(bad ? 1 : 0);
