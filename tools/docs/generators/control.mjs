/** The document-control layer: index, registry, status, gap report,
 *  certification and the diagram index.
 *
 *  These are the documents that make the rest of the set trustworthy. The gap
 *  report in particular is the one that has to be honest: a documentation
 *  system that reports itself complete is indistinguishable from one that has
 *  not been checked, and the difference only shows up when somebody relies on
 *  it.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { P } from '../lib/paths.mjs'
import { toLf } from '../lib/eol.mjs'
import { statesGuard } from '../lib/extract-api.mjs'
import { DOCUMENTATION_FINDINGS } from '../lib/findings.mjs'
import { REQUIRED, SECTIONS } from '../lib/structure.mjs'
import { ACTIONS, classify, targetSection } from '../lib/migration.mjs'
import { banner, table, write, writeJson } from '../lib/write.mjs'

/** The canonical registers behind each section — the machine-readable form the
 *  section's documents are views over. A README that names them sends the
 *  reader to the number's source instead of to a copy of it. Paths are relative
 *  to the repository root; a register that does not exist is dropped rather
 *  than linked, so the README can never carry a dead link. */
const SECTION_REGISTERS = {
  '00_DOCUMENT_CONTROL': ['project-control/DOCUMENTATION_FINDINGS.json'],
  '03_PRINCE2_GOVERNANCE': ['project-control/RISK_REGISTER.json', 'project-control/BLOCKERS.json', 'project-control/RELEASE_GATES.json', 'project-control/SECRET_ROTATION_LOG.json', 'LEGAL_REVIEW_REQUIRED.md'],
  '04_PROJECT_MANAGEMENT': ['project-control/STATUS.json', 'project-control/BLOCKERS.json', 'project-control/RISK_REGISTER.json', 'project-control/OWNERSHIP.json', 'project-control/AGENTS_LIVE.json'],
  '05_PLANNING': ['project-control/DEPENDENCIES.json', 'project-control/BASELINE.json', 'project-control/tracker/plan-structure.json'],
  '06_AGILE_DELIVERY': ['project-control/MASTER_REGISTRY.json', 'project-control/GOLDEN_PATHS.json'],
  '07_BUSINESS_ANALYSIS': ['project-control/CAPABILITY_REGISTRY.json', 'project-control/BUSINESS_RULES.json'],
  '08_PRODUCT': ['project-control/CAPABILITY_REGISTRY.json', 'project-control/MASTER_REGISTRY.json'],
  '09_SYSTEM_ANALYSIS': ['project-control/CAPABILITY_REGISTRY.json', 'project-control/TEST_REGISTRY.json'],
  '10_SCENARIOS_USE_CASES': ['project-control/GOLDEN_PATHS.json'],
  '11_PROCESS_FLOW_MODELS': ['project-control/STATE_MACHINE_REGISTRY.json', 'project-control/GOLDEN_PATHS.json'],
  '12_UML_BPMN_MODELS': ['project-control/STATE_MACHINE_REGISTRY.json'],
  '13_DATA_MODELING': ['project-control/ENTITY_REGISTRY.json', 'project-control/RELATIONSHIP_REGISTRY.json'],
  '14_SOLUTION_ARCHITECTURE': ['project-control/CAPABILITY_REGISTRY.json', 'project-control/DEPENDENCIES.json'],
  '15_C4_ARCHITECTURE_DIAGRAMS': ['project-control/CAPABILITY_REGISTRY.json'],
  '16_SYSTEM_DESIGN': ['project-control/API_REGISTRY.json', 'project-control/SECURITY_REGISTRY.json'],
  '17_API_INTEGRATION': ['project-control/API_REGISTRY.json'],
  '18_DATABASE': ['project-control/ENTITY_REGISTRY.json', 'project-control/SECURITY_REGISTRY.json'],
  '19_SECURITY': ['project-control/PERMISSION_REGISTRY.json', 'project-control/SECURITY_REGISTRY.json', 'project-control/SECRET_ROTATION_LOG.json'],
  '20_UI_UX_EXPERIENCE': ['project-control/MASTER_REGISTRY.json', 'project-control/SUPERSEDED_SCREENS.md'],
  '21_DOMAIN_DOCUMENTATION': ['project-control/CAPABILITY_REGISTRY.json', 'project-control/ENTITY_REGISTRY.json'],
  '22_PORTALS_CHANNELS': ['project-control/MASTER_REGISTRY.json'],
  '26_LEGAL_COMPLIANCE': ['LEGAL_REVIEW_REQUIRED.md', 'project-control/SECURITY_REGISTRY.json'],
  '27_TESTING_VALIDATION': ['project-control/TEST_REGISTRY.json', 'project-control/TEST_STATUS.json', 'project-control/GOLDEN_PATHS.json'],
  '28_ITIL_SERVICE_MANAGEMENT': ['project-control/RELEASE_GATES.json', 'project-control/SEVERITY_MAPPING.json'],
  '29_OPERATIONS_DEVOPS': ['project-control/SECRET_ROTATION_LOG.json', 'project-control/RELEASE_GATES.json'],
  '30_RELEASE_CERTIFICATION': ['project-control/RELEASE_GATES.json', 'project-control/SEVERITY_MAPPING.json', 'project-control/BLOCKERS.json', 'project-control/FINDINGS.json'],
  '32_METRICS_KPI_REPORTING': ['project-control/STATUS.json', 'project-control/TEST_STATUS.json'],
}

