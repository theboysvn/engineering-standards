// Bộ kiểm dòng log theo docs/logging.md §1.1–1.3 (mục 1.5) + chạy bộ test chung.
//   node tools/logcheck.mjs              # so với testdata/logcheck.json, sai ⇒ thoát 1
//   node tools/logcheck.mjs <tệp>|-      # kiểm từng dòng JSON (stdout của service), có lỗi hoặc không có dòng nào ⇒ thoát 1
// Không tính lại `error.fingerprint`: khung Rust là `module_path!()`, không nằm trên dòng log (mục 2.2) ⇒ chỉ kiểm dạng.
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const TS = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$/;
const SEVERITY = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'];
const REQUEST_ID = /^[A-Za-z0-9+/=-]{20,128}$/;
const TRACE_ID = /^[0-9a-f]{32}$/;
const SPAN_ID = /^[0-9a-f]{16}$/;
const FINGERPRINT = /^[0-9a-f]{16}$/;
// Mục 1.3: thư viện che theo tên trường (chứa, không phân biệt hoa thường).
const SECRET = /password|passwd|secret|token|cookie|authorization|api_key/i;
const MAX_FRAMES = 30;

/** Số khung: stack Node đếm dòng `at …` (dòng thông điệp không phải khung), stack Rust mỗi dòng một khung. */
function frames(stack) {
  const lines = stack.split('\n').filter((l) => l.trim());
  return lines.filter((l) => /^[ \t]+at /.test(l)).length || lines.length;
}

/** Một dòng log (chuỗi JSON) ⇒ danh sách mã lỗi, rỗng = đúng chuẩn. */
export function check(text) {
  let o;
  try {
    o = JSON.parse(text);
  } catch {
    return ['json'];
  }
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return ['json'];
  const out = [];
  const has = (k) => Object.hasOwn(o, k);
  for (const [k, v] of Object.entries(o)) if (v !== null && typeof v === 'object') out.push(`nested:${k}`);
  if (!TS.test(o.timestamp ?? '')) out.push('timestamp');
  for (const k of ['service.name', 'service.version', 'deployment.environment.name'])
    if (typeof o[k] !== 'string' || !o[k]) out.push(`missing:${k}`);
  if (!SEVERITY.includes(o.severity_text)) out.push('severity_text');
  if (typeof o.body !== 'string') out.push('missing:body');
  if (!['app', 'personal'].includes(o['data.class'])) out.push('data.class');
  if (has('request.id') && !REQUEST_ID.test(o['request.id'])) out.push('request.id');
  if (has('trace_id') && !TRACE_ID.test(o.trace_id)) out.push('trace_id');
  if (has('span_id') && !SPAN_ID.test(o.span_id)) out.push('span_id');
  if (has('user.id') && String(o['user.id']).includes('@')) out.push('user.id');
  for (const [k, v] of Object.entries(o)) if (SECRET.test(k) && v !== '***') out.push(`secret:${k}`);

  const exception = Object.keys(o).some((k) => k.startsWith('exception.'));
  const diag = String(o['event.name'] ?? '').startsWith('diag.');
  if (diag) {
    // Mục 1.2: chẩn đoán của thư viện không phải lỗi.
    if (o.severity_text !== 'WARN') out.push('diag:severity');
    if (exception || has('error.fingerprint')) out.push('diag:error');
    if (!['logs', 'metrics'].includes(o['diag.signal'])) out.push('diag:signal');
  } else if (exception || has('error.fingerprint')) {
    // Bản ghi lỗi: `exception.*` đi cùng dấu. Kiểu có thể vắng (lỗi của gói khác: mục 2, thiếu ⇒ chuỗi rỗng).
    if (typeof o['exception.message'] !== 'string') out.push('error:exception.message');
    if (!FINGERPRINT.test(o['error.fingerprint'] ?? '')) out.push('error:fingerprint');
    const stack = o['exception.stacktrace'];
    if (stack !== undefined && frames(String(stack)) > MAX_FRAMES) out.push('error:stacktrace');
  }
  if (has('http.response.status_code')) {
    // Dòng truy cập (mục 1.1, 1.2): không mang dấu, `url.path` không có query.
    for (const k of ['http.request.method', 'url.path']) if (!has(k)) out.push(`access:${k}`);
    if (String(o['url.path'] ?? '').includes('?')) out.push('access:url.path');
    if (has('error.fingerprint')) out.push('access:fingerprint');
  }
  return out;
}

const args = process.argv.slice(2);
if (args.length > 1 || args[0] === '') {
  console.error('dùng: node logcheck.mjs [<tệp>|-] — đúng một tệp, không rỗng');
  process.exit(2);
}
if (args.length) {
  let total = 0;
  let bad = 0;
  readFileSync(args[0] === '-' ? 0 : args[0], 'utf8').split('\n').forEach((l, i) => {
    if (!l.trim()) return;
    total++;
    const errors = check(l);
    if (errors.length) bad++, console.log(`dòng ${i + 1}: ${errors.join(' ')}`);
  });
  console.log(`${total - bad}/${total} dòng đúng chuẩn`);
  if (!total) console.error('không có dòng log nào để kiểm');
  process.exit(bad || !total ? 1 : 0);
}
const data = JSON.parse(readFileSync(new URL('../testdata/logcheck.json', import.meta.url), 'utf8'));
let bad = 0;
for (const c of data.cases) {
  const got = check(typeof c.line === 'string' ? c.line : JSON.stringify(c.line));
  if (!isDeepStrictEqual(got, c.out)) bad++, console.log(`SAI ${c.name}\n  mong: ${JSON.stringify(c.out)}\n  ra:   ${JSON.stringify(got)}`);
}
console.log(`${data.cases.length - bad}/${data.cases.length} ca đúng`);
process.exit(bad ? 1 : 0);
