// Run from repo root: node audit-2026-11-14/_work/lane01/journeys.js
// Each MVP journey step: screens (in MASTER? rung, route literally in routes/), endpoints
// (in API_REGISTRY? matched by method+path with :params normalised), acceptance test files on disk.
const fs = require('fs');
const path = require('path');
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const J = rd('project-control/mvp/MVP_JOURNEY_MANIFEST.json');
const M = rd('project-control/MASTER_REGISTRY.json');
const A = rd('project-control/API_REGISTRY.json');
const byId = new Map(M.entries.map((e) => [e.screenId, e]));
const norm = (p) => p.replace(/\?.*$/, '').replace(/:[A-Za-z_]+/g, ':p').replace(/\{[^}]+\}/g, ':p').replace(/\/$/, '');
const eps = new Map(A.endpoints.map((e) => [`${e.method} ${norm(e.path)}`, e]));
const routesDir = 'app/src/routes';
const routeSrc = fs.readdirSync(routesDir).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(path.join(routesDir, f), 'utf8')).join('\n');
let totals = { steps: 0, screenRefs: 0, screenMissing: 0, routeNotLiteral: 0, epRefs: 0, epMissing: 0, epNoTests: 0, accMissing: 0, accRefs: 0 };
const rungs = {};
const uniqScreens = new Set();
for (const j of J.journeys) {
  console.log(`\n## ${j.id} ${j.name} — steps ${j.steps.length}`);
  for (const s of j.steps) {
    totals.steps++;
    const scr = s.screens.map((id) => {
      totals.screenRefs++; uniqScreens.add(id);
      const e = byId.get(id);
      if (!e) { totals.screenMissing++; return `${id}=MISSING`; }
      const routed = routeSrc.includes(`'${e.route}'`) || routeSrc.includes(`"${e.route}"`) || routeSrc.includes(`'${e.name}'`);
      if (!routed) totals.routeNotLiteral++;
      return `${id}=${e.status}${routed ? '' : '(route/name not literal in routes/)'}`;
    });
    const ep = s.endpoints.map((x) => {
      totals.epRefs++;
      const [m, p] = x.split(' ');
      const hit = eps.get(`${m} ${norm(p)}`);
      if (!hit) { totals.epMissing++; return `${x}=NOT_IN_API_REGISTRY`; }
      if (!hit.tests || !hit.tests.length) { totals.epNoTests++; return `${x}=noTests`; }
      return `${x}=ok(${hit.tests.length}t)`;
    });
    const acc = (s.acceptance || []).map((a) => { totals.accRefs++; const ok = fs.existsSync(a.split('#')[0].split(' ')[0]); if (!ok) totals.accMissing++; return ok ? null : `${a}=MISSING`; }).filter(Boolean);
    console.log(`- ${s.id} ${s.name}\n    screens: ${scr.join(', ')}\n    endpoints: ${ep.join(', ')}${acc.length ? '\n    acceptance missing: ' + acc.join(', ') : ''}\n    providers: ${(s.providers || []).join(',')}`);
  }
}
for (const id of uniqScreens) { const e = byId.get(id); const k = e ? e.status : 'MISSING'; rungs[k] = (rungs[k] || 0) + 1; }
console.log('\nTOTALS', JSON.stringify(totals), '\nunique journey screens', uniqScreens.size, JSON.stringify(rungs));
