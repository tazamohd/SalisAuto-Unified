// Lane 04: heuristic scan of useEffect bodies in app/src. Flags effects that start async work
// (.then / await / fetch / setTimeout / addEventListener) with no cleanup `return`. Read-only.
import fs from 'node:fs';
import path from 'node:path';
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) files.push(p);
  }
})('app/src');
const flagged = [];
let total = 0;
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const re = /useEffect\(\s*\(\)\s*=>\s*\{/g;
  let m;
  while ((m = re.exec(src))) {
    total++;
    // find matching brace
    let depth = 0, i = m.index + m[0].length - 1, end = -1;
    for (; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
    }
    const body = src.slice(m.index, end);
    const asyncWork = /\.then\(|await |fetch\(|setTimeout\(|addEventListener\(|setInterval\(/.test(body);
    const cleanup = /\n\s*return\s*(\(\)\s*=>|function|\w+\s*$|\(\)|cleanup|unsubscribe|off)/m.test(body) || /return \(\) =>/.test(body);
    const guard = /cancelled|canceled|alive|mounted|abort|ignore|stale|active\b/i.test(body);
    if (asyncWork && !cleanup && !guard) {
      const line = src.slice(0, m.index).split('\n').length;
      flagged.push(`${f.replace(/\\/g, '/')}:${line}`);
    }
  }
}
console.log(`effects=${total} flagged=${flagged.length}`);
console.log(flagged.join('\n'));
