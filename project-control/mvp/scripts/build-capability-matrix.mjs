import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MVP = path.join(ROOT, 'project-control', 'mvp');
const reg = JSON.parse(readFileSync(path.join(ROOT, 'project-control/MASTER_REGISTRY.json'), 'utf8'));
const entries = reg.entries;

// Speculative/future external capabilities — not MVP launch scope
const FUTURE_EXT = new Set([
  'F-213','F-211','F-212','F-210','F-208','F-209','F-207','F-206','F-205','F-204',
  'F-214','F-215','F-217','F-218','F-144','F-175','F-176','F-177',
  'D-Neural-Network-Prediction','D-Voice-Command-Interface','D-Voice-Commands',
  'F-036','F-050','F-220'
]);

function classify(e) {
  if (e.category === 'REFERENCE_ONLY') return { cls: 'POST-MVP', prio: 'P3', owner: 'design-system' };
  if (e.status === 'BLOCKED' || e.category === 'EXTERNAL_DEPENDENCY') {
    if (FUTURE_EXT.has(e.screenId)) return { cls: 'FUTURE', prio: 'P4', owner: 'none' };
    return { cls: 'EXTERNAL DEPENDENCY', prio: 'P1', owner: 'ops/integration' };
  }
  if (e.status === 'PRODUCTION_READY') return { cls: 'DONE', prio: 'P0', owner: 'product' };
  if (e.status === 'TESTED') return { cls: 'DONE', prio: 'P0', owner: 'product' };
  if (e.status === 'DATA_BACKED') return { cls: 'NEEDS OWNERSHIP FIX', prio: 'P1', owner: 'qa/domain' };
  if (e.status === 'IMPLEMENTED') {
    const contentOnly = (e.flags || []).includes('CONTENT_ONLY');
    if (contentOnly && (e.surface === 'auth' || e.module === 'ungated')) {
      return { cls: 'DONE', prio: 'P2', owner: 'product' };
    }
    return { cls: 'MVP GAP', prio: 'P1', owner: 'domain' };
  }
  return { cls: 'MVP GAP', prio: 'P2', owner: 'domain' };
}

const rows = entries.map((e) => {
  const c = classify(e);
  const evidence = [
    e.dataSource && e.dataSource.length ? 'dataSource:' + e.dataSource.slice(0, 3).join('|') : 'no-datasource',
    'status:' + e.status,
    'category:' + e.category,
    e.tests && e.tests.e2e ? 'e2e:true' : 'e2e:false',
    e.dataBacked ? 'dataBacked:true' : 'dataBacked:false'
  ].join('; ');
  return {
    screenId: e.screenId,
    capability: e.name || e.title || e.screenId,
    route: e.route || '',
    module: e.module || '',
    currentDomain: e.domain || '',
    repoStatus: e.status,
    dataBacked: e.dataBacked ? 'yes' : 'no',
    deliveryClassification: c.cls,
    mvpPriority: c.prio,
    ownershipTarget: c.owner,
    evidence,
    notes: (e.blockers || []).join('; ') || (e.flags || []).join('; ') || ''
  };
});

const counts = {};
for (const r of rows) counts[r.deliveryClassification] = (counts[r.deliveryClassification] || 0) + 1;

const header = 'screenId,capability,route,module,currentDomain,repoStatus,dataBacked,deliveryClassification,mvpPriority,ownershipTarget,evidence,notes';
const esc = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = [
  header,
  ...rows.map((r) =>
    [
      r.screenId, r.capability, r.route, r.module, r.currentDomain, r.repoStatus,
      r.dataBacked, r.deliveryClassification, r.mvpPriority, r.ownershipTarget,
      r.evidence, r.notes
    ].map(esc).join(',')
  )
].join('\n');

writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX.csv'), csv + '\n');
writeFileSync(
  path.join(MVP, 'MVP_CAPABILITY_MATRIX_COUNTS.json'),
  JSON.stringify(
    {
      total: rows.length,
      counts,
      generatedAt: '2026-10-05',
      source: 'project-control/MASTER_REGISTRY.json (app/scripts/build-registry.mjs)',
      classificationRule: {
        'PRODUCTION_READY/TESTED': 'DONE',
        'DATA_BACKED': 'NEEDS OWNERSHIP FIX (wired, not at TESTED rung)',
        'IMPLEMENTED+CONTENT_ONLY+auth/ungated': 'DONE (content by design)',
        'IMPLEMENTED+CONTENT_ONLY other': 'MVP GAP',
        'REFERENCE_ONLY': 'POST-MVP',
        'EXTERNAL_DEPENDENCY MVP-relevant': 'EXTERNAL DEPENDENCY',
        'EXTERNAL_DEPENDENCY speculative tech': 'FUTURE'
      }
    },
    null,
    2
  ) + '\n'
);

// Markdown summary
const md = [];
md.push('# MVP Capability Matrix');
md.push('');
md.push('Generated: 2026-10-05 from `project-control/MASTER_REGISTRY.json` (generator: `app/scripts/build-registry.mjs`).');
md.push('');
md.push('## Totals');
md.push('');
md.push('| Classification | Count | Share |');
md.push('|---|---:|---:|');
const order = ['DONE', 'NEEDS OWNERSHIP FIX', 'MVP GAP', 'EXTERNAL DEPENDENCY', 'POST-MVP', 'FUTURE'];
for (const k of order) {
  const n = counts[k] || 0;
  md.push(`| ${k} | ${n} | ${((n / rows.length) * 100).toFixed(1)}% |`);
}
md.push(`| **TOTAL** | **${rows.length}** | 100% |`);
md.push('');
md.push('Registry status rungs (source of truth, not reclassified silently):');
md.push('');
const byStatus = {};
for (const e of entries) byStatus[e.status] = (byStatus[e.status] || 0) + 1;
md.push('| Registry status | Count | MVP class mapping |');
md.push('|---|---:|---|');
md.push(`| PRODUCTION_READY | ${byStatus.PRODUCTION_READY || 0} | DONE |`);
md.push(`| TESTED | ${byStatus.TESTED || 0} | DONE |`);
md.push(`| DATA_BACKED | ${byStatus.DATA_BACKED || 0} | NEEDS OWNERSHIP FIX |`);
md.push(`| IMPLEMENTED | ${byStatus.IMPLEMENTED || 0} | DONE (auth content) or MVP GAP |`);
md.push(`| BLOCKED | ${byStatus.BLOCKED || 0} | EXTERNAL DEPENDENCY or FUTURE |`);
md.push(`| REFERENCE_ONLY | ${byStatus.REFERENCE_ONLY || 0} | POST-MVP |`);
md.push('');
md.push('Full per-row data: `MVP_CAPABILITY_MATRIX.csv`.');
md.push('');
writeFileSync(path.join(MVP, 'MVP_CAPABILITY_MATRIX.md'), md.join('\n') + '\n');

console.log(JSON.stringify({ total: rows.length, counts, byStatus }, null, 2));