/** A document's own title: its first level-one heading, else its file name.
 *  Titles are read, never invented, so a README row says what the document
 *  says it is. */
function titleOf(doc) {
  if (!doc.path.endsWith('.md')) return doc.path.split('/').pop()
  let content = ''
  try {
    content = readFileSync(doc.abs, 'utf8')
  } catch {
    return doc.path.split('/').pop()
  }
  const h1 = content.split('\n').find((l) => /^# \S/.test(l))
  return h1 ? h1.slice(2).replace(/`/g, '').trim() : doc.path.split('/').pop()
}

/** A path as a Markdown link target. Spaces and parentheses are
 *  percent-encoded: an unencoded `)` ends the link early, which is how
 *  `00_theme_overview (2).md` in the imported writing corpus broke the ledger. */
function linkPath(path) {
  return path.replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')
}

function walk(dir, out = []) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of entries) {
    // Dot-directories hold editor state (an Obsidian vault's .obsidian/), not documents.
    if (name.startsWith('.')) continue
    const abs = join(dir, name)
    if (statSync(abs).isDirectory()) walk(abs, out)
    else out.push(abs)
  }
  return out
}

/** Every document under `docs/`, classified. A document is GENERATED when it
 *  carries the generator banner; the banner is the only evidence used, so a
 *  file cannot claim to be generated without being generated. */
export function inventory() {
  return walk(P.docs)
    .filter((f) => /\.(md|json)$/.test(f))
    .map((abs) => {
      const path = relative(P.docs, abs).replace(/\\/g, '/')
      let content = ''
      try {
        /* Normalised to LF before anything is measured: a Windows checkout
         * hands this scan CRLF working copies while CI reads LF, and the
         * `bytes` landing in DOCUMENTATION_REGISTRY.json made every
         * cross-platform regeneration look stale to `check.mjs`
         * (generated-docs-stale flip-flop, CI run 37273644334). */
        content = toLf(readFileSync(abs, 'utf8'))
      } catch {
        /* unreadable files are reported as such below */
      }
      const generated = content.includes('GENERATED FILE — DO NOT EDIT BY HAND')
      const section = path.includes('/') ? path.split('/')[0] : '(root)'
      // Archived by place (99_ARCHIVE/) or by disposition: a document whose
      // migration rule is ARCHIVE is historical while it waits to be moved,
      // and must not count as current documentation in the meantime.
      const archived = section === '99_ARCHIVE' || classify(path)?.action === 'ARCHIVE'
      return {
        path,
        abs,
        section,
        bytes: content.length,
        lines: content.split('\n').length,
        type: generated ? 'GENERATED' : archived ? 'HISTORICAL' : 'NORMATIVE_OR_AUTHORED',
        archived,
        // A document with almost nothing in it is a placeholder, whatever its
        // title says. Counting those as "written" is how a set reports 300
        // documents and delivers 40.
        substantive: content.length > 1200,
      }
    })
    /* Deterministic order, byte-wise and locale-free: `readdirSync` hands
     * back NTFS-sorted names on Windows and ext4 hash order on CI's Linux
     * runners, so the registry's document array — and therefore the JSON —
     * differed per platform, and `check.mjs` called every cross-platform
     * regeneration stale (the second half of the flip-flop; the first was
     * CRLF byte counts, fixed above). */
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
}

export function generateControl(model, requirements, trace) {
  const dir = join(P.docs, '00_DOCUMENT_CONTROL')
  const docs = inventory()
  const structured = docs.filter((d) => /^\d\d_/.test(d.section))
  const legacy = docs.filter((d) => !/^\d\d_/.test(d.section))

  const required = REQUIRED.map((r) => {
    const found = docs.find((d) => d.path === r.path)
    return { ...r, present: !!found, substantive: found?.substantive ?? false, type: found?.type ?? null }
  })
  const missing = required.filter((r) => !r.present)

  // ── DOCS_INDEX ──────────────────────────────────────────────────────────
  write(
    join(dir, 'DOCS_INDEX.md'),
    [
      banner('control.mjs', ['the docs/ tree itself', 'tools/docs/lib/structure.mjs']),
      '# SALIS AUTO documentation index',
      '',
      `**Sources as of:** ${model.generatedAt} · ${docs.length} documents, ${structured.length} in the numbered architecture`,
      '',
      '## Start here',
      '',
      'An executive or an agent should be able to understand the state of this project from these nine documents before opening anything else.',
      '',
      table(
        ['Read this', 'To learn'],
        [
          ['[Executive summary](../01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md)', 'What SALIS AUTO is and why it exists'],
          ['[Documentation status](DOCUMENTATION_STATUS.md)', 'What is documented, what is generated, what is stale'],
          ['[Gap report](DOCUMENTATION_GAP_REPORT.md)', 'What is missing or unverified — read before trusting anything else'],
          ['[Business capability map](../07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md)', 'What the product does, by capability'],
          ['[Master architecture](../14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md)', 'How it is built, current versus target'],
          ['[Requirements traceability](../09_SYSTEM_ANALYSIS/REQUIREMENTS_TRACEABILITY_MATRIX.md)', 'Objective → capability → API → test, and where the chain breaks'],
          ['[API overview](../17_API_INTEGRATION/API_OVERVIEW.md)', `The ${model.api.length}-endpoint surface and its cross-cutting contract`],
          ['[RBAC matrix](../19_SECURITY/RBAC_MATRIX.md)', 'Who may do what, and the six-letter grant alphabet'],
          ['[Production readiness](../30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md)', 'What still blocks a release'],
        ],
      ),
      '',
      '## The architecture',
      '',
      table(
        ['Section', 'Purpose', 'Documents'],
        SECTIONS.map((s) => [`\`${s.dir}/\``, s.purpose, docs.filter((d) => d.section === s.dir).length]),
      ),
      '',
      '## Documents outside the numbered architecture',
      '',
      `${legacy.length} documents sit in the pre-existing \`docs/\` folders (\`system/\`, \`requirements/\`, \`project-management/\`, \`knowledge-base/\`, \`mermaid/\`, \`visualizations/\` and others). They were **not** deleted or bulk-moved: many are accurate, several are the only record of a decision, and a migration that moves 300 files in one commit destroys the ability to review any of them. \`DOCUMENTATION_MIGRATION_MANIFEST.md\` classifies each one and records where it is going.`,
      '',
      table(
        ['Folder', 'Documents'],
        Object.entries(
          legacy.reduce((acc, d) => {
            acc[d.section] = (acc[d.section] ?? 0) + 1
            return acc
          }, {}),
        )
          .sort((a, b) => b[1] - a[1])
          .map(([folder, count]) => [`\`docs/${folder}/\``, count]),
      ),
      '',
      '## Machine-readable registries',
      '',
      'The Markdown is a view. These are the canonical form, and what `docs:check` and SAHEL read.',
      '',
      table(
        ['Registry', 'Holds', 'Generated from'],
        [
          ['`project-control/ENTITY_REGISTRY.json`', `${model.entities.length} tables with every column`, '`server/src/db/schema/`'],
          ['`project-control/RELATIONSHIP_REGISTRY.json`', `${model.relationships.relationships.length} relationships, declared versus inferred`, '`server/src/db/schema/`'],
          ['`project-control/API_REGISTRY.json`', `${model.api.length} endpoints with guards and scopes`, 'the route files'],
          ['`project-control/PERMISSION_REGISTRY.json`', `${model.rbac.totals.cells} permission cells, scopes, ceilings, SOD`, '`packages/contract/src/rbac.ts`'],
          ['`project-control/BUSINESS_RULES.json`', `${model.rules.length} rules, each naming its function`, '`packages/contract/src/rules/*.ts`'],
          ['`project-control/STATE_MACHINE_REGISTRY.json`', `${model.stateMachines.length} lifecycles`, '`packages/contract/src/entities/*.ts`'],
          ['`project-control/TEST_REGISTRY.json`', `${model.tests.length} suites, ${model.tests.reduce((s, t) => s + t.caseCount, 0)} cases`, 'the spec files'],
          ['`project-control/CAPABILITY_REGISTRY.json`', `${model.capabilities.length} capabilities linked to everything below them`, 'modules + screen domains'],
          ['`project-control/SECURITY_REGISTRY.json`', 'RLS policies, triggers, unauthenticated surface', '`server/drizzle/*.sql`'],
          ['`project-control/MASTER_REGISTRY.json`', `${model.screens.length} screens — **owned by \`app/scripts/build-registry.mjs\`, not by this system**`, 'the screen sources'],
        ],
      ),
      '',
    ].join('\n'),
  )

  // ── Migration ledger ────────────────────────────────────────────────────
  //
  // Every document outside the numbered architecture, with the disposition the
  // manifest's rules give it. The manifest is the argued plan; this is the plan
  // applied, one row per file, so "has every document been classified?" is a
  // question with a checkable answer.
  const ledger = legacy
    .map((d) => ({ doc: d, rule: classify(d.path) }))
    .sort((x, y) => x.doc.path.localeCompare(y.doc.path))
  const byAction = Object.keys(ACTIONS).map((a) => [a, ledger.filter((l) => l.rule?.action === a).length])
  const unclassified = ledger.filter((l) => !l.rule)
  const folderOf = (p) => (p.includes('/') ? p.split('/').slice(0, p.split('/').length > 2 ? 2 : 1).join('/') + '/' : '(docs root)')
  const folders = [...new Set(ledger.map((l) => folderOf(l.doc.path)))]
  write(
    join(dir, 'MIGRATION_LEDGER.md'),
    [
      banner('control.mjs', ['the docs/ tree', 'tools/docs/lib/migration.mjs']),
      '# Migration ledger',
      '',
      `**Status:** GENERATED · **Sources as of:** ${model.generatedAt}`,
      '',
      `Every one of the ${ledger.length} documents outside the numbered architecture, with its disposition. The reasoning is in the [migration manifest](DOCUMENTATION_MIGRATION_MANIFEST.md); the rules that produce each row are \`tools/docs/lib/migration.mjs\`. A legacy document with no rule fails \`docs:check\`.`,
      '',
      '## Totals',
      '',
      table(['Action', 'Documents', 'Meaning'], [...byAction.map(([a, n]) => [`\`${a}\``, n, ACTIONS[a]]), ['_unclassified_', unclassified.length, 'Must be zero.']]),
      '',
      `Already executed and still in the tree as a pointer: ${ledger.filter((l) => l.rule?.done).length}. Already moved to \`99_ARCHIVE/\`: see [ARCHIVE_LOG.md](../99_ARCHIVE/ARCHIVE_LOG.md).`,
      '',
      '## By folder',
      '',
      ...folders.flatMap((f) => [
        `### \`${f === '(docs root)' ? 'docs/' : 'docs/' + f}\``,
        '',
        table(
          ['Document', 'Title', 'Action', 'Target', 'Why'],
          ledger
            .filter((l) => folderOf(l.doc.path) === f)
            .map((l) => [
              `[\`${l.doc.path}\`](../${linkPath(l.doc.path)})`,
              titleOf(l.doc),
              l.rule ? `\`${l.rule.action}\`${l.rule.done ? ' (done)' : ''}` : '**UNCLASSIFIED**',
              l.rule ? `\`${l.rule.target}\`` : '—',
              l.rule?.why ?? '—',
            ]),
        ),
        '',
      ]),
    ].join('\n'),
  )

  // ── Section READMEs ─────────────────────────────────────────────────────
  //
  // A numbered section with no README is an empty directory a reader opens and
  // closes again, and a README that only lists its own two files is not much
  // better. Each one is an index of everything a reader of that section needs:
  // the documents in it with their titles, the registers they are views over,
  // and every document in the pre-existing tree that the migration ledger
  // destines for the section — linked, so the material is one click away
  // while it waits to move.
  const sectionIndex = new Map(SECTIONS.map((s, i) => [s.dir, i]))
  for (const section of SECTIONS) {
    const contents = docs
      .filter((d) => d.section === section.dir && d.path !== `${section.dir}/README.md`)
      .sort((a, b) => a.path.localeCompare(b.path))
    const legacyFor = ledger.filter((l) => l.rule && targetSection(l.rule) === section.dir)
    const registers = (SECTION_REGISTERS[section.dir] ?? []).filter((r) => existsSync(join(P.root, r)))
    const i = sectionIndex.get(section.dir)
    const prev = SECTIONS[i - 1]
    const next = SECTIONS[i + 1]
    write(
      join(P.docs, section.dir, 'README.md'),
      [
        banner('control.mjs', ['the docs/ tree', 'tools/docs/lib/structure.mjs', 'tools/docs/lib/migration.mjs']),
        `# ${section.title}`,
        '',
        `**Status:** GENERATED · **Sources as of:** ${model.generatedAt}`,
        '',
        section.purpose,
        '',
        '## In this section',
        '',
        contents.length
          ? // No byte sizes here. A README that reports the size of its
            // neighbours changes whenever any of them changes by a single
            // character, which puts the generator into an oscillation it never
            // settles out of — and the size was never the useful part.
            table(
              ['Document', 'Title', 'Kind'],
              contents.map((d) => {
                const rel = d.path.slice(section.dir.length + 1)
                return [`[\`${rel}\`](${rel})`, titleOf(d), d.type === 'GENERATED' ? 'generated' : d.type === 'HISTORICAL' ? 'historical' : 'authored']
              }),
            )
          : '_No document has been written in this section yet. Until one is, the material listed below is the section\u2019s content._',
        '',
        registers.length ? '## Canonical registers' : null,
        registers.length ? '' : null,
        registers.length ? 'The documents here are views; these are the sources. When a number disagrees, the register wins.' : null,
        registers.length ? '' : null,
        registers.length ? registers.map((r) => `- [\`${r}\`](../../${r})`).join('\n') : null,
        registers.length ? '' : null,
        legacyFor.length ? '## Pre-existing material destined for this section' : null,
        legacyFor.length ? '' : null,
        legacyFor.length
          ? table(
              ['Document', 'Title', 'Disposition'],
              legacyFor.map((l) => [
                `[\`docs/${l.doc.path}\`](../${linkPath(l.doc.path)})`,
                titleOf(l.doc),
                `\`${l.rule.action}\`${l.rule.done ? ' (done)' : ''}${l.rule.target.includes('/') ? ` → [\`${l.rule.target.split('/').slice(1).join('/')}\`](${l.rule.target.split('/').slice(1).join('/')})` : ''}`,
              ]),
            ) +
            '\n\nDispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.'
          : null,
        legacyFor.length ? '' : null,
        '## Around this section',
        '',
        [
          prev ? `- Previous: [${prev.title}](../${prev.dir}/README.md)` : null,
          next ? `- Next: [${next.title}](../${next.dir}/README.md)` : null,
          '- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)',
        ]
          .filter(Boolean)
          .join('\n'),
        '',
      ]
        .filter((l) => l !== null)
        .join('\n'),
    )
  }

  // ── Registry ────────────────────────────────────────────────────────────
  writeJson(join(dir, 'DOCUMENTATION_REGISTRY.json'), {
    generatedAt: model.generatedAt,
    generator: 'tools/docs/generators/control.mjs',
    statusValues: ['MISSING', 'DRAFT', 'IMPLEMENTED_NOT_VERIFIED', 'VERIFIED', 'STALE', 'SUPERSEDED'],
    note: 'A document is GENERATED only if it carries the generator banner; nothing may claim the status without it. VERIFIED is never set by this generator — it requires a human or a test run as evidence, and self-certification is exactly what this registry exists to prevent.',
    totals: {
      documents: docs.length,
      inNumberedArchitecture: structured.length,
      legacy: legacy.length,
      generated: docs.filter((d) => d.type === 'GENERATED').length,
      authored: docs.filter((d) => d.type === 'NORMATIVE_OR_AUTHORED').length,
      archived: docs.filter((d) => d.archived).length,
      substantive: docs.filter((d) => d.substantive).length,
      thin: docs.filter((d) => !d.substantive).length,
      requiredTotal: required.length,
      requiredPresent: required.filter((r) => r.present).length,
      requiredMissing: missing.length,
    },
    required,
    documents: docs.map(({ abs, ...rest }) => ({
      ...rest,
      sourceOfTruth: rest.type === 'GENERATED' ? 'the source files named in its banner' : 'this document',
      status: rest.type === 'GENERATED' ? 'IMPLEMENTED_NOT_VERIFIED' : rest.substantive ? 'DRAFT' : 'DRAFT',
    })),
  })

  // ── Status ──────────────────────────────────────────────────────────────
  write(
    join(dir, 'DOCUMENTATION_STATUS.md'),
    [
      banner('control.mjs', ['the docs/ tree', 'project-control/*.json']),
      '# Documentation status',
      '',
      `**Sources as of:** ${model.generatedAt}`,
      '',
      '## Coverage',
      '',
      table(
        ['Measure', 'Value'],
        [
          ['Documents in `docs/`', docs.length],
          ['In the numbered architecture', structured.length],
          ['In the pre-existing folders (classified, not yet migrated)', legacy.length],
          ['Machine-generated from source', docs.filter((d) => d.type === 'GENERATED').length],
          ['Authored', docs.filter((d) => d.type === 'NORMATIVE_OR_AUTHORED').length],
          ['Substantive (> 1.2 kB)', docs.filter((d) => d.substantive).length],
          ['Thin — placeholder or stub', docs.filter((d) => !d.substantive).length],
          ['Required documents present', `${required.filter((r) => r.present).length} of ${required.length}`],
        ],
      ),
      '',
      '## What is generated, and therefore cannot go stale silently',
      '',
      table(
        ['Area', 'Derived from', 'Count'],
        [
          ['Entity catalogue, data dictionary, ERDs', '`server/src/db/schema/`', `${model.entities.length} tables`],
          ['Relationship catalogue', '`server/src/db/schema/`', `${model.relationships.relationships.length} relationships`],
          ['API reference', 'the route files', `${model.api.length} endpoints`],
          ['RBAC matrix, roles, SOD, field redaction', '`packages/contract/src/rbac.ts`', `${model.rbac.totals.cells} cells`],
          ['Business rules', '`packages/contract/src/rules/*.ts`', `${model.rules.length} rules`],
          ['State machines', '`packages/contract/src/entities/*.ts`', `${model.stateMachines.length} lifecycles`],
          ['Isolation and policies', '`server/drizzle/*.sql`', `${model.security.policies.length} policies`],
          ['Test catalogue', 'the spec files', `${model.tests.length} suites`],
          ['Screen registry view', '`project-control/MASTER_REGISTRY.json`', `${model.screens.length} screens`],
          ['Capability map, requirements, traceability', 'all of the above', `${requirements.functional.length + requirements.nonFunctional.length + requirements.data.length + requirements.security.length} requirements`],
        ],
      ),
      '',
      '`node tools/docs/check.mjs` regenerates all of it and fails if the checked-in copy differs. A generated document cannot drift from the code without breaking the build.',
      '',
      '## Required documents',
      '',
      table(
        ['Document', 'Kind', 'Present', 'Substantive'],
        required.map((r) => [`\`${r.path}\``, r.generated ? 'generated' : 'authored', r.present ? 'yes' : '**no**', r.present ? (r.substantive ? 'yes' : 'thin') : '—']),
      ),
      '',
    ].join('\n'),
  )

  // ── Gap report ──────────────────────────────────────────────────────────
  const thin = docs.filter((d) => !d.substantive && !d.archived)
  const untestedEndpoints = model.api.filter((e) => !(e.tests ?? []).length)
  // statesGuard recognises the named helper guards (requirePlatformOperator,
  // requireAnyPermission, requireCustomer, refuseNonStaff) as well as
  // requirePermission, so this list is endpoints with NO stated gate — not
  // endpoints guarded by a helper the parser used to be blind to.
  const noPermission = model.api.filter((e) => !e.authentication.startsWith('None') && !statesGuard(e))
  const stateSetOnly = model.stateMachines.filter((m) => !m.transitionsDeclared)
  const declaredMachines = model.stateMachines.filter((m) => m.transitionsDeclared)
  // Every screen-wiring number in this report reads `w`, one pass over the
  // MASTER_REGISTRY entries (see screenWiring in lib/model.mjs). Mixing the
  // STATUS.json rollup into prose is how this report once said "connect the
  // remaining 0 screens" under a table showing 194 of 435 wired.
  const w = model.wiring
  const wiringDrift =
    model.statusTotals.dataBacked !== undefined && model.statusTotals.dataBacked !== w.wired

  write(
    join(dir, 'DOCUMENTATION_GAP_REPORT.md'),
    [
      banner('control.mjs', ['every extractor', 'the docs/ tree']),
      '# Documentation gap report',
      '',
      `**Sources as of:** ${model.generatedAt}`,
      '',
      'This report exists to be read before anything else in the set is relied on. It is generated, so it cannot be quietly improved by editing it.',
      '',
      '## Headline',
      '',
      table(
        ['Measure', 'Value'],
        [
          ['Required documents', `${required.filter((r) => r.present).length} present of ${required.length}`],
          ['Documents generated from source', docs.filter((d) => d.type === 'GENERATED').length],
          ['Documents authored by hand', docs.filter((d) => d.type === 'NORMATIVE_OR_AUTHORED').length],
          ['Documents marked VERIFIED', '**0** — see "What is not verified" below'],
          ['Entities documented', `${model.entities.length} of ${model.entities.length}`],
          ['Relationships documented', `${model.relationships.relationships.length} (${model.relationships.declaredCount} FK-backed, ${model.relationships.inferredCount} convention only)`],
          ['Endpoints documented', `${model.api.length} of ${model.api.length}`],
          ['Endpoints with a linked test', `${model.api.length - untestedEndpoints.length} of ${model.api.length}`],
          ['Business rules documented', `${model.rules.length}, each naming its enforcing function`],
          ['Lifecycles with a declared transition table', `${declaredMachines.length} of ${model.stateMachines.length}`],
          ['Screens registered and mapped to a capability', `${model.screens.length} of ${model.screens.length}`],
          ['Screens wired to the live API', `${w.wired} of ${w.total}`],
          ['Product screens still to connect (no backend collection, or reading fixtures)', `${w.toConnect} of ${w.total}`],
          ['Test suites catalogued', `${model.tests.length} containing ${model.tests.reduce((s, t) => s + t.caseCount, 0)} cases`],
          ['Capabilities with no linked test suite', trace.untracedCapabilities],
          ['Canonical registers at least 3 days behind the newest', `${model.staleness.stale.length} of ${model.staleness.registers.length}`],
          ['Direct contradictions between registers', model.staleness.contradictions.length],
        ],
      ),
      '',
      // Reported, not thrown: the generators describe the registers they are
      // given. A mismatch means STATUS.json and MASTER_REGISTRY.json came from
      // different runs, and the reader needs to know which number to distrust.
      ...(wiringDrift
        ? [`**STATUS.json reports ${model.statusTotals.dataBacked} wired but MASTER_REGISTRY.json entries give ${w.wired}; the two registers were generated at different times. Re-run \`npm run registry\`.**`, '']
        : []),
      '## What is not verified',
      '',
      '**No document in this set is marked VERIFIED, and that is deliberate.**',
      '',
      'VERIFIED would mean a person or a test run confirmed the document against the implementation on a stated date. This generator can confirm that a document was *derived* from source — which is why the generated ones cannot drift — but derivation is not verification. A generated document faithfully reproduces a parse of the code; whether that parse captures what the code *means* is a human judgement.',
      '',
      'Marking documents VERIFIED because a generator wrote them is precisely the self-certification this system was built to avoid.',
      '',
      '## Gaps in the implementation that the documentation records',
      '',
      '### 1. Referential integrity is not in the database',
      '',
      `${model.relationships.inferredCount} of ${model.relationships.relationships.length} relationships have no foreign key. Orphaned references are possible and the database will not refuse them. This is an architectural position, not an oversight, but it is load-bearing and undocumented elsewhere.`,
      '',
      `### 2. ${declaredMachines.length} of ${model.stateMachines.length} lifecycles declare their legal transitions`,
      '',
      declaredMachines.length
        ? `${declaredMachines.map((m) => `\`${m.entity}.${m.name}\``).join(', ')} ${declaredMachines.length === 1 ? 'has a transition table' : 'have transition tables'} that a guard enforces. The other ${stateSetOnly.length} lifecycles declare a state enum only; their legal moves are whatever the route handlers check. Those are listed individually in \`docs/12_UML_BPMN_MODELS/STATE_MACHINES.md\`.`
        : `No lifecycle declares a transition table; all ${stateSetOnly.length} declare a state enum only; their legal moves are whatever the route handlers check. Those are listed individually in \`docs/12_UML_BPMN_MODELS/STATE_MACHINES.md\`.`,
      '',
      `### 3. Authenticated endpoints and their stated gates`,
      '',
      // Three buckets, all listed in full — classification is not concealment.
      // What is left in the first table after the parser learned the real
      // helpers (`requireStaticPermission`, `requirePersona`,
      // `requireImpersonationOperator`, the file-local guard wrappers, the
      // provider webhooks' HMAC signatures) is the part that genuinely needs
      // a human decision.
      (() => {
        /* Guard kinds that say who may call, recognised as deliberate
         * classifications rather than missing gates. Anything not here (and
         * not a module gate, which `statesGuard` already counted) lands in
         * the first table for a human. */
        const CLASSIFIED = new Set(['self-service', 'tenant-scoped', 'scope-refusal', 'impersonation-session', 'local-guard-helper'])
        const kindsOf = (e) => (e.guards ?? []).map((g) => g.kind)
        const noGuard = noPermission.filter((e) => !kindsOf(e).some((k) => CLASSIFIED.has(k)))
        const selfService = noPermission.filter((e) => kindsOf(e).includes('self-service'))
        const tenantScoped = noPermission.filter((e) =>
          kindsOf(e).some((k) => k === 'tenant-scoped' || k === 'scope-refusal' || k === 'impersonation-session' || k === 'local-guard-helper'),
        )
        const rows = (list) =>
          list.length
            ? table(['Method', 'Path', 'Declared in'], list.map((e) => [e.method, `\`${e.path}\``, `\`${e.source}\``]))
            : '_None._'
        return [
          `**${noGuard.length} state no gate this parser can find** — each needs a human to confirm whether it is deliberate.`,
          '',
          rows(noGuard),
          '',
          `**${selfService.length} are deliberate self-service**: non-public routes of the auth plane, which act on the caller's own session or account (profile, password, sessions, role switch) and are gated by holding that session rather than by a module grant.`,
          '',
          rows(selfService),
          '',
          `**${tenantScoped.length} are tenant- or session-scoped rather than grant-gated**: they open no module gate but run inside ` +
            '`withTenant`, so row-level security narrows every row to the caller\'s organization (the shell reads: ' +
            '`/organization`, the feature-flag read, the push-token devices); a scope refusal names its audience ' +
            '(`org-settings/effective`); the impersonation banner\'s end route is gated by the session token naming ' +
            'the impersonation it runs under; and one helper (`assertOwnBranch`, named per row in the parser output) ' +
            'carries a local gate whose module is not statically resolvable.',
          '',
          rows(tenantScoped),
          '',
          'The named helper guards (`requirePlatformOperator`, `requireAnyPermission`, `requireStaticPermission`, ' +
            '`requirePersona`, `requireImpersonationOperator`, the customer-app helpers, `refuseNonStaff`, the ' +
            'file-local guard wrappers with their resolvable grants, the provider webhooks\' HMAC signatures) are ' +
            'recognised and excluded from the first table, so each row there states no gate this parser can find in ' +
            'the handler. An endpoint may still guard through a mechanism the parser does not follow; each needs a ' +
            'human to confirm whether it is deliberate.',
        ].join('\n')
      })(),
      '',
      `### 4. ${untestedEndpoints.length} endpoints have no test matched to them`,
      '',
      'Matching is by normalised path — parameters and literal ids wildcarded — and by HTTP method where the spec states one. A test that reaches an endpoint through a golden path or a wrapper that hides the path still does not match, so the number over-reports and is still the right one to drive down.',
      '',
      `### 5. ${w.notWired} of ${w.total} screens are not wired to the live API`,
      '',
      [
        `Measured per screen in \`project-control/MASTER_REGISTRY.json\` (the same run writes the \`STATUS.json\` rollup), not asserted here.`,
        `Of those, ${w.noBackend} are product screens with no backend collection yet. They show an honest empty state naming the missing collection (NO_BACKEND, BLK-013).`,
        `${w.mockOnly} still render design fixtures (MOCK_ONLY, BLK-004).`,
        `The other ${w.byDesign} are unwired by design: ${w.contentOnly} content-only screens (auth, public, static RBAC matrix, identity and native-build pages with no collection to read), ${w.referenceOnly} reference-only, ${w.redirect} old addresses that redirect to another screen, and ${w.externalDependency} waiting on an external service.`,
        w.placeholder ? `${w.placeholder} are placeholders that do not render yet.` : null,
        w.unclassified ? `${w.unclassified} fit none of these buckets, which means the registry flags changed and this report needs a new bucket.` : null,
        `${model.statusTotals.contentAsserted ?? '?'} of ${w.total} have a content assertion.`,
      ]
        .filter(Boolean)
        .join(' '),
      '',
      '## Implementation findings surfaced by documenting the system',
      '',
      'Documenting a system end to end is an unusually good way to find things wrong with it, because it forces someone to follow every chain to its end rather than to the point where it stops being interesting. Each of these was verified against the source before it was written down, and each names the command that confirms it.',
      '',
      'They are recorded in `project-control/DOCUMENTATION_FINDINGS.json`, which this toolchain owns. They are deliberately **not** appended to `project-control/FINDINGS.json`: that register belongs to engineering, and a documentation generator writing into it would make its provenance unclear and its regeneration destructive.',
      '',
      table(
        ['ID', 'Severity', 'Area', 'Finding', 'Consequence'],
        DOCUMENTATION_FINDINGS.filter((f) => f.status !== 'RESOLVED').map((f) => [f.id, f.severity, f.area, f.title, f.consequence]),
      ),
      '',
      'The four findings that shared one shape — **a rule exists, is tested, and does not run** — are now closed. `checkInvoiceable` and `checkJournalBalanced` were both defined, both unit-tested, and called by no handler. A suite that exercises a rule function directly proves the function is correct and proves nothing about whether anything calls it; that is a gap no amount of coverage closes, and it is why the traceability matrix links endpoints to tests rather than rules to tests.',
      '',
      '### Resolved',
      '',
      table(
        ['ID', 'Finding', 'How it was closed'],
        DOCUMENTATION_FINDINGS.filter((f) => f.status === 'RESOLVED').map((f) => [
          f.id,
          f.title,
          f.resolution ?? f.consequence,
        ]),
      ),
      '',
      DOCUMENTATION_FINDINGS.some((f) => f.remaining)
        ? [
            'One of them is closed only in part, and says so rather than reading as finished:',
            '',
            table(
              ['ID', 'What remains'],
              DOCUMENTATION_FINDINGS.filter((f) => f.remaining).map((f) => [f.id, f.remaining]),
            ),
          ].join('\n')
        : null,
      '',
      '## The canonical registers disagree with each other',
      '',
      `The registries under \`project-control/\` are each generated at their own time by their own tooling, and nothing makes them agree. The newest is \`${model.staleness.newest?.register}\` at ${model.staleness.newest?.stamp}; ${model.staleness.stale.length} registers are at least ${model.staleness.staleThresholdDays} days behind it.`,
      '',
      table(
        ['Register', 'Generated', 'Days behind the newest'],
        model.staleness.stale.map((s2) => [`\`project-control/${s2.register}\``, s2.stamp, s2.daysBehind]),
      ),
      '',
      model.staleness.contradictions.length
        ? [
            'Staleness alone would be tolerable. These are direct contradictions — one register quoting another\'s numbers from an earlier state, and reading as authoritative while disagreeing with the register it cites:',
            '',
            table(['Claim', 'Current reality'], model.staleness.contradictions.map((c) => [c.claim, c.reality])),
            '',
            'A contradiction between two canonical registers is worse than a single stale document, because it carries the authority of two sources. It is reported rather than resolved here: picking a winner would hide the disagreement, which is the fact a reader most needs. Regenerating the stale registers is the fix, and it belongs to their owners rather than to the documentation toolchain.',
          ].join('\n')
        : '_No cross-register contradictions detected._',
      '',
      '## Gaps in the documentation itself',
      '',
      '### Requirements are as-built, not as-elicited',
      '',
      'The generated requirements catalogue is reverse-engineered from the implementation and says so on every row. The elicited baseline is imported separately as `project-control/REQUIREMENTS_BASELINE.json` — Approved PRD `SA-REQ-PRD-001` and SRS `SA-REQ-SRS-001` traced to capabilities, golden paths and tests with disposition marks — and PR-15 in the release generator decides from that artefact. What remains open: the eight functional FR narratives are still Draft, owner countersignature is PENDING, and the catalogue itself is still as-built.',
      '',
      '### Market and financial claims need evidence',
      '',
      'Market sizing, competitor positioning, pricing and financial projections are business inputs, not properties of the code. Anything in `02_MARKET_BUSINESS_RESEARCH/` and `24_COMMERCIAL_FINANCIAL/` that is not sourced is marked `RESEARCH_REQUIRED`, and nothing in this set fabricates a figure to fill the space.',
      '',
      '### Legal conclusions need a lawyer',
      '',
      'ZATCA, VAT and privacy material states *system requirements* — what the software does and must do. Where the question is whether that satisfies a legal obligation, it is marked `LEGAL_REVIEW_REQUIRED` rather than answered.',
      '',
      `### ${thin.length} documents are thin`,
      '',
      'Under 1.2 kB: a heading and a sentence or two. Some are legitimately short (an index, an ADR with a one-line decision); others are placeholders. They are listed so the difference can be judged rather than assumed.',
      '',
      table(['Document', 'Bytes'], thin.slice(0, 50).map((d) => [`\`docs/${d.path}\``, d.bytes])),
      thin.length > 50 ? `\n_…and ${thin.length - 50} more, in \`DOCUMENTATION_REGISTRY.json\` where \`substantive\` is false._` : '',
      '',
      '## Missing required documents',
      '',
      missing.length ? table(['Document', 'Kind'], missing.map((r) => [`\`${r.path}\``, r.generated ? 'generated' : 'authored'])) : '_None — every required document is present._',
      '',
      '## Recommended next actions, in order',
      '',
      [
        '1. **Establish a requirements baseline.** Everything else in this set traces to the implementation; nothing traces to a stated business need. This is the largest structural gap.',
        `2. **Declare transition tables for the remaining ${stateSetOnly.length} lifecycles**, or document in each domain document where the transition is guarded. An invoice or a purchase order moving between states unguarded is a financial-control gap, not a documentation one.`,
        `3. **Confirm the ${noPermission.length} endpoints with no stated guard.** Each is either guarded through a helper (fix the documentation) or genuinely open (fix the code).`,
        `4. **Drive the ${untestedEndpoints.length} test-unmatched endpoints down**, starting with the write endpoints that move money or stock.`,
        '5. **Decide the foreign-key position explicitly.** Either add constraints or record an ADR saying integrity is the application\'s job and why.',
        w.toConnect > 0
          ? `6. **Connect the remaining ${w.toConnect} product screens to the API** (${w.noBackend} with no backend collection, ${w.mockOnly} still on design fixtures). This is the bulk of the product work still outstanding. The other ${w.byDesign} unwired screens read no collection by design.`
          : `6. **Every product screen that reads data is wired to the API.** The ${w.byDesign} unwired screens read no collection by design.`,
        '7. **Complete the documentation migration** in `DOCUMENTATION_MIGRATION_MANIFEST.md`, one section per change so each move is reviewable.',
      ].join('\n'),
      '',
    ].join('\n'),
  )

  return { docs: docs.length, required: required.length, missing: missing.length, thin: thin.length, unclassified: legacy.filter((d) => !classify(d.path)).map((d) => d.path) }
}
