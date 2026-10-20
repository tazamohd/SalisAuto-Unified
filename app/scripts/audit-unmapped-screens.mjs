// Read-only RBAC audit: routes that reach <RequireAccess> but have no SCREEN_MODULE entry
// (canScreen in src/data/rbac.ts fails open for any signed-in role on these).
// Universe: SCREENS not `ungated` in SCREEN_ENTRIES + SPEC_SCREENS with designScreen null + print routes.
import fs from 'node:fs'
import path from 'node:path'
const APP = process.argv[1]?.endsWith('.mjs') ? path.resolve(path.dirname(process.argv[1]), '..') : process.cwd()
const read = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8').replace(/\r\n/g, '\n')
const literal = (src) => { const i = src.indexOf('= [') >= 0 ? src.indexOf('= [') : src.indexOf('= {')
  const close = src[i + 2] === '[' ? src.lastIndexOf(']') : src.lastIndexOf('}'); return JSON.parse(src.slice(i + 2, close + 1)) }
const pickObject = (src, name) => { const b = src.indexOf('{', src.indexOf('=', src.indexOf(`export const ${name}`)))
  for (let i = b, d = 0; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) return JSON.parse(src.slice(b, i + 1)) }
  throw new Error(`could not read ${name}`) }
const pickArray = (src, name) => { const s = src.indexOf('[', src.indexOf('=', src.indexOf(`export const ${name}`))); return JSON.parse(src.slice(s, src.indexOf(']', s) + 1)) }
const SCREENS = literal(read('src/data/generated/screens.ts'))
const SPEC = literal(read('src/data/generated/spec-screens.ts'))
const rbacSrc = read('src/data/generated/rbac.ts')
const SCREEN_MODULE = pickObject(rbacSrc, 'SCREEN_MODULE')
const RBAC_UNGATED = pickArray(rbacSrc, 'RBAC_UNGATED')
const routes = read('src/routes/index.tsx')
// S3-2 decided allowlist — must match SIGNED_IN_ONLY in src/data/rbac.ts.
const SIGNED_IN_ONLY = new Set([
  'FlowSpec', 'Index', 'RBACSpec',
  'UI.ActivityFeed', 'UI.AdvancedFilters', 'UI.Attachments', 'UI.CalendarView',
  'UI.CardView', 'UI.Charts', 'UI.Comments', 'UI.EmptyStates', 'UI.ExportCenter',
  'UI.FormValidation', 'UI.ImportCenter', 'UI.KanbanView', 'UI.ListView',
  'UI.LoadingStates', 'UI.MapView', 'UI.MediaGallery', 'UI.Messages',
  'UI.Modals.Actions', 'UI.Modals.Capture', 'UI.Modals.CRUD', 'UI.Modals.Data',
  'UI.Modals.Lifecycle', 'UI.Modals.Status', 'UI.TableView', 'UI.TimelineView',
])
const ungated = new Set()
const ps = routes.indexOf('const PUBLIC_SCREENS'); if (ps < 0) throw new Error('PUBLIC_SCREENS not found')
for (const m of routes.slice(ps, routes.indexOf('\n}\n', ps)).matchAll(/^\s+([A-Za-z0-9]+)[:,]/gm)) ungated.add(m[1])
const barrel = /lazyBarrel\(\s*\(\)\s*=>\s*import\([^)]*\),\s*\[([\s\S]*?)\]\s*(?:,\s*\{([^}]*)\})?\s*\)/g
for (const m of routes.matchAll(barrel)) if (m[2] && /ungated:\s*true/.test(m[2])) for (const n of m[1].matchAll(/'([^']+)'/g)) ungated.add(n[1])
// The route table declares spec routes from the light `spec-routes.ts` slice;
// the full `spec-screens.ts` table it used to read is now imported only by the
// lazy FeatureScreenRoute chunk, to keep it out of the entry bundle. The filter
// is the same, so this audit's universe is unchanged — only the symbol moved.
if (!routes.includes('{SPEC_ROUTES.filter((spec) => !spec.designScreen)')) throw new Error('SPEC route filter changed; update audit')
const gated = []
for (const s of SCREENS) if (!ungated.has(s.name)) gated.push({ name: s.name, route: s.route, source: 'SCREENS' })
for (const s of SPEC) if (!s.designScreen) gated.push({ name: s.name, route: s.route, source: 'SPEC', id: s.id })
for (const m of routes.matchAll(/path="([^"]+)"\s*element=\{\s*<RequireAccess screen="([^"]+)"/g)) gated.push({ name: m[2], route: m[1], source: 'PRINT' })
let registry = []; try { registry = literal(read('src/data/generated/master-registry.ts')) } catch {}
const regBy = new Map(registry.map((e) => [e.name, e]))
const unmapped = gated.filter((g) => !SCREEN_MODULE[g.name]).map((g) => { const r = regBy.get(g.name)
  return { ...g, rbacUngated: RBAC_UNGATED.includes(g.name), allowlisted: SIGNED_IN_ONLY.has(g.name),
    registryCategory: r?.category ?? null, registryFlagged: !!r?.flags?.includes('NO_RBAC_MODULE') } }).sort((a, b) => a.name.localeCompare(b.name))
const count = (xs, k) => xs.reduce((a, x) => ((a[x[k]] = (a[x[k]] || 0) + 1), a), {})
const summary = { screensEntries: SCREENS.length, specRouted: SPEC.filter((s) => !s.designScreen).length,
  ungatedNames: ungated.size, gatedRoutes: gated.length, gatedBySource: count(gated, 'source'),
  screenModuleKeys: Object.keys(SCREEN_MODULE).length,
  screenModuleKeysWithoutGatedRoute: Object.keys(SCREEN_MODULE).filter((k) => !gated.some((g) => g.name === k)),
  unmapped: unmapped.length, unmappedBySource: count(unmapped, 'source'), unmappedByRegistryCategory: count(unmapped, 'registryCategory'),
  registryNoRbacModule: registry.filter((e) => e.flags?.includes('NO_RBAC_MODULE')).length,
  unmappedInRbacUngated: unmapped.filter((u) => u.rbacUngated).map((u) => u.name), notAllowlisted: unmapped.filter((u) => !u.allowlisted).length }
const arg = process.argv.slice(2)
if (arg.includes('--json')) console.log(JSON.stringify({ summary, unmapped }, null, 2))
else { console.log(JSON.stringify(summary, null, 2))
  if (!arg.includes('--summary')) for (const u of unmapped) console.log([u.name, u.source, u.route, u.registryCategory ?? '-', u.rbacUngated ? 'RBAC_UNGATED' : ''].join('\t')) }
if (arg.includes('--check') && summary.notAllowlisted > 0) process.exit(1)
