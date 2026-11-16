// Run from repo root: node audit-2026-11-14/_work/lane01/spotcheck.js
// Stratified sample: per capability, the first screen (by id) of every rung present.
// Resolves screen name -> component file via routes/index.tsx lazyNamed() and domain barrels,
// then reports independent indicators read from the file itself.
const fs = require('fs');
const path = require('path');
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const M = rd('project-control/MASTER_REGISTRY.json');
const C = rd('project-control/CAPABILITY_REGISTRY.json');
const byId = new Map(M.entries.map((e) => [e.screenId, e]));
const APP = 'app/src';
const resolveSpec = (spec, from) => {
  let base = spec.startsWith('@/') ? path.join(APP, spec.slice(2)) : path.resolve(path.dirname(from), spec);
  for (const ext of ['.tsx', '.ts', '/index.tsx', '/index.ts']) if (fs.existsSync(base + ext)) return path.relative('.', base + ext).split(path.sep).join('/');
  return null;
};
const nameToFile = new Map();
const routes = fs.readFileSync(`${APP}/routes/index.tsx`, 'utf8');
for (const m of routes.matchAll(/['"]?([\w.\-]+)['"]?\s*:\s*lazyNamed\(\s*\(\)\s*=>\s*import\(\s*'([^']+)'\s*\)\s*,\s*'(\w+)'/g)) {
  nameToFile.set(m[1], { file: resolveSpec(m[2], `${APP}/routes/index.tsx`), exp: m[3] });
}
const bdir = `${APP}/screens/domains`;
for (const f of fs.readdirSync(bdir)) {
  const full = path.join(bdir, f); const s = fs.readFileSync(full, 'utf8');
  const imports = new Map();
  for (const m of s.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g)) for (const n of m[1].split(',')) { const [a, b] = n.trim().split(/\s+as\s+/); if (a) imports.set((b || a).trim(), { file: resolveSpec(m[2], full), exp: a.trim() }); }
  for (const m of s.matchAll(/^\s*'?([\w.\-]+)'?\s*:\s*(\w+)\s*,?\s*$/gm)) if (imports.has(m[2]) && !nameToFile.has(m[1])) nameToFile.set(m[1], imports.get(m[2]));
}
const sample = [];
for (const cap of C.capabilities) {
  const seen = new Set();
  for (const id of [...cap.screens].sort()) { const e = byId.get(id); if (!e || seen.has(e.status)) continue; seen.add(e.status); sample.push([cap.id, e]); }
}
const routeLiteral = (r) => routes.includes(`'${r}'`);
const genScreens = fs.readFileSync(`${APP}/data/generated/screens.ts`, 'utf8') + (fs.existsSync(`${APP}/data/generated/spec-screens.ts`) ? fs.readFileSync(`${APP}/data/generated/spec-screens.ts`, 'utf8') : '');
const out = [];
for (const [cap, e] of sample) {
  const r = nameToFile.get(e.name);
  let ind = 'UNRESOLVED';
  if (r && r.file) {
    const s = fs.readFileSync(r.file, 'utf8');
    const has = (re) => re.test(s);
    ind = [
      has(/use(Paged)?Collection\(|useQuery\(|Api\(\)|\w+Api\.\w+\(|request</) ? 'seam' : 'NOSEAM',
      has(/generated\/tables|from '@\/data\/(fixtures|mock|demo)/) ? 'FIXTUREIMPORT' : '',
      has(/LoadingState|<Loading|isLoading|ScreenFrame|ReportState|<Skeleton/) ? 'L' : '-',
      has(/ErrorState|isError|ReportState|ScreenFrame/) ? 'E' : '-',
      has(/EmptyState|GapCard|NoData|emptyTitle|empty=/) ? 'Em' : '-',
      has(/toast|Toast|SuccessState|success/) ? 'S' : '-',
    ].filter(Boolean).join(' ');
  }
  out.push({ cap, id: e.screenId, rung: e.status, route: e.route, routeLit: routeLiteral(e.route), inGen: genScreens.includes(`'${e.route}'`) || genScreens.includes(`"${e.route}"`), file: r ? r.file : null, reg: `db=${e.dataBacked} L=${e.loadingState} E=${e.errorState} Em=${e.emptyState} S=${e.successState} ds=${e.dataSource.join('|')}`, ind });
}
for (const o of out) console.log(JSON.stringify(o));
console.log('sample size', out.length, 'resolved', out.filter((o) => o.file).length);
