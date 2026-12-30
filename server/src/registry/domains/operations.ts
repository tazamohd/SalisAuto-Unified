/** BLK-013 wave 2 pack AH2: document templates and documents, franchise units, workshop tools, the sales playbook, technology registers, quality control and workflows.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import { checkTemplatePlaceholders, type TemplateKind, parseWorkflowSteps } from '@salis/contract'
import * as s from '../../db/schema'
import { count, meta, sarString } from '../../present'
import { inspectorNameOfRow, withInspectorNames } from '../derive'
import { define, type CollectionDef } from '../types'

export const OPERATIONS_COLLECTIONS: readonly CollectionDef[] = [
  // ── BLK-013 wave 2 · pack AH2 ──
  /* Templates (BLK-013). Document and message wording per kind and locale,
   * written through the generic router under `admin` — the module the Templates
   * screen was already mapped to, and whose header comment in `rbac.ts` names
   * "templates" among its collections. `placeholders` is the list of names the
   * text actually uses, computed from the stored text by the contract's own
   * parser rather than stored beside it, so it cannot drift from the body. */
  define({
    key: 'documentTemplates',
    path: 'document-templates',
    table: s.documentTemplates,
    module: 'admin',
    entity: 'document_template',
    search: ['name', 'body'],
    sortable: ['name', 'kind', 'locale', 'status', 'createdAt', 'updatedAt'],
    filterable: ['kind', 'locale', 'status'],
    defaultSort: { column: 'name', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      kind: row.kind,
      locale: row.locale,
      subject: row.subject ?? null,
      body: row.body,
      status: row.status,
      placeholders: checkTemplatePlaceholders(
        row.kind as TemplateKind,
        `${row.subject ?? ''}\n${row.body}`,
      ).used,
    }),
  }),

  /* Documents (BLK-013). Metadata for files kept through
   * `storage/documents.ts`. Rows are born only from the multipart
   * `POST /documents/upload` (`WRITERS.documents.create` is `z.never()`); PATCH edits
   * the filing, DELETE is the router's soft delete. `storageKey` is never
   * presented — `url` points at the gated byte route instead, the
   * `inspectionMedia` convention. Gated on `admin`. */
  define({
    key: 'documents',
    path: 'documents',
    table: s.documents,
    module: 'admin',
    entity: 'document',
    search: ['title', 'fileName'],
    sortable: ['title', 'category', 'sizeBytes', 'createdAt'],
    filterable: ['category', 'entityType', 'entityId', 'mimeType'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      title: row.title,
      category: row.category,
      entityType: row.entityType ?? null,
      entityId: row.entityId ?? null,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: count(row.sizeBytes),
      sha256: row.sha256,
      uploadedBy: row.uploadedBy ?? null,
      uploadedAt: new Date(row.createdAt as string | Date).toISOString(),
      url: `documents/${row.id}/file`,
    }),
  }),

  /* Franchise units (BLK-013). One of this tenant's branches under a
   * franchise agreement; `branchId` is that branch. The royalty *due* is not a
   * field here — it is computed from the branch's issued invoices by
   * `GET /franchise/royalty-summary` — so no revenue figure can be typed in.
   * Gated on `admin`. */
  define({
    key: 'franchiseUnits',
    path: 'franchise/units',
    table: s.franchiseUnits,
    module: 'admin',
    entity: 'franchise_unit',
    search: ['code', 'franchiseeName'],
    sortable: ['code', 'franchiseeName', 'agreementStart', 'agreementEnd', 'status', 'createdAt'],
    filterable: ['status'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      branchId: row.branchId,
      franchiseeName: row.franchiseeName,
      franchiseeContact: row.franchiseeContact ?? null,
      agreementStart: row.agreementStart,
      agreementEnd: row.agreementEnd ?? null,
      royaltyRateBps: count(row.royaltyRateBps),
      feeHalalas: count(row.feeHalalas),
      fee: sarString(row.feeHalalas),
      status: row.status,
      notes: row.notes ?? null,
    }),
  }),

  /* Workshop tools & equipment (BLK-013). Gated on `inventory` — tools are
   * the shop's own stock of equipment, and that module's grants already say
   * who manages stock (owner/manager/parts full, procurement `vcex`,
   * advisor/technician view). Warranty cover is a link to
   * `equipmentWarranties`, not a copy. `holder*` is who has the tool right
   * now, written only by the checkout/return routes. */
  define({
    key: 'workshopTools',
    path: 'workshop-tools',
    table: s.workshopTools,
    module: 'inventory',
    entity: 'workshop_tool',
    search: ['code', 'name', 'serialNumber', 'location'],
    sortable: ['code', 'name', 'category', 'calibrationDue', 'maintenanceDue', 'expectedReturnOn', 'status', 'createdAt'],
    filterable: ['status', 'category', 'assignedTechnicianId', 'location'],
    defaultSort: { column: 'code', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      name: row.name,
      category: row.category,
      serialNumber: row.serialNumber ?? null,
      location: row.location ?? null,
      assignedTechnicianId: row.assignedTechnicianId ?? null,
      assignedTechnicianName: row.assignedTechnicianName ?? null,
      calibrationDue: row.calibrationDue ?? null,
      maintenanceIntervalDays: row.maintenanceIntervalDays ?? null,
      lastServicedOn: row.lastServicedOn ?? null,
      maintenanceDue: row.maintenanceDue ?? null,
      expectedReturnOn: row.expectedReturnOn ?? null,
      warrantyId: row.warrantyId ?? null,
      status: row.status,
      holderTechnicianId: row.holderTechnicianId ?? null,
      holderTechnicianName: row.holderTechnicianName ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /* The tool checkout log (BLK-013) — append-only at the database, read-only
   * here. Every row is written by `POST /workshop-tools/:id/checkout` or
   * `/return` in the transaction that moves the tool's status. */
  define({
    key: 'workshopToolCheckouts',
    path: 'workshop-tool-checkouts',
    table: s.workshopToolCheckouts,
    module: 'inventory',
    entity: 'workshop_tool_checkout',
    search: ['toolCode', 'technicianName'],
    sortable: ['recordedAt', 'createdAt'],
    filterable: ['toolId', 'action', 'technicianId'],
    defaultSort: { column: 'recordedAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      toolId: row.toolId,
      toolCode: row.toolCode,
      action: row.action,
      technicianId: row.technicianId ?? null,
      technicianName: row.technicianName ?? null,
      expectedReturnOn: row.expectedReturnOn ?? null,
      requestId: row.requestId ?? null,
      note: row.note ?? null,
      recordedAt: new Date(row.recordedAt as string | Date).toISOString(),
      recordedBy: row.createdBy ?? null,
    }),
  }),

  /* Tool requests (GL-10) — read-only here. A request is created by
   * `POST /workshop-tools/:id/requests` and decided by
   * `POST /workshop-tool-requests/:id/approve|reject|cancel`; a generic write
   * is refused, because the decision columns and the status move together or
   * the approval record is not one. */
  define({
    key: 'workshopToolRequests',
    path: 'workshop-tool-requests',
    table: s.workshopToolRequests,
    module: 'inventory',
    entity: 'workshop_tool_request',
    search: ['toolCode', 'toolName', 'technicianName'],
    sortable: ['createdAt', 'expectedReturnOn', 'status', 'decidedAt'],
    filterable: ['toolId', 'technicianId', 'status'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      toolId: row.toolId,
      toolCode: row.toolCode,
      toolName: row.toolName,
      technicianId: row.technicianId,
      technicianName: row.technicianName,
      neededFrom: row.neededFrom ?? null,
      expectedReturnOn: row.expectedReturnOn,
      reason: row.reason ?? null,
      status: row.status,
      decidedAt: row.decidedAt ? new Date(row.decidedAt as string | Date).toISOString() : null,
      decidedBy: row.decidedBy ?? null,
      decisionNote: row.decisionNote ?? null,
      checkoutId: row.checkoutId ?? null,
      requestedBy: row.createdBy ?? null,
    }),
  }),

  /* Sales playbook (BLK-013, Sales Guide). The org's own guidance for its
   * advisors, under `crm` — the module advisors already hold `vce` on for the
   * sales pipeline itself. No win rate or score is presented: nothing records
   * which entry an advisor followed on which sale. */
  define({
    key: 'salesPlaybookEntries',
    path: 'sales-playbook',
    table: s.salesPlaybookEntries,
    module: 'crm',
    entity: 'sales_playbook_entry',
    search: ['title', 'body'],
    sortable: ['position', 'title', 'category', 'createdAt'],
    filterable: ['locale', 'category', 'published'],
    defaultSort: { column: 'position', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      title: row.title,
      category: row.category,
      body: row.body,
      locale: row.locale,
      position: count(row.position),
      published: row.published,
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string | Date).toISOString() : null,
    }),
  }),

  /* Emerging Technologies — seen on `/emerging-technologies` (BLK-013). */
  define({
    key: 'emergingTechnologies',
    path: 'emerging-technologies',
    table: s.emergingTechnologies,
    module: 'ai',
    entity: 'emerging_technology',
    search: ['name', 'category'],
    sortable: ['name', 'createdAt'],
    filterable: ['status', 'integrationStatus'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      id: row.id,
      name: row.name,
      nameAr: row.nameAr ?? '',
      category: row.category ?? '',
      status: row.status,
      recordCount: count(row.recordCount),
      integrationStatus: row.integrationStatus,
    }),
  }),

  /* NextGen Technologies — seen on `/next-gen-technologies` (BLK-013). */
  define({
    key: 'nextGenTechnologies',
    path: 'next-gen-technologies',
    table: s.nextGenTechnologies,
    module: 'ai',
    entity: 'next_gen_technology',
    search: ['name', 'category'],
    sortable: ['name', 'createdAt'],
    filterable: ['status', 'integrationStatus'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      id: row.id,
      name: row.name,
      nameAr: row.nameAr ?? '',
      category: row.category ?? '',
      status: row.status,
      recordCount: count(row.recordCount),
      integrationStatus: row.integrationStatus,
    }),
  }),

  /* Quality Control — seen on `/quality-control` (BLK-013). */
  define({
    key: 'qualityControl',
    path: 'quality-control',
    table: s.qualityControl,
    module: 'jobcards',
    entity: 'quality_control',
    search: ['status', 'notes'],
    sortable: ['createdAt', 'status'],
    filterable: ['status', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    augment: withInspectorNames,
    present: (row) => ({
      ...meta(row),
      id: row.id,
      jobCardId: row.jobCardId,
      status: row.status,
      passed: row.passed,
      inspectedBy: row.inspectedBy ?? null,
      inspectedByName: inspectorNameOfRow(row),
      inspectedAt: row.inspectedAt ? new Date(row.inspectedAt as string | Date).toISOString() : null,
      notes: row.notes ?? '',
      /* Workshop flow phase 5 (0144): what was checked, and the decision. */
      checklist: row.checklist ?? [],
      result: row.result ?? null,
      /* The road test (0205): null when none was recorded, never a zero. */
      roadTestM: row.roadTestM ?? null,
      odometerAfterKm: row.odometerAfterKm ?? null,
    }),
  }),

  /* Workflow Builder — seen on `/workflow-builder` (BLK-013).
   *
   * Read-only until V5-09, which gave one shape of definition a runner
   * (`workflow/runner.ts`). A runner with no way to author what it runs would
   * be unusable outside a seeded fixture, so the collection now takes writes:
   * `aiadmin` as before, which is the owner alone — a chain decides who must
   * approve spending, so authoring one is platform-administration authority,
   * not procurement's.
   *
   * Not deletable. A definition a run has walked is referenced by that run
   * (0124's foreign key), and the lifecycle's own `archived` is how a chain is
   * retired — a soft delete would hide it from the builder while runs still
   * point at it. */
  define({
    key: 'workflowBuilder',
    path: 'workflow-builder',
    table: s.workflowBuilder,
    module: 'aiadmin',
    entity: 'workflow_builder',
    search: ['title'],
    sortable: ['createdAt', 'status'],
    filterable: ['status', 'appliesTo'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    deletable: false,
    present: (row) => {
      /* Whether the runner can actually walk this definition, answered by the
       * runner's own parser rather than asserted beside it. A builder screen
       * can then say so, instead of listing a chain that silently never runs
       * (the state every row predating 0124 is in). */
      const chain = parseWorkflowSteps(row.steps)
      return {
        ...meta(row),
        id: row.id,
        title: row.title,
        nameAr: row.nameAr ?? '',
        description: row.description ?? '',
        status: row.status,
        appliesTo: row.appliesTo ?? '',
        steps: row.steps ?? [],
        stepCount: chain.ok ? chain.steps.length : 0,
        runnable: chain.ok && row.appliesTo != null,
        /* Empty when the definition is runnable; otherwise why it is not. */
        notRunnableReason: chain.ok
          ? row.appliesTo == null
            ? 'This workflow does not say what it applies to.'
            : ''
          : chain.reason,
        runCount: count(row.runCount),
      }
    },
  }),

  /** Workflow Builder canvas documents (D-26). The save-anything store beside
   *  the runnable chains above: `definition` is whatever the canvas drew,
   *  returned exactly as stored. Nothing executes a row here, so deletion is
   *  allowed (module `d`, which only owner/superadmin hold on `ai`), and
   *  `status` is a display label rather than the runner's lifecycle. */
  define({
    key: 'workflowDefinitions',
    path: 'workflow-definitions',
    table: s.workflowDefinitions,
    module: 'ai',
    entity: 'workflow_definition',
    search: ['name'],
    sortable: ['createdAt', 'name', 'status'],
    filterable: ['status'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.id,
      name: row.name,
      desc: row.description ?? '',
      description: row.description ?? '',
      status: row.status,
      definition: row.definition ?? {},
    }),
  }),
]
