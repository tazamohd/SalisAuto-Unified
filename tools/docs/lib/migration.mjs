/** The migration classification of every document outside the numbered
 *  architecture.
 *
 *  `DOCUMENTATION_MIGRATION_MANIFEST.md` states the plan in prose, folder by
 *  folder. This file is the same plan in a form a generator can apply to every
 *  single document, so the plan and the per-document ledger cannot disagree and
 *  a new document dropped into the legacy tree without a disposition is caught
 *  by `docs:check` (`legacy-doc-unclassified`) rather than silently joining the
 *  pile the migration was meant to empty.
 *
 *  Rules are matched in order and the first match wins, so a specific file is
 *  listed above the folder that contains it. `target` is a numbered section
 *  directory, optionally followed by the surviving document; the section READMEs
 *  use the section part to list, under each section, the legacy material that
 *  is destined for it. `done` marks a disposition already executed — the
 *  document is still in the legacy tree only because it was reduced to a
 *  pointer rather than moved.
 */

export const ACTIONS = {
  KEEP: 'Accurate and correctly placed. Stays; indexed from its numbered section.',
  MOVE: 'Accurate, wrong place. Relocate into the target section unchanged.',
  MERGE: 'Overlaps a surviving document. Fold the accurate content in; archive the rest.',
  SPLIT: 'Covers several sections. Divide along the section boundaries.',
  REGENERATE: 'States facts a generator now derives. Superseded by the generated document.',
  UPDATE: 'Right destination, stale content. Rewrite against the implementation, then move.',
  ARCHIVE: 'Historical value only. Move to 99_ARCHIVE/; never cite as current.',
  DELETE_DUPLICATE: 'Byte-equal or near-equal copy of a surviving document.',
}

