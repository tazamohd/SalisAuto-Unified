// Lane 04: recompute unreachable screen files (same walk as build-registry.mjs) and
// describe each one. Read-only. Run from repo root.
import fs from 'node:fs';
import path from 'node:path';
const APP = path.resolve('app');
const read = (f) => fs.readFileSync(f, 'utf8');
const all = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(e.name)) all.push(p);
  }
})(path.join(APP, 'src/screens'));
const importsOf = (s) => [...s.matchAll(/from ['"]([^'"]+)['"]/g), ...s.matchAll(/import\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
const resolve = (spec, from) => {
  const base = spec.startsWith('@/') ? path.join(APP, 'src', spec.slice(2)) : spec.startsWith('.') ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) if (fs.existsSync(c)) return c;
  return null;
};
const entry = path.join(APP, 'src/routes/index.tsx');
const reached = new Set();
const q = [entry];
while (q.length) {
  const f = q.pop();
  if (reached.has(f)) continue;
  reached.add(f);
  for (const s of importsOf(read(f))) { const r = resolve(s, f); if (r && !reached.has(r)) q.push(r); }
}
// Also reach from App.tsx/main.tsx (shell may import screens).
for (const e of ['src/App.tsx', 'src/main.tsx']) q.push(path.join(APP, e));
while (q.length) {
  const f = q.pop();
  if (reached.has(f)) continue;
  reached.add(f);
  for (const s of importsOf(read(f))) { const r = resolve(s, f); if (r && !reached.has(r)) q.push(r); }
}
const isTest = (f) => /\.(test|spec)\./.test(f);
const unreached = all.filter((f) => !reached.has(f) && !isTest(f));
const recorded = JSON.parse(read('project-control/MASTER_REGISTRY.json')).orphanScreenFiles.map((f) => path.normalize(path.join(APP, f)));
// who imports each orphan (from anywhere in src, tests, e2e)?
const everywhere = [];
for (const dir of ['src', 'tests', 'e2e']) {
  const d = path.join(APP, dir);
  if (!fs.existsSync(d)) continue;
  (function walk(x) {
    for (const e of fs.readdirSync(x, { withFileTypes: true })) {
      const p = path.join(x, e.name);
      if (e.isDirectory()) walk(p); else if (/\.(tsx?|mjs)$/.test(e.name)) everywhere.push(p);
    }
  })(d);
}
const importers = new Map();
for (const f of everywhere) for (const s of importsOf(read(f))) { const r = resolve(s, f); if (r) { if (!importers.has(r)) importers.set(r, []); importers.get(r).push(path.relative(APP, f).split(path.sep).join('/')); } }
const describe = (f) => {
  const t = read(f);
  const m = t.match(/\/\*\*([\s\S]*?)\*\//);
  const doc = m ? m[1].replace(/\s*\*\s?/g, ' ').trim().slice(0, 160) : '';
  const exp = [...t.matchAll(/export (?:function|const) (\w+)/g)].map((x) => x[1]).slice(0, 4).join(',');
  return { lines: t.split('\n').length, exp, doc };
};
const rows = unreached.map((f) => ({ file: path.relative(APP, f).split(path.sep).join('/'), ...describe(f), importedBy: (importers.get(f) ?? []).filter((x) => x !== path.relative(APP, f)) }));
console.log(JSON.stringify({ count: unreached.length, recordedCount: recorded.length,
  inRecordNotNow: recorded.filter((r) => !unreached.includes(r)).map((r) => path.relative(APP, r)),
  nowNotInRecord: unreached.filter((u) => !recorded.includes(u)).map((u) => path.relative(APP, u)), rows }, null, 1));
