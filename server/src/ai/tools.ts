/** The assistant's tools.
 *
 *  Two kinds, and the split is the whole safety design:
 *
 *  - **read** tools are `GET`s against this API, made *as the signed-in user*
 *    (`ApiCaller` forwards their own bearer token through `app.inject`). The
 *    assistant therefore sees exactly what that person could see in the app —
 *    same RBAC check, same RLS tenant context, same field redaction — and a
 *    record in another organization is the same 404 it would be for them.
 *    There is no second, AI-specific read path to get wrong.
 *  - **draft** tools never write. They validate a request body against the
 *    same contract schema the endpoint uses, and record it as an
 *    `ai_pending_actions` row. The write happens only when that same person
 *    presses Confirm, and then it is their request, with their permissions.
 *
 *  Approve, reject, pay, post, void, refund, issue, stock movement and
 *  workflow transition have no tool at all. `FORBIDDEN_PATH` refuses them a
 *  second time at confirm, so a tampered pending-action row cannot reach one.
 */
import { z } from 'zod'
import {
  appointmentCreate,
  crmTaskCreate,
  estimateCreate,
  jobAssignBody,
  jobCardCreate,
  requisitionCreate,
} from '@salis/contract'
import { JOB_VEHICLE_REQUIRED, jobNamesVehicle } from '@salis/contract/rules'
import type { BetaTool } from './model-client'

const API = '/api/v1'

export interface ApiResult {
  status: number
  body: unknown
}

export interface ApiCaller {
  get(path: string): Promise<ApiResult>
  send(method: 'POST' | 'PUT' | 'PATCH', path: string, body: unknown, idempotencyKey: string): Promise<ApiResult>
}

interface ToolBase {
  name: string
  description: string
  input_schema: BetaTool['input_schema']
}

export interface ReadTool extends ToolBase {
  kind: 'read'
  parse: z.ZodTypeAny
  path(input: never): string
}

export interface DraftRequest {
  method: 'POST' | 'PUT' | 'PATCH'
  path: string
  body: unknown
  summary: string
}

export interface DraftTool extends ToolBase {
  kind: 'draft'
  /** The only path shape this tool may ever confirm into. */
  pathPattern: RegExp
  parse: z.ZodTypeAny
  build(input: never): DraftRequest
}

export type AssistantTool = ReadTool | DraftTool

/** Paths no confirmed action may touch, whatever tool claims to have drafted
 *  it. Money decisions, stock movements and state transitions are human-only. */
export const FORBIDDEN_PATH =
  /\/(approve|approvals|reject|decide|decision|pay|payments|post|posting|void|refund|issue|transition|receive|movements|adjust|adjustments|submit|send|cancel|sign|signoff|delete)(\/|$|\?)/i

const qs = (params: Record<string, string | number | undefined>): string => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

const ulidString = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'a ULID')
const idSchema = {
  type: 'string',
  description: 'The record’s `_id` from a tool result (a 26-character ULID), not its human code.',
} as const

const obj = (properties: Record<string, unknown>, required: string[] = []): BetaTool['input_schema'] => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})

const read = (tool: Omit<ReadTool, 'kind'>): ReadTool => ({ kind: 'read', ...tool })
const draft = (tool: Omit<DraftTool, 'kind'>): DraftTool => ({ kind: 'draft', ...tool })

const sar = (halalas: number) => `${(halalas / 100).toFixed(2)} SAR`

