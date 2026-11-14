// Run from app/: node ../audit-2026-11-14/_work/lane01/orphans.js
// For each orphan file in MASTER_REGISTRY, count importers in src/ and in tests/e2e.
const fs = require('fs');
const path = require('path');
const M = JSON.parse(fs.readFileSync('../project-control/MASTER_REGISTRY.json', 'utf8'));
const walk = (d, acc = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p, acc); }
    else if (/\.(tsx?|mjs|jsx?)$/.test(e.name)) acc.push(p.split(path.sep).join('/'));
  }
  return acc;
};
const files = [...walk('src'), ...(fs.existsSync('tests') ? walk('tests') : []), ...(fs.existsSync('e2e') ? walk('e2e') : [])];
const srcs = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const counts = { IMPORTED: 0, 'TEST-ONLY': 0, UNREFERENCED: 0 };
for (const o of M.orphanScreenFiles) {
  const p = o.split('\\').join('/');
  const base = path.basename(p).replace(/\.(tsx|ts)$/, '');
  const re = new RegExp(`(from|import\\()\\s*['"][^'"]*/${base}(\\.tsx?)?['"]`);
  const hits = [...srcs].filter(([f, s]) => f !== p && re.test(s)).map(([f]) => f);
  const src = hits.filter((f) => f.startsWith('src/'));
  const tst = hits.filter((f) => !f.startsWith('src/'));
  const k = src.length ? 'IMPORTED' : tst.length ? 'TEST-ONLY' : 'UNREFERENCED';
  counts[k]++;
  console.log(k.padEnd(13), p, '| src:', src.slice(0, 3).join(','), src.length > 3 ? `+${src.length - 3}` : '', '| tests:', tst.length);
}
console.log(JSON.stringify(counts));
