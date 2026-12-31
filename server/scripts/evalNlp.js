// Đánh giá FR-07 (A-28): so regex với LLM trên ai/eval/{dev,test}.jsonl.
//   node scripts/evalNlp.js dev regex
//   node scripts/evalNlp.js dev llm        (cần ai\serve.bat đang chạy)
// Tập test chỉ chạy MỘT lần cho mỗi bộ đọc: đã có kết quả thì từ chối chạy lại.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { regexParse } from '../src/services/nlpService.js';
import { makeLlmParser } from '../src/services/llmParser.js';

const EVAL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../ai/eval');
const NOW = new Date(2026, 10, 3, 7, 30); // Thứ 3, 03/11/2026 07:30, như nhãn trong tập đánh giá
const FIELDS = ['date', 'start', 'end', 'attendees', 'equipment'];

const [split, mode] = process.argv.slice(2);
if (!['dev', 'test'].includes(split) || !['regex', 'llm'].includes(mode)) {
  console.error('Cách dùng: node scripts/evalNlp.js <dev|test> <regex|llm>');
  process.exit(1);
}

const file = path.join(EVAL, `${split}.jsonl`);
const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const frozen = fs.readFileSync(path.join(EVAL, 'CHECKSUMS.txt'), 'utf8');
if (!frozen.includes(`${sha} *${split}.jsonl`)) {
  console.error(`${split}.jsonl đã bị sửa sau khi khóa (sha256 ${sha}). Dừng.`);
  process.exit(1);
}
const outDir = path.join(EVAL, 'results');
const outFile = path.join(outDir, `${split}-${mode}.json`);
if (split === 'test' && fs.existsSync(outFile)) {
  console.error(`Tập test đã chạy với ${mode} (${outFile}). Không chạy lại.`);
  process.exit(1);
}

const cases = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const llm = mode === 'llm'
  ? makeLlmParser({
      url: process.env.LABMATE_LLM_URL || 'http://127.0.0.1:8001/v1',
      model: process.env.LABMATE_LLM_MODEL || 'labmate-qwen',
      apiKey: process.env.LABMATE_LLM_TOKEN || '',
      timeoutMs: 60000,
    })
  : null;

const same = (f, a, b) => (f === 'equipment' ? [...a].sort().join() === [...b].sort().join() : a === b);
const rows = [];
for (const c of cases) {
  const t0 = performance.now();
  let got;
  let error = null;
  try {
    got = llm ? await llm(c.text, NOW) : regexParse(c.text, NOW);
  } catch (e) {
    error = `${e.name}: ${e.message}`;
    got = { date: null, start: null, end: null, attendees: null, equipment: [] };
  }
  const ms = Math.round(performance.now() - t0);
  const wrong = FIELDS.filter((f) => !same(f, got[f], c.expected[f]));
  rows.push({ id: c.id, text: c.text, expected: c.expected, got, wrong, ms, error });
  console.log(`${wrong.length ? '✗' : '✓'} ${c.id} ${ms}ms ${wrong.length ? `sai: ${wrong.join(', ')}` : ''}${error ? ` LỖI ${error}` : ''}`);
}

const n = rows.length;
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
const summary = {
  split, mode, n, sha256: sha, at: new Date().toISOString(),
  exact: rows.filter((r) => r.wrong.length === 0).length,
  perField: Object.fromEntries(FIELDS.map((f) => [f, rows.filter((r) => !r.wrong.includes(f)).length])),
  errors: rows.filter((r) => r.error).length,
  latencyMs: { median: ms[Math.floor((n - 1) / 2)], max: ms[n - 1] },
};
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outFile, JSON.stringify({ summary, rows }, null, 2));
console.log(`\n${split}/${mode}: đúng toàn bộ ${summary.exact}/${n}`, summary.perField, `lỗi ${summary.errors}`, summary.latencyMs);
