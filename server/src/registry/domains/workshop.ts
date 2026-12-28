/** The workshop: job cards, appointments, estimates, canned and declined jobs, inspections, delivery sign-offs and gate passes.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { withServices } from '../../modules/appointment-services/appointment-services.service'
import { count, meta, sarString } from '../../present'
import {
  assignedTechNameOfRow,
  serviceBayOfRow,
  vehiclePlateOfRow,
  withAssignedTechNames,
  withBayNames,
  withVehiclePlates,
} from '../derive'
import { define, type CollectionDef } from '../types'

export const WORKSHOP_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------------- workshop */
  define({
    key: 'jobs',
    path: 'jobs',
    table: s.jobCards,
    module: 'jobcards',
    entity: 'job_card',
    search: ['code', 'customerName', 'vehicleLabel'],
    sortable: ['code', 'customerName', 'status', 'priority', 'createdAt'],
    filterable: ['id', 'status', 'stage', 'priority', 'service', 'assignedTechId', 'appointmentId', 'vehicleId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    augment: async (tx, rows) => withBayNames(tx, await withVehiclePlates(tx, await withAssignedTechNames(tx, rows))),
    present: (row) => ({
      ...meta(row),
      id: row.code,
      cust: row.customerName,
      veh: row.vehicleLabel,
      /* The linked customer and vehicle records, when the card was opened
       * against them — so a screen fetches the right person and car by id
       * instead of matching a display name two customers can share. */
      customerId: row.customerId ?? null,
      vehicleId: row.vehicleId ?? null,
      /* The label's parts and the check-in odometer (0052). Null on a card
       * that was opened with a label only. */
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      odometerKm: row.odometerKm ?? null,
      /* The check-in intake (0173), as the counter recorded it. Null where
       * nothing was read — never a zero or an empty list standing in for "not
       * recorded" — so a screen can tell a car that arrived dry from a card
       * whose fuel nobody noted. Belongings and add-ons come back as arrays
       * because that is what they are; an untouched card holds none. */
      complaint: row.complaint ?? null,
      fuelEighths: row.fuelEighths ?? null,
      belongings: row.belongings ?? [],
      addOnsAccepted: row.addOnsAccepted ?? [],
      reportedIssues: row.reportedIssues ?? null,
      /* The time the customer was told (0198). A person's promise, beside and
       * never derived from the computed `etaAt` below. */
      promisedAt: row.promisedAt ? new Date(row.promisedAt).toISOString() : null,
      svc: row.service,
      st: row.status,
      pr: row.priority,
      stage: row.stage,
      assignedTechId: row.assignedTechId,
      /* The technician's name, resolved once for the page (see
       * `withAssignedTechNames`). It travels with the card so a role that may
       * read the card but not the roster still sees who is working on it. */
      assignedTechName: assignedTechNameOfRow(row),
      plate: vehiclePlateOfRow(row),
      bayName: serviceBayOfRow(row)?.name ?? null,
      bayNameAr: serviceBayOfRow(row)?.nameAr ?? null,
      /* The appointment this job card was opened from (DF-007), or null for a
       * car that arrived at the counter. */
      appointmentId: row.appointmentId ?? null,
      /* CC-02: the expected duration, where it came from and who set it, and
       * the job this one redoes when it is a comeback. Null on a card from
       * before the garage started setting durations — which is why the
       * efficiency KPI is withheld per technician rather than shown as 0. */
      expectedMinutes: row.expectedMinutes ?? null,
      expectedSource: row.expectedSource ?? null,
      expectedSetBy: row.expectedSetBy ?? null,
      redoesJobCardId: row.redoesJobCardId ?? null,
      /* CC-08: the live finish estimate the job-timer routes keep, from
       * `expectedMinutes` above. The customer reads their own job through
       * this same presenter, so the ETA needs no separate customer route. */
      etaAt: row.etaAt ? new Date(row.etaAt).toISOString() : null,
      etaPaused: row.etaPaused,
    }),
  }),

  define({
    key: 'appointments',
    path: 'appointments',
    table: s.appointments,
    module: 'appointments',
    entity: 'appointment',
    search: ['number', 'customerName', 'vehicleLabel', 'plate', 'serviceLabel', 'technicianName'],
    sortable: ['scheduledDate', 'startMinute', 'bay', 'status', 'createdAt'],
    filterable: ['status', 'bay', 'scheduledDate', 'technicianId'],
    /* A booking is a day and a time: date first, then the start minute within
     * that day (the thenBy tie-breaker below). The default order keeps that
     * chronology; an explicit sort of another column still uses just it. */
    thenBy: { scheduledDate: 'startMinute' },
    dateBounds: {
      from: { column: 'scheduledDate', op: 'from' },
      before: { column: 'scheduledDate', op: 'before' },
    },
    countBy: 'status',
    defaultSort: { column: 'scheduledDate', dir: 'asc' },
    writable: true,
    augment: withServices,
    exportOmit: ['notes', 'services'],
    present: (row) => ({
      ...meta(row),
      time: row.timeLabel,
      cust: row.customerName,
      veh: row.vehicleLabel,
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      vin: row.vin ?? null,
      plate: row.plate,
      svc: row.serviceLabel,
      status: row.status,
      bay: row.bay,
      tech: row.technicianName ?? '',
      technicianId: row.technicianId ?? null,
      customerId: row.customerId ?? null,
      mins: count(row.durationMins),
      scheduledDate: row.scheduledDate,
      startMinute: count(row.startMinute),
      /* The series this booking is one date of, or null for a one-off (0088). */
      seriesId: row.seriesId ?? null,
      number: row.number ?? null,
      notes: row.notes ?? null,
      services: (row as { services?: unknown }).services ?? [],
      estimateHalalas: (row as { estimateHalalas?: number | null }).estimateHalalas ?? null,
    }),
  }),

  /* The `services` rows whole, with their times and prices, for the booking
   * page and the screen that edits them (0204). The `services` collection
   * keeps its `[icon, label]` pairs for the portals. Reading needs the module
   * bookings do; the writer asks for `settings:e` on top. */
  define({
    key: 'serviceCatalog',
    path: 'service-catalog',
    table: s.services,
    module: 'appointments',
    entity: 'service',
    search: ['label', 'labelAr'],
    sortable: ['label', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      icon: row.icon,
      label: row.label,
      labelAr: row.labelAr ?? null,
      durationMins: row.durationMins ?? null,
      priceHalalas: row.priceHalalas == null ? null : count(row.priceHalalas),
    }),
  }),

  /* A booking that repeats. Read-only through the generic router: the plan
   * is written by the series route, which materialises the bookings it
   * promises and checks the bay for each of them — a write that reads other
   * rows, so it is not the generic field write the collection router does. */
  define({
    key: 'appointmentSeries',
    path: 'appointment-series',
    table: s.appointmentSeries,
    module: 'appointments',
    entity: 'appointment_series',
    search: ['customerName', 'vehicleLabel', 'plate', 'serviceLabel', 'technicianName'],
    sortable: ['scheduledDate', 'endDate', 'status', 'createdAt'],
    filterable: ['status', 'frequency', 'bay', 'technicianId'],
    defaultSort: { column: 'scheduledDate', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      time: row.timeLabel,
      cust: row.customerName,
      veh: row.vehicleLabel,
      vehicleBrand: row.vehicleBrand ?? null,
      vehicleSeries: row.vehicleSeries ?? null,
      vehicleModel: row.vehicleModel ?? null,
      vehicleYear: row.vehicleYear ?? null,
      vin: row.vin ?? null,
      plate: row.plate,
      svc: row.serviceLabel,
      bay: row.bay,
      tech: row.technicianName ?? '',
      technicianId: row.technicianId ?? null,
      customerId: row.customerId ?? null,
      mins: count(row.durationMins),
      scheduledDate: row.scheduledDate,
      endDate: row.endDate,
      startMinute: count(row.startMinute),
      frequency: row.frequency,
      status: row.status,
      firstAppointmentId: row.firstAppointmentId ?? null,
    }),
  }),

  define({
    key: 'estimates',
    path: 'estimates',
    table: s.estimates,
    module: 'estimates',
    entity: 'estimate',
    search: ['code', 'customerName', 'vehicleLabel'],
    sortable: ['code', 'customerName', 'totalHalalas', 'status', 'createdAt'],
    filterable: ['status', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'code',
    present: (row) => ({
      ...meta(row),
      id: row.code,
      cust: row.customerName,
      veh: row.vehicleLabel,
      amount: sarString(row.totalHalalas),
      status: row.status,
      /* The VAT breakdown EstimateDetail / DiagnosticReport need (F-029). The
       * schema has carried these since the estimate router summed them from the
       * lines; `present()` omitted all but the total, so no screen could show a
       * subtotal-plus-VAT split without recomputing it client-side — which §5b
       * forbids. */
      subtotalHalalas: count(row.subtotalHalalas),
      taxHalalas: count(row.taxHalalas),
      discountHalalas: count(row.discountHalalas),
      totalHalalas: count(row.totalHalalas),
      jobCardId: row.jobCardId,
      /* The customer its invoice bills, who may not be the job card's. */
      customerId: row.customerId ?? null,
      /* The submitter, for the SOD row check: whoever raised the estimate may
       * not also approve it (F-004 client half). `approvedBy` is exposed beside
       * it so a screen can show who did approve, once one has. */
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
      /* The customer's e-signature (DF-007), beside the internal approval and
       * never instead of it: `customerSignedAt` is the customer saying yes,
       * `approvedBy` is the shop authorising the spend. A screen showing one as
       * the other would misstate who agreed to what. */
      customerSignedAt: row.customerSignedAt
        ? new Date(row.customerSignedAt as string | Date).toISOString()
        : null,
      customerSignatureChannel: row.customerSignatureChannel ?? null,
      /* Set only when staff recorded the signature on the customer's behalf
       * (0187): who, why, and how the customer said yes. */
      customerSignedByUserId: row.customerSignedByUserId ?? null,
      customerSignedByName: row.customerSignedByName ?? null,
      customerSignatureNote: row.customerSignatureNote ?? null,
      customerSignatureMethod: row.customerSignatureMethod ?? null,
      /* The column has been on the schema since the estimate router accepted
       * it on create; `present()` never exposed it, so no screen could refuse
       * an approval on an expired estimate or show the customer a deadline —
       * both of which need the date on the wire, not just enforced server-side
       * on write. Read-only here: nothing changes what a create/patch accepts. */
      validUntil: row.validUntil ? new Date(row.validUntil as string | Date).toISOString() : null,
    }),
  }),

  /* Canned Jobs — predefined, priced service packages (build-order item 5).
   * Read-only through the generic router, same as `estimates` itself: no
   * `writable` here, because every write needs the same full-replace-lines-
   * and-recompute-price transaction `estimates`' bespoke routes already run,
   * which `server/src/routes/canned-jobs.ts` provides at this same path. */
  define({
    key: 'cannedJobs',
    path: 'canned-jobs',
    table: s.cannedJobs,
    module: 'estimates',
    entity: 'canned_job',
    search: ['name', 'category'],
    sortable: ['name', 'priceHalalas', 'createdAt'],
    filterable: ['active', 'category'],
    defaultSort: { column: 'name', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      nameAr: row.nameAr ?? null,
      category: row.category ?? null,
      description: row.description ?? null,
      active: row.active,
      customerVisible: row.customerVisible,
      priceHalalas: count(row.priceHalalas),
      lineCount: count(row.lineCount),
      /* CC-02: which job-card service this package is the garage's standard
       * bundle for, and the standard job time a job card's expected duration
       * prefills from. Both null on a package that makes no such claim. */
      service: row.service ?? null,
      standardMinutes: row.standardMinutes ?? null,
    }),
  }),

  /* Declined Job Tracking & Follow-Up (Sprint 1, P0). Read + follow-up-`PATCH`
   * only — `writable: true` is what turns `PATCH` on at all (§`registerOne`),
   * and `WRITERS.declinedJobs.create` is `z.never()`, so a direct
   * `POST /declined-jobs` always 400s: every row is created by
   * `POST /estimates/:id/lines/:lineId/decline` or the whole-estimate
   * `/reject` fan-out, never by the generic collection route. */
  define({
    key: 'declinedJobs',
    path: 'declined-jobs',
    table: s.declinedJobs,
    module: 'estimates',
    entity: 'declined_job',
    search: ['customerName', 'vehicleLabel', 'description'],
    sortable: ['declinedAt', 'followUpDate', 'valueHalalas', 'status', 'createdAt'],
    filterable: ['status', 'estimateId', 'reasonCategory', 'safetySeverity', 'advisorId'],
    defaultSort: { column: 'declinedAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      estimateId: row.estimateId,
      estimateLineId: row.estimateLineId ?? null,
      jobCardId: row.jobCardId ?? null,
      customer: row.customerName,
      vehicle: row.vehicleLabel,
      advisorId: row.advisorId ?? null,
      description: row.description,
      reasonCategory: row.reasonCategory,
      reasonNotes: row.reasonNotes ?? null,
      safetySeverity: row.safetySeverity,
      value: sarString(row.valueHalalas),
      valueHalalas: count(row.valueHalalas),
      status: row.status,
      followUpDate: row.followUpDate ?? null,
      followUpNotes: row.followUpNotes ?? null,
      declinedAt: row.declinedAt ? new Date(row.declinedAt as string | Date).toISOString() : null,
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt as string | Date).toISOString() : null,
    }),
  }),

  /* Digital Vehicle Health Check — inspection findings (Sprint 2, P0). Read +
   * `PATCH` (severity/notes/estimate-line link) through the generic router;
   * `writable: true` is what turns `PATCH` on, and
   * `WRITERS.inspectionFindings.create` is `z.never()` — every row is born
   * from `POST /job-cards/:id/inspection-findings`
   * (`server/src/routes/inspection.ts`), the bespoke route gated on
   * `jobcards:e` rather than `jobcards:c`, because the matrix gives
   * technician view-and-edit on job cards and never create — and creating a
   * finding while walking an inspection is exactly the technician's own act.
   * (`jobcards:c` alone is taken there for the arrival walkaround only.) */
  define({
    key: 'inspectionFindings',
    path: 'inspection-findings',
    table: s.inspectionFindings,
    module: 'jobcards',
    entity: 'inspection_finding',
    search: ['category', 'item'],
    sortable: ['createdAt', 'severity'],
    filterable: ['jobCardId', 'severity', 'estimateLineId', 'reviewStatus'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => {
      const at = (value: unknown) => (value ? new Date(value as string | Date).toISOString() : null)
      return {
        ...meta(row),
        jobCardId: row.jobCardId,
        category: row.category,
        categoryAr: row.categoryAr ?? null,
        item: row.item,
        itemAr: row.itemAr ?? null,
        severity: row.severity,
        internalNote: row.internalNote ?? null,
        customerNote: row.customerNote ?? null,
        estimateLineId: row.estimateLineId ?? null,
        recordedBy: row.recordedBy ?? null,
        /* GL-06 review flow: each stage's actor and time. */
        reviewStatus: row.reviewStatus,
        checkRequestedBy: row.checkRequestedBy ?? null,
        checkRequestedAt: at(row.checkRequestedAt),
        checkRequestNote: row.checkRequestNote ?? null,
        supervisorDecidedBy: row.supervisorDecidedBy ?? null,
        supervisorDecidedAt: at(row.supervisorDecidedAt),
        supervisorNote: row.supervisorNote ?? null,
        advisorReleasedBy: row.advisorReleasedBy ?? null,
        advisorReleasedAt: at(row.advisorReleasedAt),
        customerPriceHalalas: row.customerPriceHalalas ?? null,
        customerDecidedBy: row.customerDecidedBy ?? null,
        customerDecidedAt: at(row.customerDecidedAt),
        customerDecisionSource: row.customerDecisionSource ?? null,
        measurements: row.measurements,
      }
    },
  }),

  /* The evidence attached to a finding above. Read + `PATCH` (annotations
   * only) through the generic router; `WRITERS.inspectionMedia.create` is
   * `z.never()` — every row is born from the multipart upload route, the only
   * place a file's bytes can arrive. `url` never exposes the on-disk
   * `storageKey`; it points at the gated streaming route instead. */
  define({
    key: 'inspectionMedia',
    path: 'inspection-media',
    table: s.inspectionMedia,
    module: 'jobcards',
    entity: 'inspection_media',
    search: [],
    sortable: ['createdAt'],
    filterable: ['findingId', 'jobCardId', 'kind', 'stage'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      findingId: row.findingId,
      jobCardId: row.jobCardId,
      kind: row.kind,
      stage: row.stage,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      annotations: row.annotations ?? [],
      uploadedBy: row.uploadedBy ?? null,
      /* Relative to the API root, no leading slash — the same convention
       * every bespoke action path in the app's `api.ts`/`inspection-api.ts`
       * uses (`jobs/:id/transition`, `inspection-findings/:id/media`), so the
       * client can join it onto `API_URL` (which already carries `/api/v1`)
       * without knowing this is a special case. */
      url: `inspection-media/${row.id}/file`,
    }),
  }),

  /* The customer's signature at arrival (0199). Read-only through the generic
   * router: a row is written with the check-in it belongs to
   * (`POST /jobs/:id/transition`) and nothing changes it afterwards. */
  define({
    key: 'arrivalSignoffs',
    path: 'arrival-signoffs',
    table: s.arrivalSignoffs,
    module: 'jobcards',
    entity: 'arrival_signoff',
    exportOmit: ['svgPath'],
    search: [],
    sortable: ['createdAt'],
    filterable: ['jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId,
      signedByName: row.signedByName,
      svgPath: row.signatureSvgPath ?? null,
      agreedAt: new Date(row.agreedAt as string | Date).toISOString(),
      condition: row.condition,
    }),
  }),

  /* Customer sign-off at delivery (Sprint 2, P0). Read + `PATCH` (checklist,
   * odometer) through the generic router; `WRITERS.deliverySignoffs.create`
   * is `z.never()` — every row is born from
   * `POST /job-cards/:id/delivery-signoff` (`server/src/routes/delivery.ts`),
   * the multipart route that is the only place a signature image's bytes can
   * arrive. `url` never exposes the on-disk `storageKey`; it points at the
   * gated streaming route instead, same convention as `inspectionMedia`. */
  define({
    key: 'deliverySignoffs',
    path: 'delivery-signoffs',
    table: s.deliverySignoffs,
    module: 'jobcards',
    entity: 'delivery_signoff',
    search: [],
    sortable: ['createdAt'],
    filterable: ['jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId,
      signedByName: row.signedByName,
      agreedAt: row.agreedAt ? new Date(row.agreedAt as string | Date).toISOString() : null,
      checklist: row.checklist ?? {},
      odometerOut: row.odometerOut ?? null,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      url: row.storageKey ? `delivery-signoffs/${row.id}/signature` : null,
    }),
  }),

  /* A gate pass — the one-time permission for a vehicle to leave the yard
   * (MM-09). Read-only through the generic router: a pass is born from
   * `POST /job-cards/:id/gate-pass` and spent by `POST /gate-passes/scan`
   * (`server/src/routes/gate-pass.ts`), and there is no `PATCH` in between —
   * which is what makes the pass single-use. A generic `PATCH` that could set
   * `status` would let anyone holding `jobcards:e` mint a second exit for a
   * pass that was already spent, so the collection offers reads and the two
   * bespoke routes own every write. `usedBy` is the guard who let the vehicle
   * out: the row says not only that the car left but who released it. */
  define({
    key: 'gatePasses',
    path: 'gate-passes',
    table: s.gatePasses,
    module: 'jobcards',
    entity: 'gate_pass',
    search: ['code', 'vehicleLabel', 'customerName', 'jobCardCode'],
    sortable: ['expiresAt', 'usedAt', 'createdAt'],
    filterable: ['jobCardId', 'status'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    present: (row) => ({
      ...meta(row),
      jobCardId: row.jobCardId,
      code: row.code,
      status: row.status,
      expiresAt: row.expiresAt ? new Date(row.expiresAt as string | Date).toISOString() : null,
      vehicleLabel: row.vehicleLabel ?? null,
      customerName: row.customerName ?? null,
      jobCardCode: row.jobCardCode ?? null,
      usedAt: row.usedAt ? new Date(row.usedAt as string | Date).toISOString() : null,
    }),
  }),
]
