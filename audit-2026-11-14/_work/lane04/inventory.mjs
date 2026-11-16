// Lane 04 inventory: read-only scan of app/src on disk.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'app/src');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else files.push(p);
  }
})(root);

const rel = (p) => path.relative(root, p).split(path.sep).join('/');
const isTest = (r) => /\.(test|spec)\.[tj]sx?$/.test(r);
const lines = (p) => fs.readFileSync(p, 'utf8').split('\n').length;

const out = { total: files.length, byExt: {}, byTop: {}, screensByFolder: {}, loc: 0, locNonTest: 0, over500: [], over800: [], tests: 0 };
for (const f of files) {
  const r = rel(f);
  const ext = path.extname(r);
  out.byExt[ext] = (out.byExt[ext] ?? 0) + 1;
  const top = r.includes('/') ? r.split('/')[0] : '(root)';
  out.byTop[top] = (out.byTop[top] ?? 0) + 1;
  if (!/\.(tsx?|jsx?|css)$/.test(r)) continue;
  const n = lines(f);
  out.loc += n;
  if (isTest(r)) out.tests++; else out.locNonTest += n;
  if (n > 500) out.over500.push([r, n]);
  if (n > 800) out.over800.push([r, n]);
  if (top === 'screens' && /\.tsx$/.test(r) && !isTest(r)) {
    const parts = r.split('/');
    const folder = parts.length > 2 ? parts[1] : '(screens root)';
    out.screensByFolder[folder] = (out.screensByFolder[folder] ?? 0) + 1;
  }
}
out.over500.sort((a, b) => b[1] - a[1]);
out.over800.sort((a, b) => b[1] - a[1]);
const count = (dir, re = /\.(tsx?)$/) => files.map(rel).filter((r) => r.startsWith(dir) && re.test(r) && !isTest(r)).length;
out.components = count('components/', /\.tsx$/);
out.componentsAll = count('components/');
out.hooks = files.map(rel).filter((r) => /(^|\/)use[A-Z][A-Za-z]*\.tsx?$/.test(r) && !isTest(r));
out.providers = files.map(rel).filter((r) => r.startsWith('providers/'));
out.data = files.map(rel).filter((r) => r.startsWith('data/') && !isTest(r)).length;
out.generated = files.map(rel).filter((r) => r.includes('generated/')).map((r) => [r, lines(path.join(root, r))]);
out.routes = files.map(rel).filter((r) => r.startsWith('routes/')).map((r) => [r, lines(path.join(root, r))]);
out.screensTsx = Object.values(out.screensByFolder).reduce((a, b) => a + b, 0);
console.log(JSON.stringify(out, null, 1));
