/** CRM: leads, opportunities, campaigns, segments, tasks and feedback.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, dateUS, meta, sarString } from '../../present'
import { define, type CollectionDef } from '../types'

export const CRM_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------------------- CRM */
  define({
    key: 'leads',
    path: 'crm/leads',
    table: s.leads,
    module: 'crm',
    entity: 'lead',
    search: ['name', 'company', 'source'],
    sortable: ['name', 'valueHalalas', 'score', 'stage', 'createdAt'],
    filterable: ['stage', 'source'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      company: row.company ?? '',
      value: sarString(row.valueHalalas),
      source: row.source ?? '',
      stage: row.stage,
      date: dateUS(row.leadDate),
      score: count(row.score),
    }),
  }),

  define({
    key: 'opportunities',
    path: 'crm/opportunities',
    table: s.opportunities,
    module: 'crm',
    entity: 'opportunity',
    search: ['name', 'company', 'ownerName'],
    sortable: ['name', 'valueHalalas', 'stage', 'closeDate', 'createdAt'],
    filterable: ['stage'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      company: row.company ?? '',
      value: sarString(row.valueHalalas),
      stage: row.stage,
      prob: `${count(row.probabilityPct)}%`,
      close: dateUS(row.closeDate),
      owner: row.ownerName ?? '',
    }),
  }),

  define({
    key: 'campaigns',
    path: 'crm/campaigns',
    table: s.campaigns,
    module: 'crm',
    entity: 'campaign',
    search: ['name'],
    sortable: ['name', 'reach', 'conversions', 'createdAt'],
    filterable: ['type', 'status'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      name: row.name,
      type: row.type,
      status: row.status,
      start: dateUS(row.startDate),
      end: dateUS(row.endDate),
      reach: count(row.reach),
      opens: count(row.opens),
      clicks: count(row.clicks),
      conversions: count(row.conversions),
      budget: sarString(row.budgetHalalas),
      spent: sarString(row.spentHalalas),
    }),
  }),

  define({
    key: 'segments',
    path: 'crm/segments',
    table: s.segments,
    module: 'crm',
    entity: 'segment',
    search: ['name', 'rules'],
    sortable: ['name', 'memberCount', 'createdAt'],
    filterable: [],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      name: row.name,
      count: count(row.memberCount),
      rules: row.rules ?? '',
      lastUpdated: row.lastUpdatedLabel ?? '',
    }),
  }),

  define({
    key: 'crmTasks',
    path: 'crm/tasks',
    table: s.crmTasks,
    module: 'crm',
    entity: 'crm_task',
    search: ['title', 'assignedTo'],
    sortable: ['title', 'dueDate', 'priority', 'status', 'createdAt'],
    filterable: ['status', 'priority', 'type'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      title: row.title,
      assigned: row.assignedTo ?? '',
      due: dateUS(row.dueDate),
      priority: row.priority,
      status: row.status,
      type: row.type ?? '',
    }),
  }),

  define({
    /** Customer feedback (F-027). Gated on `crm` — the module the customer
     *  success surfaces live under. Writable, so the capture form persists;
     *  read-back is tenant-scoped by RLS like everything else. */
    key: 'feedback',
    path: 'customer-feedback',
    table: s.customerFeedback,
    module: 'crm',
    entity: 'customer_feedback',
    search: ['comment', 'customerName'],
    sortable: ['rating', 'createdAt'],
    filterable: ['rating', 'jobCardId', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      rating: count(row.rating),
      comment: row.comment ?? '',
      customer: row.customerName ?? '',
      jobCardId: row.jobCardId,
      customerId: row.customerId,
    }),
  }),
]