export const RULES = [
  // ── Root of docs/ — the MASTER_* set and the cross-cutting engineering notes
  { match: 'MASTER_RBAC_MATRIX.md', action: 'REGENERATE', target: '19_SECURITY/RBAC_MATRIX.md', why: 'Hand-copied grant table; the generated matrix is diffed against rbac.ts.' },
  { match: 'MASTER_BUSINESS_RULES.md', action: 'SPLIT', target: '07_BUSINESS_ANALYSIS', why: 'Rule statements regenerate from BUSINESS_RULES.json; the rationale prose is normative and moves.' },
  { match: 'MASTER_SRS.md', action: 'UPDATE', target: '09_SYSTEM_ANALYSIS', why: 'Largest inherited document; check against the generated requirements catalogue before treating as current. Reviewed last.' },
  { match: 'MASTER_ARCHITECTURE.md', action: 'MERGE', target: '14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md', why: 'Second architecture document with overlapping scope.' },
  { match: 'MASTER_GAP_REPORT.md', action: 'UPDATE', target: '00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md', why: 'Superseded by the generated gap report, but may name gaps the generator cannot see. Review, then archive.' },
  { match: 'MASTER_TEST_STRATEGY.md', action: 'MOVE', target: '27_TESTING_VALIDATION', why: 'Test strategy.' },
  { match: 'MASTER_RELEASE_PLAN.md', action: 'MOVE', target: '30_RELEASE_CERTIFICATION', why: 'Release plan.' },
  { match: 'MASTER_DEFINITION_OF_DONE.md', action: 'MOVE', target: '06_AGILE_DELIVERY', why: 'Definition of done.' },
  { match: 'MASTER_DEPENDENCY_GRAPH.md', action: 'MOVE', target: '05_PLANNING', why: 'Work-package dependency graph.' },
  { match: 'MASTER_SCOPE_REGISTRY.md', action: 'MOVE', target: '04_PROJECT_MANAGEMENT', why: 'Scope registry.' },
  { match: 'MASTER_AGENT_OWNERSHIP.md', action: 'MOVE', target: '04_PROJECT_MANAGEMENT', why: 'Agent ownership; the canonical form is project-control/OWNERSHIP.json.' },
  { match: 'SALIS_AUTO_EXECUTION_PLAN.md', action: 'MOVE', target: '05_PLANNING', why: 'Execution plan.' },
  { match: 'SALIS_AUTO_MASTER_MATRIX.md', action: 'UPDATE', target: '07_BUSINESS_ANALYSIS/BUSINESS_CAPABILITY_MAP.md', why: 'Hand-kept capability matrix overlapping the generated capability map; keep only what the generator cannot derive.' },
  { match: 'STATE_MACHINES.md', action: 'REGENERATE', target: '12_UML_BPMN_MODELS/STATE_MACHINES.md', why: 'Lifecycles are generated from the contract entities.' },
  { match: 'DATA_MODEL.md', action: 'MERGE', target: '13_DATA_MODELING/ENTITY_CATALOG.md', why: 'Keep the modelling rationale; the table facts are generated.' },
  { match: 'DATABASE.md', action: 'MERGE', target: '18_DATABASE/DATABASE_DESIGN.md', why: 'Keep the design rationale; drop the transcribed schema.' },
  { match: 'BACKUP_RESTORE.md', action: 'MOVE', target: '29_OPERATIONS_DEVOPS', why: 'Backup and restore procedure.' },
  { match: 'DISASTER_RECOVERY.md', action: 'MOVE', target: '29_OPERATIONS_DEVOPS', why: 'Disaster recovery.' },
  { match: 'DEPLOYMENT.md', action: 'MERGE', target: '29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md', why: 'Overlaps the numbered environments and deployment document.' },
  { match: 'OPERATIONS.md', action: 'MOVE', target: '29_OPERATIONS_DEVOPS', why: 'Operations guide.' },
  { match: 'OBSERVABILITY.md', action: 'MERGE', target: '29_OPERATIONS_DEVOPS/OBSERVABILITY.md', why: 'Same title and subject as the numbered document.' },
  { match: 'ERROR_HANDLING.md', action: 'MOVE', target: '16_SYSTEM_DESIGN', why: 'Cross-cutting mechanism.' },
  { match: 'FILES_STORAGE.md', action: 'MOVE', target: '16_SYSTEM_DESIGN', why: 'Cross-cutting mechanism.' },
  { match: 'NOTIFICATIONS.md', action: 'MOVE', target: '16_SYSTEM_DESIGN', why: 'Cross-cutting mechanism.' },
  { match: 'I18N_RTL.md', action: 'MOVE', target: '20_UI_UX_EXPERIENCE', why: 'Arabic and RTL.' },
  { match: 'MOBILE_RESPONSIVE.md', action: 'MOVE', target: '20_UI_UX_EXPERIENCE', why: 'Responsive layout.' },
  { match: 'components.md', action: 'UPDATE', target: '20_UI_UX_EXPERIENCE/SCREEN_REGISTRY.md', why: 'Overlaps the generated screen registry; keep the rationale worth keeping.' },
  { match: 'domains.md', action: 'UPDATE', target: '21_DOMAIN_DOCUMENTATION', why: 'Overlaps the generated domain documents; keep the rationale worth keeping.' },
  { match: 'AI_GOVERNANCE.md', action: 'MOVE', target: '26_LEGAL_COMPLIANCE', why: 'Governance of AI features — a compliance concern.' },
  { match: 'DOCS_INDEX.md', action: 'MERGE', target: '00_DOCUMENT_CONTROL/DOCS_INDEX.md', why: 'Older engineering index; fold any link the generated index lacks, then archive.' },
  { match: 'AI_PROJECT_HANDOFF.md', action: 'KEEP', target: '00_DOCUMENT_CONTROL', why: 'AI-facing operating map over the generated registries. Orientation prose, not derived fact — when it and a registry disagree, the registry wins.' },
  { match: 'development.md', action: 'MERGE', target: '16_SYSTEM_DESIGN', why: 'Overlaps developer/local-development.md; the survivor stays in developer/.' },
  { match: 'brand-guidelines.md', action: 'KEEP', target: '20_UI_UX_EXPERIENCE', why: 'Brand rules, paired with brand-kit/ and the HTML brand boards.' },
  { match: 'server-request-lifecycle.sequence.json', action: 'MOVE', target: '33_MASTER_DIAGRAM_LIBRARY', why: 'Diagram source for server-request-lifecycle.html.' },

  // ── gov-access/ — the government and regulated-authority boundary register
  { match: 'gov-access/', action: 'KEEP', target: '17_API_INTEGRATION', why: 'The live register of every government dependency and the per-authority open questions, written at the boundary where our code stops (AGENTS.md requires an agent to update it). Living operational record, correctly placed; indexed from the integration section.' },

  // ── finance/ — the Odoo-style finance build's backlog, decisions and package plans
  { match: 'finance/', action: 'KEEP', target: '24_COMMERCIAL_FINANCIAL', why: 'Living build record for the finance and accounting programme (backlog, decisions D1-D12, one plan and verification log per package). Written as the work lands and read by the orchestrator and implementer sessions; indexed from the commercial and financial section.' },

  // ── messaging/ — the unified inbox's provider boundary and open questions
  { match: 'messaging/', action: 'KEEP', target: '22_PORTALS_CHANNELS', why: 'Open questions for the call-center inbox (WhatsApp, SMS and e-mail providers, retention, consent) written where the Workshop Flow inbox stops short of a live channel; AGENTS.md keeps such questions in docs rather than code comments. Indexed from the portals and channels section.' },

  // ── system/
  { match: 'system/adr/', action: 'KEEP', target: '31_ARCHITECTURE_DECISIONS', why: 'ADRs are immutable by convention; indexed, never rewritten.' },
  { match: 'system/runbooks/', action: 'KEEP', target: '29_OPERATIONS_DEVOPS', why: 'Accurate procedures; indexed from RUNBOOK_INDEX.md.' },
  { match: 'system/operations/', action: 'KEEP', target: '29_OPERATIONS_DEVOPS', why: 'Environment, monitoring, backup and recovery; indexed.' },
  { match: 'system/architecture/database-design.md', action: 'MERGE', target: '18_DATABASE/DATABASE_DESIGN.md', why: 'Keep the design rationale; drop the transcribed schema.' },
  { match: 'system/architecture/', action: 'MOVE', target: '16_SYSTEM_DESIGN', why: 'Per-mechanism design.' },
  { match: 'system/security/', action: 'MOVE', target: '19_SECURITY', why: 'Security guides.' },
  { match: 'system/integration/', action: 'MOVE', target: '17_API_INTEGRATION', why: 'Integration designs.' },
  { match: 'system/testing-strategy.md', action: 'MERGE', target: '27_TESTING_VALIDATION', why: 'Overlaps MASTER_TEST_STRATEGY.md.' },
  { match: 'system/coding-standards.md', action: 'MOVE', target: '16_SYSTEM_DESIGN', why: 'Coding standards.' },
  { match: 'system/api-versioning.md', action: 'MOVE', target: '17_API_INTEGRATION', why: 'API versioning.' },
  { match: 'system/', action: 'MOVE', target: '28_ITIL_SERVICE_MANAGEMENT', why: 'SLA, incident response and business continuity.' },

  // ── requirements/
  { match: 'requirements/prd.md', action: 'MOVE', target: '08_PRODUCT', why: 'Product requirements.' },
  { match: 'requirements/technician-knowledge-library.md', action: 'MOVE', target: '08_PRODUCT', why: 'Product requirement for one capability.' },
  { match: 'requirements/', action: 'MOVE', target: '09_SYSTEM_ANALYSIS', why: 'Functional and non-functional requirements; cross-linked from the generated catalogue.' },

  // ── project-management/
  { match: 'project-management/prince2/', action: 'MOVE', target: '03_PRINCE2_GOVERNANCE', why: 'PRINCE2 products.' },
  { match: 'project-management/closure-report.md', action: 'MOVE', target: '03_PRINCE2_GOVERNANCE', why: 'Closing a project (PRINCE2 CP).' },
  { match: 'project-management/lessons-learned.md', action: 'MOVE', target: '03_PRINCE2_GOVERNANCE', why: 'Lessons log.' },
  { match: 'project-management/pmp/wbs.md', action: 'MOVE', target: '05_PLANNING', why: 'Work breakdown structure.' },
  { match: 'project-management/pmp/', action: 'MOVE', target: '04_PROJECT_MANAGEMENT', why: 'PMP plans and registers.' },
  { match: 'project-management/agile/', action: 'MOVE', target: '06_AGILE_DELIVERY', why: 'Backlog, epics, stories.' },
  { match: 'project-management/planning/customer-success-plan.md', action: 'MOVE', target: '25_SALES_MARKETING_CUSTOMER_SUCCESS', why: 'Customer success.' },
  { match: 'project-management/planning/', action: 'MOVE', target: '05_PLANNING', why: 'Release, deployment, migration and training plans.' },
  { match: 'project-management/', action: 'MOVE', target: '04_PROJECT_MANAGEMENT', why: 'Governance, change, procurement and resource management.' },

  // ── management/
  { match: 'management/strategic-plan.md', action: 'MOVE', target: '01_EXECUTIVE_STRATEGY', why: 'Strategy.' },
  { match: 'management/business-plan.md', action: 'MOVE', target: '01_EXECUTIVE_STRATEGY', why: 'Business plan.' },
  { match: 'management/financial-plan.md', action: 'MOVE', target: '24_COMMERCIAL_FINANCIAL', why: 'Financial projections — label as projections.' },
  { match: 'management/compliance-management-plan.md', action: 'MOVE', target: '26_LEGAL_COMPLIANCE', why: 'Compliance.' },
  { match: 'management/data-governance-plan.md', action: 'MOVE', target: '13_DATA_MODELING', why: 'Data ownership and governance.' },
  { match: 'management/marketing-management-plan.md', action: 'MOVE', target: '25_SALES_MARKETING_CUSTOMER_SUCCESS', why: 'Marketing.' },
  { match: 'management/sales-management-plan.md', action: 'MOVE', target: '25_SALES_MARKETING_CUSTOMER_SUCCESS', why: 'Sales.' },
  { match: 'management/risk-management-plan.md', action: 'MOVE', target: '04_PROJECT_MANAGEMENT', why: 'Risk management; the live register is RISK_REGISTER.json.' },
  { match: 'management/quality-management-plan.md', action: 'MOVE', target: '03_PRINCE2_GOVERNANCE', why: 'Quality management approach.' },
  { match: 'management/integration-management-plan.md', action: 'MOVE', target: '17_API_INTEGRATION', why: 'Integration management.' },
  { match: 'management/pre-launch-plan.md', action: 'MOVE', target: '30_RELEASE_CERTIFICATION', why: 'Launch readiness.' },
  { match: 'management/', action: 'MOVE', target: '23_BUSINESS_OPERATIONS', why: 'Operating and vendor management.' },

  // ── marketing/
  { match: 'marketing/media/', action: 'KEEP', target: '25_SALES_MARKETING_CUSTOMER_SUCCESS', why: 'Production library for campaign media; indexed, not interleaved.' },
  { match: 'marketing/market-analysis.md', action: 'MOVE', target: '02_MARKET_BUSINESS_RESEARCH', why: 'Market research — mark claims by evidence level.' },
  { match: 'marketing/competitive-analysis.md', action: 'MOVE', target: '02_MARKET_BUSINESS_RESEARCH', why: 'Competitor research.' },
  { match: 'marketing/pricing-guide.md', action: 'MOVE', target: '24_COMMERCIAL_FINANCIAL', why: 'Pricing.' },
  { match: 'marketing/roi-calculator.md', action: 'MOVE', target: '24_COMMERCIAL_FINANCIAL', why: 'ROI model.' },
  { match: 'marketing/product-overview.md', action: 'MOVE', target: '08_PRODUCT', why: 'Product overview.' },
  { match: 'marketing/feature-highlights.md', action: 'MOVE', target: '08_PRODUCT', why: 'Feature summary.' },
  { match: 'marketing/', action: 'MOVE', target: '25_SALES_MARKETING_CUSTOMER_SUCCESS', why: 'Sales and marketing collateral.' },

  // ── audience-specific trees that stay where their readers find them
  { match: 'knowledge-base/reference/rbac-matrix.md', action: 'REGENERATE', target: '19_SECURITY/RBAC_MATRIX.md', why: 'Reduced to a pointer at the generated matrix.', done: true },
  { match: 'knowledge-base/library/saudi-automotive-market-guide.md', action: 'KEEP', target: '02_MARKET_BUSINESS_RESEARCH', why: 'Operator reading; indexed from market research.' },
  { match: 'knowledge-base/library/zatca-compliance-checklist.md', action: 'KEEP', target: '26_LEGAL_COMPLIANCE', why: 'Operator checklist; indexed from legal and compliance.' },
  { match: 'knowledge-base/library/standard-operating-procedures.md', action: 'KEEP', target: '23_BUSINESS_OPERATIONS', why: 'SOPs; indexed from business operations.' },
  { match: 'knowledge-base/reference/design-system.md', action: 'KEEP', target: '20_UI_UX_EXPERIENCE', why: 'Design system reference.' },
  { match: 'knowledge-base/', action: 'KEEP', target: '23_BUSINESS_OPERATIONS', why: 'Support and how-to material for operators.' },
  { match: 'legal/', action: 'KEEP', target: '26_LEGAL_COMPLIANCE', why: 'Legal ownership, not documentation ownership — moving needs the owner’s agreement (OWNER_ACTIONS.md).' },
  { match: 'training/', action: 'KEEP', target: '23_BUSINESS_OPERATIONS', why: 'Self-contained course set.' },
  { match: 'enablement/', action: 'KEEP', target: '23_BUSINESS_OPERATIONS', why: 'Bilingual enablement manual and how-tos.' },
  { match: 'user-documentation/portals/', action: 'KEEP', target: '22_PORTALS_CHANNELS', why: 'End-user portal guides.' },
  { match: 'user-documentation/workflows/', action: 'KEEP', target: '10_SCENARIOS_USE_CASES', why: 'End-user workflow walkthroughs.' },
  { match: 'user-documentation/', action: 'KEEP', target: '23_BUSINESS_OPERATIONS', why: 'Role guides for end users.' },
  { match: 'departments/', action: 'KEEP', target: '23_BUSINESS_OPERATIONS', why: 'Departmental operating documents.' },
  { match: 'customer/', action: 'KEEP', target: '25_SALES_MARKETING_CUSTOMER_SUCCESS', why: 'Customer-facing account guides.' },
  { match: 'salis/', action: 'KEEP', target: '04_PROJECT_MANAGEMENT', why: 'V5 task-programme working records (discovery findings, the human-action list); the task briefs write to these paths by name.' },
  { match: 'developer/', action: 'KEEP', target: '16_SYSTEM_DESIGN', why: 'Developer onboarding; a different audience from the architecture.' },
  { match: 'testing/', action: 'MOVE', target: '27_TESTING_VALIDATION', why: 'Test plans.' },
  { match: 'brand-kit/', action: 'KEEP', target: '20_UI_UX_EXPERIENCE', why: 'Vector masters and their notes.' },

  // ── diagrams
  { match: 'mermaid/user-scenarios/', action: 'MOVE', target: '33_MASTER_DIAGRAM_LIBRARY', why: 'Mermaid source; indexed from scenarios.' },
  { match: 'mermaid/user-flows/', action: 'MOVE', target: '33_MASTER_DIAGRAM_LIBRARY', why: 'Mermaid source; indexed from process flows.' },
  { match: 'mermaid/', action: 'MOVE', target: '33_MASTER_DIAGRAM_LIBRARY', why: 'Mermaid source, sorted by diagram type.' },

  // ── salis/ — readiness-check records (V5-25, P7)
  { match: 'salis/', action: 'KEEP', target: '30_RELEASE_CERTIFICATION', why: 'Recorded results of the release-readiness checks (RLS coverage, authz matrix, load test, migrations, restore drill, monitoring, deployment, approval checklist); re-run and re-recorded per release, indexed from release certification.' },

  // ── entry points and plans rescued or added after the first ledger
  { match: 'SECURITY.md', action: 'KEEP', target: '19_SECURITY', why: 'Engineering entry point rescued from docs/docs/ (manifest §3); indexed from the security section.' },
  { match: 'TESTING.md', action: 'KEEP', target: '27_TESTING_VALIDATION', why: 'Engineering entry point rescued from docs/docs/ (manifest §3).' },
  { match: 'INTEGRATIONS.md', action: 'KEEP', target: '17_API_INTEGRATION', why: 'Engineering entry point rescued from docs/docs/ (manifest §3).' },
  { match: 'DESIGN_SYSTEM.md', action: 'KEEP', target: '20_UI_UX_EXPERIENCE', why: 'Engineering entry point rescued from docs/docs/ (manifest §3).' },
  { match: 'ADR/', action: 'KEEP', target: '31_ARCHITECTURE_DECISIONS', why: 'ADR-0001 to ADR-0022, rescued from docs/docs/ (manifest §3); immutable by convention, indexed, never rewritten.' },
  { match: 'DOCUMENTATION_MIGRATION_MANIFEST.md', action: 'KEEP', target: '00_DOCUMENT_CONTROL', why: 'The migration plan in prose; this file is the same plan per document.' },
  { match: 'SALIS_V5_BUILD_PLAN.md', action: 'KEEP', target: '05_PLANNING', why: 'The v5.0 build plan the task programme runs against.' },
  { match: 'SALIS_V5_HANDOFF.md', action: 'KEEP', target: '04_PROJECT_MANAGEMENT', why: 'v5.0 session handoff; a working record beside salis/.' },
  { match: 'step-templates-design.md', action: 'KEEP', target: '16_SYSTEM_DESIGN', why: 'CC-11 step-level service templates: a design proposal awaiting approval, no code yet.' },
  { match: 'architecture/archive-integration-map.md', action: 'KEEP', target: '14_SOLUTION_ARCHITECTURE', why: 'Map of the archived applications to the capabilities integrated from them.' },

  // ── point-in-time records
  { match: 'unification/ARCHITECTURE_DECISIONS.md', action: 'UPDATE', target: '31_ARCHITECTURE_DECISIONS', why: 'Decisions from the consolidation; each still in force becomes an ADR.' },
  { match: 'unification/', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Consolidation records dated 2026-06 to 2026-09-20; historical by nature.' },
  { match: 'research/', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Tooling research, not product documentation.' },
  { match: 'REPO_MERGE_PLAN.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Repository consolidation plan; the consolidation is done, historical by nature like unification/.' },
  { match: 'REPO_DIVERGENCE_REPORT.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Generated 2026-09-16 by app/scripts/compare-repos.mjs for the consolidation; a point-in-time comparison.' },
  { match: '2026-10-20.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'An empty (0-byte) editor daily note; nothing to migrate.' },
  { match: '2026-10-25.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'An empty (0-byte) editor daily note; nothing to migrate.' },
  { match: 'Customer Testimonials..md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'An empty (0-byte) scratch file; nothing to migrate.' },
  { match: '_WRITING/', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Unreviewed writing corpus (briefs, topic drafts, chat exports, project plans) imported in bulk; never checked against the implementation, so never cite as current. The owner decides what, if anything, is promoted.' },

  // ── point-in-time reports and superseded overviews at the root of docs/ — dispositions
  //    prescribed by DOCUMENTATION_MIGRATION_MANIFEST.md; none executed yet. Moving a file
  //    is a separate reviewed change: release-gates.mjs names three of these paths as
  //    deliberately-unread prose, and MASTER_SRS.md cites two of them by path.
  { match: 'api.md', action: 'REGENERATE', target: '17_API_INTEGRATION/API_OVERVIEW.md', why: 'Hand-transcribed endpoint list (manifest §1: REGENERATE → archive); the generated API section is diffed against the routers.' },
  { match: 'architecture.md', action: 'MERGE', target: '14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md', why: 'A second hand-written architecture overview (manifest §"two architecture documents"); fold in anything the surviving document lacks, then archive.' },
  { match: 'documentation-index.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Superseded by 00_DOCUMENT_CONTROL/DOCS_INDEX.md (manifest: archive once every inbound link is repointed); self-indexing, cites the sibling root reports.' },
  { match: 'certification-report.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'W5 certification report dated 2026-08-29 (manifest: point-in-time reports, historical by nature); release-gates.mjs names this path as deliberately-unread prose — repoint that note when the move executes.' },
  { match: 'registry-audit.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'W5 screen-registry audit dated 2026-08-29; the live registry is project-control/MASTER_REGISTRY.json, rebuilt by app/scripts/build-registry.mjs.' },
  { match: 'performance-report.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'W2+W3 performance audit dated 2026-08-29; point-in-time (manifest).' },
  { match: 'release-blockers.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'W5 blocker checklist dated 2026-08-29; superseded by RELEASE_GATES.json and the generated PRODUCTION_READINESS.md. release-gates.mjs names this path as deliberately-unread prose — repoint that note when the move executes.' },
  { match: 'security-report.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'W2+W3 security audit dated 2026-08-29; point-in-time (manifest). release-gates.mjs names this path as deliberately-unread prose — repoint that note when the move executes.' },
  { match: 'A11Y_AUDIT.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Static no-browser accessibility pass whose four findings are recorded as fixed; the live sweep is the per-screen axe record in MASTER_REGISTRY.json.' },
  { match: 'pr48-reconciliation.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'PR #48 reconciliation record dated 2026-08-29; point-in-time (manifest).' },
  { match: 'salis-auto_yt_video_overview_1920x1080_en_v01.mp4, _ar_v01.mp4.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Notes/transcript for a marketing video overview; not product documentation.' },

  // ── orchestration/ — the multi-device/multi-subscription dev fleet
  { match: 'orchestration/ARCHITECTURE.md', action: 'MOVE', target: '29_OPERATIONS_DEVOPS', why: 'Documents how the fleet (tools/orchestrator/) coordinates contributors — an operations mechanism, not product architecture.' },
  { match: 'orchestration/EVALUATION.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'A dated (2026-10-03) snapshot of the registries, used once to pick fleet work; point-in-time by nature.' },
  { match: 'orchestration/PARKED.md', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'Owner decision dated 2026-10-12 to park the fleet; a point-in-time record, not a living document.' },
  { match: 'orchestration/S-04-CREDENTIAL-EXPOSURE-RUNBOOK.md', action: 'KEEP', target: '29_OPERATIONS_DEVOPS', why: 'Incident runbook prepared 2026-11-15 for purging a committed database dump and rotating credentials; awaiting owner execution, so living rather than historical.' },
  { match: 'orchestration/', action: 'ARCHIVE', target: '99_ARCHIVE', why: 'The parked fleet’s remaining working documents (agent guide, assignments, lane briefs, decision gates, run log, README); the owner parked the fleet on 2026-10-12 (PARKED.md), so these are historical until that decision is reversed.' },

  // ── tasks/ — the sectioned backlog task briefs are written against
  { match: 'tasks/', action: 'KEEP', target: '06_AGILE_DELIVERY', why: 'The sectioned task backlog (a topic split that preserves original IDs, priorities, status wording and dependencies); orchestrator briefs and the agent guide reference these paths by name. Re-classify per document as the backlog empties.' },
]

/** The rule for a legacy document path (relative to docs/), or null. */
export function classify(path) {
  return RULES.find((r) => (r.match.endsWith('/') ? path.startsWith(r.match) : path === r.match)) ?? null
}

/** The numbered section a target points into. */
export function targetSection(rule) {
  return rule.target.split('/')[0]
}
