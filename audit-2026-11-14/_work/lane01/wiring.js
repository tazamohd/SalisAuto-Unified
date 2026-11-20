// Run from repo root: node audit-2026-11-14/_work/lane01/wiring.js
// Static check: is each MVP journey endpoint called from app/src?
//  LITERAL  — a string/template in app/src matches the path (params as wildcards)
//  COLLECTION — base path is a generic collection in app/src/data/repository/collections.ts
//               (list/create/get/patch/delete through useCollection) — shape-matched only
//  NONE     — no caller found in app/src (server-only, or called from outside app/)
const fs = require('fs');
const path = require('path');
const J = JSON.parse(fs.readFileSync('project-control/mvp/MVP_JOURNEY_MANIFEST.json', 'utf8'));
const walk = (d, acc = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (/\.(tsx?)$/.test(e.name) && !/generated|ar-overrides|ar-supplement|\.test\./.test(p)) acc.push(p);
  }
  return acc;
};
const src = walk('app/src').map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const coll = fs.readFileSync('app/src/data/repository/collections.ts', 'utf8');
const collPaths = new Set([...coll.matchAll(/:\s*'([a-z0-9\-/:]+)'/g)].map((m) => m[1]));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const res = { LITERAL: 0, COLLECTION: 0, NONE: 0 };
const none = [];
const seen = new Set();
for (const j of J.journeys) for (const s of j.steps) for (const ep of s.endpoints) {
  if (seen.has(ep)) continue; seen.add(ep);
  const [method, full] = ep.split(' ');
  const p = full.replace('/api/v1/', '');
  const segs = p.split('/');
  const re = new RegExp(segs.map((g) => (g.startsWith(':') ? "[^'\"`/]+" : esc(g))).join('/') + "(['\"`?]|$)");
  // template literal form: `${root}/x/${id}/y`
  const reTpl = new RegExp(segs.map((g) => (g.startsWith(':') ? '\\$\\{[^}]+\\}' : esc(g))).join('/'));
  let kind = 'NONE';
  if (reTpl.test(src) || re.test(src)) kind = 'LITERAL';
  else {
    const base = segs.filter((g) => !g.startsWith(':')).join('/');
    const shapeOk = segs.length === 1 || (segs.length >= 2 && segs[segs.length - 1].startsWith(':') && !segs.slice(0, -1).some((g) => g.startsWith(':')));
    if (collPaths.has(base) && shapeOk && ['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) kind = 'COLLECTION';
  }
  res[kind]++;
  if (kind === 'NONE') none.push(`${s.id} ${ep}`);
}
console.log('unique endpoints', seen.size, JSON.stringify(res));
console.log('NO caller in app/src:');
for (const n of none) console.log('  ', n);
