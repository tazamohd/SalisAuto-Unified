import fs from 'node:fs';

const INV = process.argv[2];
const OUT = process.argv[3];
const inv = JSON.parse(fs.readFileSync(INV, 'utf8'));
const rows = inv.rows;
const NOW = Date.now() / 1000;
const day = (t) => t ? Math.round((NOW - t) / 86400) : null;

const FAMILY_RES = [
  [/^worktree-agent-/, 'worktree-agent (auto)'],
  [/^claude\//, 'claude/* (auto-named)'],
  [/^codex\//, 'codex/*'],
  [/^archive\//, 'archive/*'],
  [/^backup\//, 'backup/*'],
  [/^session\//, 'session/*'],
  [/^task\//, 'task/*'],
  [/^phase-2\//, 'phase-2/*'],
  [/^(feat|feature)\//, 'feat|feature/*'],
  [/^fix\//, 'fix/*'],
  [/^docs\//, 'docs/*'],
  [/^chore\//, 'chore/*'],
  [/^test\//, 'test/*'],
  [/^ci\//, 'ci/*'],
  [/^mvp\//, 'mvp/*'],
  [/^(main|main-post|main-6GB)/, 'main-like'],
  [/^(r\d+|mm\d+)/, 'release/mm (r###)'],
  [/^(otpcode|otp)/, 'otp'],
  [/^deploy/, 'deploy'],
];

function family(name) {
  for (const [re, f] of FAMILY_RES) if (re.test(name)) return f;
  return 'other';
}

// purpose keywords from name + subjects
const PURPOSE_RES = [
  [/otp|passkey|signing/i, 'OTP/auth'],
  [/vin|decoder/i, 'VIN decode'],
  [/messaging|sms|deliver/i, 'messaging/sms'],
  [/rls|tenant|isolation/i, 'RLS/tenancy'],
  [/vat|zatca|invoice|journal|ledger|accounting|billing|payment|payroll|procure|purchase/i, 'finance/accounting'],
  [/mobile|capacitor|android|ios|technician|customer-portal/i, 'mobile'],
  [/workshop|checkin|intake|appointment|job/i, 'workshop ops'],
  [/customer|approval|vehicle|label|membership|invite|org/i, 'customers/vehicles'],
  [/ci|runner|self-hosted|tests|app-tests|vitest|component-test|test-registry|registry/i, 'CI/tests'],
  [/docs|launch-evidence|recon|runbook|readme|guide/i, 'docs/evidence'],
  [/gates|tokens|brand|design|ui|screen/i, 'UI/brand'],
  [/merge|reconcile|main|backup|restore|repo-cleanup|seed|snapshot/i, 'repo maintenance'],
  [/mission-control|port|boards|eight-lane/i, 'port/mission-control'],
];

function purpose(b) {
  const text = b.name + ' ' + (b.tipSubject || '') + ' ' + (b.subjects || []).slice(0, 12).join(' ');
  const hits = [];
  for (const [re, p] of PURPOSE_RES) if (re.test(text)) hits.push(p);
  return hits.length ? [...new Set(hits)].slice(0, 3) : ['unclear'];
}

// duplicate tips across the union
const byTip = new Map();
for (const r of rows) byTip.set(r.tip, [...(byTip.get(r.tip) || []), r.name]);
const dupGroups = [...byTip.entries()].filter(([, v]) => v.length > 1);

const out = rows.map((b) => ({
  name: b.name,
  refs: b.refs.join('+'),
  tip: b.tip,
  scannedTip: b.scannedTip,
  tipDate: b.tipDate ? new Date(b.tipDate * 1000).toISOString().slice(0, 10) : null,
  ageDays: day(b.tipDate),
  tipSubject: (b.tipSubject || '').slice(0, 110),
  tipAuthor: b.tipAuthor,
  ahead: b.ahead,
  behind: b.behind,
  merged: b.ahead === 0,
  base: b.base,
  baseAgeDays: day(b.baseDate),
  commits: b.commits,
  files: b.files,
  add: b.add, del: b.del,
  conflicts: (b.conflicts || []).length,
  overlapCount: b.overlapCount,
  localRemoteDiffer: b.localRemoteDiffer,
  family: family(b.name),
  purpose: purpose(b),
}));

const famCount = {};
for (const r of out) famCount[r.family] = (famCount[r.family] || 0) + 1;

const summary = {
  total: out.length,
  localOnly: out.filter((r) => r.refs === 'local').length,
  remoteOnly: out.filter((r) => r.refs === 'remote').length,
  both: out.filter((r) => r.refs.includes('+')).length,
  localRemoteDiffer: out.filter((r) => r.localRemoteDiffer).length,
  mergedIntoOriginMain: out.filter((r) => r.merged).length,
  diverged: out.filter((r) => !r.merged && (r.behind || 0) > 0).length,
  conflictBranches: out.filter((r) => r.conflicts > 0).length,
  duplicateTipGroups: dupGroups.length,
  unclearPurpose: out.filter((r) => r.purpose.includes('unclear')).map((r) => r.name),
  staleTips90d: out.filter((r) => (r.ageDays || 0) > 90).length,
  staleBase90d: out.filter((r) => !r.merged && (r.baseAgeDays || 0) > 90).length,
  families: Object.fromEntries(Object.entries(famCount).sort((a, b2) => b2[1] - a[1])),
};

fs.writeFileSync(OUT, JSON.stringify({ summary, dupGroups, rows: out }, null, 1));
console.log(JSON.stringify(summary, null, 1).slice(0, 2500));
