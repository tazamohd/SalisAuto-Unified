import fs from 'node:fs';

const A = JSON.parse(fs.readFileSync('_review-scratch/branch-review/analysis.json', 'utf8'));
const rows = A.rows;

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');
const head = '| # | branch | refs | tip date | age (d) | ahead | behind | files | conf | commits | family | purpose (from name/subjects) | tip subject |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|';
const lines = [head];
rows.forEach((r, i) => {
  lines.push(`| ${i + 1} | ${esc(r.name)} | ${r.refs} | ${r.tipDate || ''} | ${r.ageDays ?? ''} | ${r.ahead ?? ''} | ${r.behind ?? ''} | ${r.files ?? ''} | ${r.conflicts ?? 0} | ${r.commits ?? ''} | ${esc(r.family)} | ${esc((r.purpose || []).join(', '))} | ${esc(r.tipSubject)} |`);
});
fs.writeFileSync('_review-scratch/branch-review/branch-table.md', lines.join('\n') + '\n');

// duplicate groups
const dup = A.dupGroups.map(([tip, names]) => `- \`${tip}\` → ${names.map((n) => '`' + n + '`').join(', ')}`).join('\n');
fs.writeFileSync('_review-scratch/branch-review/duplicate-tips.md', `# Duplicate branch tips (union of local+remote)\n\n${dup}\n`);
console.log('rows:', rows.length, 'dupGroups:', A.dupGroups.length);
