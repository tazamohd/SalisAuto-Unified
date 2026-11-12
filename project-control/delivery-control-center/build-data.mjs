import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

function parseCsv(input) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted && char === '"' && input[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(value);
      if (row.some((cell) => cell.length)) rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }
  if (value.length || row.length) {
    row.push(value);
    rows.push(row);
  }
  const [headers, ...records] = rows;
  return records.map((cells) => Object.fromEntries(headers.map((key, index) => [key, cells[index] ?? ''])));
}

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(root, relativePath), 'utf8'));
}

const csvPath = path.join(root, 'project-control/mvp/MVP_CAPABILITY_MATRIX.csv');
const csv = await readFile(csvPath, 'utf8');
const rbac = await readFile(path.join(root, 'packages/contract/src/rbac.ts'), 'utf8');
const permsStart = rbac.indexOf('export const PERMS');
const permsOpen = rbac.indexOf('= {', permsStart);
const permsClose = rbac.indexOf('\n}', permsOpen);
const rolesBlock = permsStart >= 0 && permsOpen >= 0 && permsClose > permsOpen ? rbac.slice(permsOpen + 3, permsClose) : '';
const permissions = {};
for (const line of rolesBlock.split('\n')) {
  const moduleMatch = line.match(/^\s*'([^']+)':\s*\{(.*)\},?\s*$/);
  if (!moduleMatch) continue;
  permissions[moduleMatch[1]] = Object.fromEntries(
    [...moduleMatch[2].matchAll(/'([^']+)':\s*'([^']*)'/g)].map(([, role, grants]) => [role, grants]),
  );
}

const [counts, releaseGates, blockers, mvpBlockers, mvpGaps] = await Promise.all([
  readJson('project-control/mvp/MVP_CAPABILITY_MATRIX_COUNTS.json'),
  readJson('project-control/RELEASE_GATES.json'),
  readJson('project-control/BLOCKERS.json'),
  readJson('project-control/mvp/MVP_BLOCKERS.json'),
  readJson('project-control/mvp/MVP_GAPS.json'),
]);

const matrix = parseCsv(csv);
const payload = {
  snapshot: {
    matrixGeneratedAt: counts.generatedAt,
    gatesGeneratedAt: releaseGates.generatedAt,
    extractedAt: new Date().toISOString().slice(0, 10),
    repositoryHeadAtCapture: 'UNKNOWN — capture was not matched to a clean source revision',
    total: counts.total,
    counts: counts.counts,
    scopeClasses: counts.scopeClasses,
  },
  matrix,
  roles: [...new Set(Object.values(permissions).flatMap((row) => Object.keys(row)))].sort(),
  permissions,
  releaseGates,
  blockers,
  mvpBlockers,
  mvpGaps,
};

await writeFile(path.join(here, 'baseline-data.js'), `window.SALIS_BASELINE = ${JSON.stringify(payload)};\n`);
const evidenceDir = path.join(here, 'evidence');
await mkdir(evidenceDir, { recursive: true });
const evidenceFiles = [
  ['project-control/RELEASE_GATES.json', 'RELEASE_GATES.json'],
  ['project-control/BLOCKERS.json', 'BLOCKERS.json'],
  ['project-control/DECISIONS.md', 'DECISIONS.md'],
  ['project-control/MASTER_REGISTRY.json', 'MASTER_REGISTRY.json'],
  ['project-control/mvp/BASELINE_EVIDENCE.md', 'BASELINE_EVIDENCE.md'],
  ['project-control/mvp/GOLDEN_PATH_EVIDENCE_AUDIT.md', 'GOLDEN_PATH_EVIDENCE_AUDIT.md'],
  ['project-control/mvp/MVP_BLOCKERS.json', 'MVP_BLOCKERS.json'],
  ['project-control/mvp/MVP_CAPABILITY_MATRIX.csv', 'MVP_CAPABILITY_MATRIX.csv'],
  ['project-control/mvp/MVP_CAPABILITY_MATRIX.md', 'MVP_CAPABILITY_MATRIX.md'],
  ['project-control/mvp/MVP_CAPABILITY_MATRIX_COUNTS.json', 'MVP_CAPABILITY_MATRIX_COUNTS.json'],
  ['project-control/mvp/MVP_FREEZE.md', 'MVP_FREEZE.md'],
  ['project-control/mvp/MVP_GAPS.json', 'MVP_GAPS.json'],
  ['project-control/mvp/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md', 'SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md'],
];
for (const [source, destination] of evidenceFiles) {
  await copyFile(path.join(root, source), path.join(evidenceDir, destination));
}
console.log(`Embedded ${matrix.length} capability rows, ${releaseGates.gates.length} release gates, ${permissions ? Object.keys(permissions).length : 0} permission modules.`);
