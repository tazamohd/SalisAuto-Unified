// Lane 04: list array literals of object records in app/src/screens + components that carry
// record-like fields (person, plate, amount, date) — candidates for hardcoded data. Read-only.
import fs from 'node:fs';
import path from 'node:path';
const roots = ['app/src/screens', 'app/src/components'];
const files = [];
for (const r of roots) (function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (/\.tsx?$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) files.push(p);
  }
})(r);
const RECORD = /\b(name|customer|driver|user|plate|vin|amount|total|phone|email|uploadedBy|technician|assignee|supplier|date|lastSeen|lastLogin)\s*:\s*['"`0-9]/;
const out = [];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    // an object row on one line, inside an array
    if (/^\s*\{\s*[a-zA-Z_]+\s*:/.test(lines[i]) && RECORD.test(lines[i]) && /,\s*$|\},?\s*$/.test(lines[i])) {
      // count consecutive such lines
      let j = i;
      while (j < lines.length && /^\s*\{\s*[a-zA-Z_]+\s*:/.test(lines[j])) j++;
      if (j - i >= 3) out.push(`${f.replace(/\\/g, '/')}:${i + 1} rows=${j - i} ${lines[i].trim().slice(0, 110)}`);
      i = j;
    }
  }
}
console.log(out.length + ' blocks');
console.log(out.join('\n'));