export const TOOLS: readonly AssistantTool[] = [
  read({
    name: 'search_customers',
    description: 'Find customers by name. Contact details are withheld from you by design.',
    input_schema: obj({ query: { type: 'string' } }, ['query']),
    parse: z.object({ query: z.string().trim().min(1).max(100) }),
    path: (input: { query: string }) => `${API}/customers${qs({ q: input.query, pageSize: 10 })}`,
  }),
  read({
    name: 'search_vehicles',
    description: 'Find vehicles by plate, make/model or owner name.',
    input_schema: obj({ query: { type: 'string' } }, ['query']),
    parse: z.object({ query: z.string().trim().min(1).max(100) }),
    path: (input: { query: string }) => `${API}/vehicles${qs({ q: input.query, pageSize: 10 })}`,
  }),
  read({
    name: 'list_job_cards',
    description: 'List job cards, optionally filtered by status (pending, in_progress, completed…) or a search term.',
    input_schema: obj({ status: { type: 'string' }, query: { type: 'string' } }),
    parse: z.object({ status: z.string().max(24).optional(), query: z.string().max(100).optional() }),
    path: (input: { status?: string; query?: string }) =>
      `${API}/jobs${qs({ 'filter[status]': input.status, q: input.query, pageSize: 20, sort: 'createdAt:desc' })}`,
  }),
  read({
    name: 'get_job_card',
    description: 'Read one job card by id.',
    input_schema: obj({ id: idSchema }, ['id']),
    parse: z.object({ id: ulidString }),
    path: (input: { id: string }) => `${API}/jobs/${input.id}`,
  }),
  read({
    name: 'list_appointments',
    description: 'List appointments, optionally for one date (YYYY-MM-DD).',
    input_schema: obj({ date: { type: 'string', description: 'YYYY-MM-DD' } }),
    parse: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
    path: (input: { date?: string }) =>
      `${API}/appointments${qs({ 'filter[scheduledDate]': input.date, pageSize: 30, sort: 'startMinute:asc' })}`,
  }),
  read({
    name: 'search_parts',
    description: 'Search the parts inventory by name or SKU, with on-hand and reorder levels.',
    input_schema: obj({ query: { type: 'string' } }),
    parse: z.object({ query: z.string().max(100).optional() }),
    path: (input: { query?: string }) => `${API}/inventory${qs({ q: input.query, pageSize: 20 })}`,
  }),
  read({
    name: 'list_invoices',
    description:
      'List invoices, optionally filtered by status (e.g. unpaid, partial, paid). Unpaid and partial come earliest due date first. Lateness is not a status: each row\'s `overdue` says whether it is late.',
    input_schema: obj({ status: { type: 'string' } }),
    parse: z.object({ status: z.string().max(24).optional() }),
    path: (input: { status?: string }) =>
      `${API}/invoices${qs({
        'filter[status]': input.status,
        pageSize: 20,
        sort: input.status === 'unpaid' || input.status === 'partial' ? 'dueDate:asc' : 'createdAt:desc',
      })}`,
  }),
  read({
    name: 'recommend_parts',
    description: 'Deterministic parts recommendation for a job card, from this workshop’s own history and stock.',
    input_schema: obj({ jobCardId: idSchema }, ['jobCardId']),
    parse: z.object({ jobCardId: ulidString }),
    path: (input: { jobCardId: string }) => `${API}/ai/recommend/parts${qs({ jobCardId: input.jobCardId })}`,
  }),
  read({
    name: 'recommend_technician',
    description: 'Deterministic technician ranking for a job card (skill match and current load).',
    input_schema: obj({ jobCardId: idSchema }, ['jobCardId']),
    parse: z.object({ jobCardId: ulidString }),
    path: (input: { jobCardId: string }) => `${API}/ai/recommend/assignment${qs({ jobCardId: input.jobCardId })}`,
  }),
  read({
    name: 'forecast_inventory',
    description: 'Statistical stock forecast: consumption rate, days of cover and suggested reorder quantities.',
    input_schema: obj({}),
    parse: z.object({}),
    path: () => `${API}/ai/predict/inventory`,
  }),
  read({
    name: 'predict_maintenance',
    description: 'Statistical next-service prediction for one vehicle from its visit history.',
    input_schema: obj({ vehicleId: idSchema }, ['vehicleId']),
    parse: z.object({ vehicleId: ulidString }),
    path: (input: { vehicleId: string }) => `${API}/ai/predict/maintenance${qs({ vehicleId: input.vehicleId })}`,
  }),

  draft({
    name: 'draft_estimate',
    description:
      'Draft a new estimate (status draft). Prices are in halalas (SAR 1 = 100). Nothing is saved until the user confirms.',
    input_schema: obj(
      {
        jobCardId: idSchema,
        customerId: idSchema,
        customerName: { type: 'string' },
        vehicleId: idSchema,
        vehicleLabel: { type: 'string' },
        notes: { type: 'string' },
        lines: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              description: { type: 'string' },
              kind: { type: 'string', enum: ['part', 'labour'] },
              qty: { type: 'number' },
              unitPriceHalalas: { type: 'integer' },
              partSku: { type: 'string' },
            },
            required: ['description', 'kind', 'qty', 'unitPriceHalalas'],
            additionalProperties: false,
          },
        },
      },
      ['customerName', 'vehicleLabel', 'lines'],
    ),
    parse: estimateCreate,
    pathPattern: /^\/api\/v1\/estimates$/,
    build: (input: z.infer<typeof estimateCreate>) => {
      const subtotal = input.lines.reduce((sum, line) => sum + Math.round(line.qty * line.unitPriceHalalas), 0)
      return {
        method: 'POST',
        path: `${API}/estimates`,
        body: input,
        /* A readable line count and pre-tax subtotal for the confirm card;
         * the server recomputes every figure from the lines on save. */
        summary: `Draft estimate for ${input.customerName} (${input.vehicleLabel}): ${input.lines.length} line(s), ${sar(subtotal)} before VAT.`,
      }
    },
  }),
  draft({
    name: 'draft_appointment',
    description: 'Draft a new appointment. timeLabel is h:mm AM/PM and startMinute is minutes after midnight.',
    input_schema: obj(
      {
        scheduledDate: { type: 'string' },
        timeLabel: { type: 'string' },
        startMinute: { type: 'integer' },
        durationMins: { type: 'integer' },
        customerId: idSchema,
        customerName: { type: 'string' },
        vehicleId: idSchema,
        vehicleLabel: { type: 'string' },
        plate: { type: 'string' },
        plateOther: {
          type: 'boolean',
          description: 'True only when the plate is foreign, diplomatic, temporary or custom, so not a Saudi plate of 3 letters and 1 to 4 digits.',
        },
        serviceLabel: { type: 'string' },
        bay: { type: 'string' },
        technicianId: idSchema,
      },
      ['scheduledDate', 'timeLabel', 'startMinute', 'durationMins', 'customerName', 'vehicleLabel', 'plate', 'serviceLabel', 'bay'],
    ),
    parse: appointmentCreate,
    pathPattern: /^\/api\/v1\/appointments$/,
    build: (input: z.infer<typeof appointmentCreate>) => ({
      method: 'POST',
      path: `${API}/appointments`,
      body: input,
      summary: `Draft appointment: ${input.serviceLabel} for ${input.vehicleLabel} on ${input.scheduledDate} at ${input.timeLabel}, bay ${input.bay}.`,
    }),
  }),
  draft({
    name: 'draft_job_card',
    description: 'Draft a new job card for a vehicle: the vehicle id from the register, or the plate when it is not in it.',
    input_schema: obj(
      {
        customerId: idSchema,
        customerName: { type: 'string' },
        vehicleId: idSchema,
        vehiclePlate: { type: 'string' },
        vehicleLabel: { type: 'string' },
        service: { type: 'string' },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
        complaint: { type: 'string' },
      },
      ['customerName', 'vehicleLabel', 'service'],
    ),
    /* A draft may not choose where in the workflow a job starts. */
    parse: jobCardCreate
      .omit({ status: true, stage: true })
      .refine(jobNamesVehicle, { path: ['vehiclePlate'], message: JOB_VEHICLE_REQUIRED }),
    pathPattern: /^\/api\/v1\/jobs$/,
    build: (input: z.infer<typeof jobCardCreate>) => ({
      method: 'POST',
      path: `${API}/jobs`,
      body: input,
      summary: `Draft job card: ${input.service} for ${input.vehicleLabel} (${input.customerName}).`,
    }),
  }),
  draft({
    name: 'draft_requisition',
    description: 'Draft a purchase requisition (status draft) for parts. It still needs submitting and approval by people.',
    input_schema: obj(
      {
        requesterName: { type: 'string' },
        notes: { type: 'string' },
        lines: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              partSku: { type: 'string' },
              description: { type: 'string' },
              qty: { type: 'integer' },
              estUnitPriceHalalas: { type: 'integer' },
            },
            required: ['description', 'qty', 'estUnitPriceHalalas'],
            additionalProperties: false,
          },
        },
      },
      ['requesterName', 'lines'],
    ),
    parse: requisitionCreate,
    pathPattern: /^\/api\/v1\/procurement\/requisitions$/,
    build: (input: z.infer<typeof requisitionCreate>) => ({
      method: 'POST',
      path: `${API}/procurement/requisitions`,
      body: input,
      summary: `Draft requisition: ${input.lines.length} line(s) — ${input.lines.map((l) => `${l.qty} × ${l.description}`).join(', ')}.`,
    }),
  }),
  draft({
    name: 'draft_crm_task',
    description: 'Draft a follow-up task in the CRM.',
    input_schema: obj(
      {
        title: { type: 'string' },
        dueDate: { type: 'string', description: 'YYYY-MM-DD' },
        priority: { type: 'string', enum: ['low', 'medium', 'high', 'urgent'] },
      },
      ['title'],
    ),
    parse: crmTaskCreate.omit({ status: true }),
    pathPattern: /^\/api\/v1\/crm\/tasks$/,
    build: (input: z.infer<typeof crmTaskCreate>) => ({
      method: 'POST',
      path: `${API}/crm/tasks`,
      body: input,
      summary: `Draft CRM task: ${input.title}${input.dueDate ? ` (due ${input.dueDate})` : ''}.`,
    }),
  }),
  draft({
    name: 'draft_technician_assignment',
    description: 'Draft assigning a job card to a technician.',
    input_schema: obj({ jobCardId: idSchema, techId: idSchema }, ['jobCardId', 'techId']),
    parse: z.object({ jobCardId: ulidString }).merge(jobAssignBody),
    pathPattern: /^\/api\/v1\/jobs\/[0-9A-HJKMNP-TV-Z]{26}\/assign$/,
    build: (input: { jobCardId: string; techId: string }) => ({
      method: 'POST',
      path: `${API}/jobs/${input.jobCardId}/assign`,
      body: { techId: input.techId },
      summary: `Assign job card ${input.jobCardId} to technician ${input.techId}.`,
    }),
  }),
]

export const TOOL_BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]))

/** The tool definitions sent to the model. Deterministic order, so the prompt
 *  prefix is stable and cacheable. */
export function toolDefinitions(): BetaTool[] {
  return TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.input_schema,
  }))
}

/** True when a confirmed action may execute: a known draft tool, a path of
 *  that tool's own shape, and nothing on the forbidden list. */
export function mayExecute(toolName: string, method: string, path: string): boolean {
  const tool = TOOL_BY_NAME.get(toolName)
  if (!tool || tool.kind !== 'draft') return false
  if (!['POST', 'PUT', 'PATCH'].includes(method)) return false
  if (FORBIDDEN_PATH.test(path)) return false
  return tool.pathPattern.test(path)
}
