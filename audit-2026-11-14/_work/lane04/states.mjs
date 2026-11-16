// Lane 04: per-component state check. Resolves each registry screen to the component that
// renders it (routes/index.tsx lazyNamed + screens/domains/*.ts barrels), extracts that
// component's own function body, and looks for loading / error / empty signals there
// (plus in same-file components it renders). Compares to the registry's file-level claim.
// Read-only. Run from repo root.
import fs from 'node:fs';
import path from 'node:path';
const APP = 'app/src';
const read = (f) => fs.readFileSync(f, 'utf8');
const resolveFile = (spec, from) => {
  const base = spec.startsWith('@/') ? path.join(APP, spec.slice(2)) : path.resolve(path.dirname(from), spec);
  for (const c of [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) if (fs.existsSync(c)) return path.normalize(c);
  return null;
};
const map = new Map(); // screen name -> {file, exp}
const idx = read(`${APP}/routes/index.tsx`);
for (const m of idx.matchAll(/'?([\w.-]+)'?: lazyNamed\(\(\) => import\('([^']+)'\), '(\w+)'\)/g)) {
  map.set(m[1], { file: resolveFile(m[2], `${APP}/routes/index.tsx`), exp: m[3] });
}
for (const f of fs.readdirSync(`${APP}/screens/domains`)) {
  const p = path.join(APP, 'screens/domains', f);
  const src = read(p);
  const imports = new Map();
  for (const m of src.matchAll(/import \{([^}]+)\} from '([^']+)'/g)) {
    for (const part of m[1].split(',')) {
      const [orig, alias] = part.trim().split(/\s+as\s+/);
      if (orig) imports.set((alias ?? orig).trim(), { exp: orig.trim(), file: resolveFile(m[2], p) });
    }
  }
  for (const m of src.matchAll(/^\s*'?([\w.-]+)'?:\s*(\w+),?\s*$/gm)) {
    const imp = imports.get(m[2]);
    if (imp && !map.has(m[1])) map.set(m[1], imp);
  }
  for (const m of src.matchAll(/^\s*(\w+),\s*$/gm)) {
    const imp = imports.get(m[1]);
    if (imp && !map.has(m[1])) map.set(m[1], imp);
  }
  for (const m of src.matchAll(/^\s*'?([\w.-]+)'?:\s*\{\s*component:\s*(\w+)/gm)) {
    const imp = imports.get(m[2]);
    if (imp && !map.has(m[1])) map.set(m[1], imp);
  }
}
const bodyOf = (src, name) => {
  const re = new RegExp(`(?:export )?(?:function ${name}\\b|const ${name}\\s*=)`);
  const m = re.exec(src);
  if (!m) return null;
  const rest = src.slice(m.index);
  const next = rest.slice(1).search(/\n(?:export )?(?:function [A-Z]|const [A-Z]\w* = \()/);
  return next === -1 ? rest : rest.slice(0, next + 1);
};
const SIG = {
  loading: /isLoading|isPending|<Loading\b|<Skeleton|loading[=:]|<ReportState|<ScreenFrame|status === 'loading'|LoadingState|<TableSkeleton|Spinner/,
  error: /ErrorState|isError|<ReportState|<ScreenFrame|LoadError|error[=:]\s*\{?|\.error\b/,
  empty: /EmptyState|emptyTitle|empty[A-Z]?\w*[=:]|<GapCard|NoMatches|length === 0|\.length \?|!\w+\.length|<ScreenFrame|NoData/,
};
const reg = JSON.parse(read('project-control/MASTER_REGISTRY.json')).entries.filter((e) => e.category === 'PRODUCT');
const rows = [];
for (const e of reg) {
  const loc = map.get(e.name);
  if (!loc || !loc.file) { rows.push({ name: e.name, unresolved: true, status: e.status }); continue; }
  // follow `export { X } from './y'` re-exports
  for (let hop = 0; hop < 3; hop++) {
    const t = read(loc.file);
    const re = new RegExp(`export \{[^}]*\b${loc.exp}\b[^}]*\} from '([^']+)'`);
    const mm = re.exec(t);
    if (!mm || new RegExp(`function ${loc.exp}\b`).test(t)) break;
    loc.file = resolveFile(mm[1], loc.file);
  }
  const src = read(loc.file);
  let body = bodyOf(src, loc.exp) ?? '';
  // include same-file components the body renders (one level)
  for (const m of body.matchAll(/<([A-Z]\w+)/g)) {
    const b = bodyOf(src, m[1]);
    if (b && b !== body) body += b;
  }
  const got = Object.fromEntries(Object.entries(SIG).map(([k, re]) => [k, re.test(body)]));
  const claim = { loading: e.loadingState, error: e.errorState, empty: e.emptyState };
  const mism = Object.keys(SIG).filter((k) => claim[k] === 'DONE' && !got[k]);
  rows.push({ name: e.name, status: e.status, file: loc.file.replace(/\\/g, '/'), exp: loc.exp, claim, got, mism, bodyLines: body.split('\n').length });
}
const resolved = rows.filter((r) => !r.unresolved);
console.log(JSON.stringify({
  product: reg.length, resolved: resolved.length, unresolved: rows.filter((r) => r.unresolved).map((r) => r.name),
  claimDoneAll3: resolved.filter((r) => ['loading', 'error', 'empty'].every((k) => r.claim[k] === 'DONE')).length,
  mismatches: resolved.filter((r) => r.mism.length).map((r) => `${r.name} | ${r.file}#${r.exp} | claimed DONE but no ${r.mism.join('+')} in component (${r.bodyLines} lines)`),
}, null, 1));
fs.writeFileSync('audit-2026-11-14/_work/lane04/states-rows.json', JSON.stringify(rows, null, 1));
