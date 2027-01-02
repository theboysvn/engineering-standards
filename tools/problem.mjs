// Bản tham chiếu thân lỗi (docs/errors.md) + chạy bộ test chung + kiểm sổ mã.
//   node tools/problem.mjs            # so với testdata/problem.json + kiểm errors/codes.json, sai ⇒ thoát 1
//   node tools/problem.mjs --update   # ghi lại các trường "out" (chỉ khi luật đổi có PO chốt)
import { readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

export const TYPE_BASE = 'https://errors.theboys.vn/';
// Đúng chữ Node `http.STATUS_CODES` và Rust `http::StatusCode::canonical_reason` cùng ra (đo 2026-12-03); RFC 9110 đổi tên
// 413/422 nhưng hai thư viện chưa đổi — client không đọc `title` nên giữ chữ của thư viện.
const TITLES = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed',
  409: 'Conflict', 410: 'Gone', 412: 'Precondition Failed', 413: 'Payload Too Large', 415: 'Unsupported Media Type',
  422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented',
  502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout',
};
const NEW_CODE = /^[A-Z][A-Z0-9_]*[A-Z0-9]$/;
const ANY_CODE = /^[A-Za-z0-9_]{1,63}$/;
const TRACE_ID = /^[0-9a-f]{32}$/;

/** Mã thư viện nhận (mã mới + mã cũ giữ nguyên chữ). */
export const codeAccepted = (code) => ANY_CODE.test(code);

/** `in` của một ca ⇒ response lỗi mong đợi. */
export function problem(input) {
  const { status, code, detail, errors, retryAfter, requestId, traceId } = input;
  if (!(status in TITLES)) throw new Error(`status ${status} chưa có trong bảng title`);
  if (code !== undefined && !codeAccepted(code)) throw new Error(`mã sai luật: ${code}`);
  if (traceId !== undefined && !TRACE_ID.test(traceId)) throw new Error(`traceId sai: ${traceId}`);
  const body = { type: code ? TYPE_BASE + code : 'about:blank', title: TITLES[status], status };
  if (detail !== undefined) body.detail = detail;
  if (code !== undefined) body.errorCode = code;
  if (errors !== undefined) body.errors = errors;
  if (requestId !== undefined) body.requestId = requestId;
  if (traceId !== undefined) body.traceId = traceId;
  const headers = { 'content-type': 'application/problem+json' };
  if (status === 401) headers['www-authenticate'] = 'Bearer';
  if (retryAfter !== undefined) headers['retry-after'] = String(retryAfter);
  return { headers, body, errorType: code ?? null };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FIELDS = ['code', 'owner', 'status', 'since', 'legacy', 'deprecated', 'title', 'description'];

function checkRegistry(registry) {
  const bad = [];
  const seen = new Set();
  for (const c of registry.codes) {
    const where = `sổ mã ${c.code}`;
    if (seen.has(c.code)) bad.push(`${where}: trùng`);
    seen.add(c.code);
    if (!(c.legacy ? ANY_CODE : NEW_CODE).test(c.code) || c.code.length > 63) bad.push(`${where}: sai luật chữ`);
    if (!c.owner) bad.push(`${where}: thiếu owner`);
    if (!Number.isInteger(c.status) || !(c.status in TITLES)) bad.push(`${where}: status ${JSON.stringify(c.status)}`);
    if (!DATE.test(c.since ?? '')) bad.push(`${where}: since`);
    if ('deprecated' in c && !DATE.test(c.deprecated)) bad.push(`${where}: deprecated`);
    for (const k of Object.keys(c)) if (!FIELDS.includes(k)) bad.push(`${where}: trường lạ ${k}`);
    for (const k of ['title', 'description'])
      for (const lang of ['vi', 'en']) if (!c[k]?.[lang]) bad.push(`${where}: thiếu ${k}.${lang}`);
  }
  return { bad, seen };
}

if (process.argv.slice(2).some((a) => a !== '--update')) {
  console.error('dùng: node tools/problem.mjs [--update]');
  process.exit(2);
}
const update = process.argv.includes('--update');
const path = new URL('../testdata/problem.json', import.meta.url);
const data = JSON.parse(readFileSync(path, 'utf8'));
const registry = JSON.parse(readFileSync(new URL('../errors/codes.json', import.meta.url), 'utf8'));
const { bad, seen } = checkRegistry(registry);
let ok = 0;
let total = 0;
for (const c of data.cases) {
  total++;
  const got = problem(c.in);
  if (c.in.code !== undefined && !seen.has(c.in.code)) bad.push(`ca "${c.name}": mã ${c.in.code} chưa có trong sổ`);
  if (update) c.out = got;
  else if (isDeepStrictEqual(c.out, got)) ok++;
  else bad.push(`ca "${c.name}": out khác bản tham chiếu`);
}
for (const [want, list] of [[true, data.codes.accepted], [false, data.codes.rejected]])
  for (const code of list) {
    total++;
    if (codeAccepted(code) === want) ok++;
    else bad.push(`mã "${code}": mong ${want ? 'nhận' : 'từ chối'}`);
  }
if (update) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
  console.log(`đã ghi ${data.cases.length} out — đọc lại từng ca trước khi commit`);
} else console.log(`${ok}/${total} ca đúng`);
for (const b of bad) console.error(b);
process.exit(bad.length ? 1 : 0);
