// Lane 04: compare the router table (routes/index.tsx) with the master registry. Read-only.
import fs from 'node:fs';
const src = 'app/src/';
const arr = (file, marker) => {
  const t = fs.readFileSync(src + file, 'utf8');
  const i = t.indexOf('= [', t.indexOf(marker)) + 2;
  const j = t.lastIndexOf('\n]');
  return JSON.parse(t.slice(i, j + 2));
};
const REG = arr('data/generated/master-registry.ts', 'export const REGISTRY:');
const SCREENS = arr('data/generated/screens.ts', 'export const SCREENS:');
const SPEC = arr('data/generated/spec-screens.ts', 'export const SPEC_SCREENS:');
const idx = fs.readFileSync(src + 'routes/index.tsx', 'utf8');

const routes = new Map(); // path -> {name, kind}
for (const s of SCREENS) routes.set(s.route, { name: s.name, kind: 'SCREENS' });
for (const s of SPEC.filter((x) => !x.designScreen)) routes.set(s.route, { name: s.name, kind: 'SPEC' });
// extra literal route arrays
for (const m of idx.matchAll(/\{ name: '([^']+)', path: '([^']+)' \}/g)) routes.set(m[2], { name: m[1], kind: 'EXTRA' });
for (const m of idx.matchAll(/<Route\s+(?:key=\{?[^ ]+\}?\s+)?path="([^"]+)"/g)) if (!routes.has(m[1])) routes.set(m[1], { name: '(literal)', kind: 'LITERAL' });
for (const p of ['/inbox', '/inbox/:conversation']) routes.set(p, { name: 'Inbox', kind: 'EXTRA' });
for (const p of ['/ai-chatbot', '/ai-chatbot-assistant', '/ai-service-advisor', '/technician-app-jobs', '/technician-mobile']) routes.set(p, { name: '(redirect)', kind: 'REDIRECT' });

const regNames = new Set(REG.map((r) => r.name));
const regRoutes = new Set(REG.map((r) => r.route));
const out = {
  registry: REG.length,
  registryByCategory: REG.reduce((a, r) => ((a[r.category] = (a[r.category] ?? 0) + 1), a), {}),
  registryByStatus: REG.reduce((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {}),
  screens: SCREENS.length,
  spec: SPEC.length,
  specNoDesign: SPEC.filter((x) => !x.designScreen).length,
  routesTotal: routes.size,
  routesByKind: [...routes.values()].reduce((a, r) => ((a[r.kind] = (a[r.kind] ?? 0) + 1), a), {}),
  routedNotRegistered: [...routes].filter(([p, r]) => !regRoutes.has(p) && !regNames.has(r.name)).map(([p, r]) => `${r.kind} ${r.name} ${p}`),
  registeredNotRouted: REG.filter((r) => !routes.has(r.route)).map((r) => `${r.name} ${r.route} ${r.category}`),
};
console.log(JSON.stringify(out, null, 1));
