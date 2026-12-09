import { execFile } from 'node:child_process';
import fs from 'node:fs';

const REPO = process.argv[2];
const INV = process.argv[3];
const OUT = process.argv[4];
const CONC = Number(process.argv[5] || 6);
const BASE = process.argv[6] || 'origin/main';

function git(args, timeout = 240000) {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout }, (err, stdout) => {
      resolve({ code: err ? 1 : 0, stdout: stdout || '' });
    });
  });
}

const inv = JSON.parse(fs.readFileSync(INV, 'utf8'));
const LOG = fs.createWriteStream(OUT.replace(/\.json$/, '.log'), { flags: 'a' });
const log = (m) => LOG.write(`${new Date().toISOString()} ${m}\n`);

const RULES = [
  { id: 'hex-colour', re: /#[0-9a-fA-F]{3,8}\b/, hint: 'hex literal instead of a token' },
  { id: 'physical-css', re: /\b(?:margin|padding)-(?:left|right)\s*:|\b(?:left|right)\s*:\s*[^;]|\btext-align\s*:\s*(?:left|right)/, hint: 'physical CSS instead of logical' },
  { id: 'physical-utility', re: /\b(?:pl|pr|ml|mr|border-l|border-r|rounded-l|rounded-r|text-left|text-right)-[a-z0-9[]/, hint: 'physical Tailwind utility' },
  { id: 'todo-marker', re: /\b(?:TODO|FIXME|XXX|HACK)\b|lorem ipsum|coming soon/i, hint: 'banned placeholder marker' },
  { id: 'numeric-money', re: /\bnumeric\s*\(\s*\d+\s*,\s*2\s*\)|parseFloat\(|\.toFixed\(\s*2\s*\)/, hint: 'float/numeric money risk' },
  { id: 'currency-literal', re: /['"`]\s*SAR\s?\d/, hint: 'hardcoded currency amount' },
  { id: 'aria-literal', re: /aria-label\s*=\s*["'{][^"'}]?[A-Za-z]{3,}/, hint: 'aria-label may bypass t()' },
  { id: 'console-log', re: /\bconsole\.log\(/, hint: 'debug logging left in' },
];

const targets = inv.rows.filter((r) => !r.merged && r.files > 0);
log(`static scan start targets=${targets.length} base=${BASE}`);

const results = [];
let i = 0, done = 0;
async function worker() {
  while (true) {
    const k = i++;
    if (k >= targets.length) return;
    const b = targets[k];
    const tip = b.scannedTip || b.tip;
    const base = b.base || BASE;
    const names = await git(['diff-tree', '-r', '--name-only', '--no-renames', base, tip]);
    const files = names.stdout.split('\n').filter(Boolean);
    const relevant = files.filter((f) =>
      /^app\/src\/.*\.(tsx?|css)$/.test(f) ||
      /^server\/src\/.*\.ts$/.test(f) ||
      /^server\/drizzle\/.*\.sql$/.test(f) ||
      /^packages\/contract\/.*\.ts$/.test(f) ||
      /^app\/src\/.*\.json$/.test(f));
    const out = { name: b.name, tip, base, files: files.length, relevant: relevant.length, hits: {}, migrations: [] };
    for (const f of files) {
      if (/^server\/drizzle\/\d+.*\.sql$/.test(f)) out.migrations.push(f);
    }
    if (relevant.length) {
      // one patch for the whole set, added lines only
      const patch = await git(['diff-tree', '-p', '--no-renames', '--unified=0', base, tip, '--', ...relevant.slice(0, 400)], 300000);
      let cur = null;
      for (const line of patch.stdout.split('\n')) {
        if (line.startsWith('+++ b/')) { cur = line.slice(6); continue; }
        if (!line.startsWith('+') || line.startsWith('+++')) continue;
        const body = line.slice(1);
        for (const r of RULES) {
          if (r.re.test(body)) {
            out.hits[r.id] = out.hits[r.id] || [];
            if (out.hits[r.id].length < 6) out.hits[r.id].push(`${cur}: ${body.trim().slice(0, 120)}`);
          }
        }
      }
    }
    results.push(out);
    done++;
    if (done % 20 === 0) log(`progress ${done}/${targets.length}`);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
fs.writeFileSync(OUT, JSON.stringify({ base: BASE, count: results.length, results }, null, 1));
log(`done ${results.length}`);
console.log(`done ${results.length} -> ${OUT}`);
