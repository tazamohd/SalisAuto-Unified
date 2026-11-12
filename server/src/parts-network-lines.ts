/** Parts Network part lines (`drizzle/0155_parts_network_lines.sql`).
 *
 *  A request asks for 1..N parts, a quotation prices the lines its member can
 *  supply, and an order carries the lines it bought. This module is the one
 *  place those lines are read and written; the writers (`writers.ts`), the
 *  registry's reads (`registry.ts`) and the accept route
 *  (`routes/parts-network.ts`) all go through it, inside the caller's own
 *  `withTenant` transaction, so RLS confines every line to the caller's
 *  organization exactly as it does the rows they belong to.
 *
 *  Each line takes its parent's `org_id` and `branch_id`, so it is visible to
 *  precisely the principals that can see the parent. The header columns the
 *  parent keeps (`partName`, `qty`, the quotation's `unitPriceHalalas`, …) are
 *  summaries of the lines, computed here from the contract's own rules
 *  (`partsNetworkRequestSummary`, `partsNetworkQuotationCoverage`) — the same
 *  functions the screens use to explain them.
 */
import { and, asc, eq, inArray, isNull } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  partsNetworkQuotationCoverage,
  partsNetworkRequestSummary,
  type PartsNetworkQuotationLineInput,
  type PartsNetworkRequestLineInput,
} from '@salis/contract'
import { partsNetworkOrderLines, partsNetworkQuotationLines, partsNetworkRequestLines } from './db/schema'
import type { Principal, Tx } from './db/tenant'
import { ruleViolated } from './http/errors'

export type RequestLine = typeof partsNetworkRequestLines.$inferSelect
export type QuotationLine = typeof partsNetworkQuotationLines.$inferSelect
export type OrderLine = typeof partsNetworkOrderLines.$inferSelect

/** The parent columns a line copies: its tenant and branch. */
interface Parent {
  id: string
  orgId: string
  branchId: string | null
}

function parentOf(row: Record<string, unknown>): Parent {
  return {
    id: String(row.id),
    orgId: String(row.orgId),
    branchId: typeof row.branchId === 'string' ? row.branchId : null,
  }
}

function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const row of rows) {
    const list = out.get(key(row)) ?? []
    list.push(row)
    out.set(key(row), list)
  }
  return out
}

/* ------------------------------------------------------------------ reads */

/** Each request's live lines, by `lineNo`. */
export async function requestLinesOf(tx: Tx, requestIds: readonly string[]): Promise<Map<string, RequestLine[]>> {
  if (requestIds.length === 0) return new Map()
  const rows = await tx
    .select()
    .from(partsNetworkRequestLines)
    .where(and(inArray(partsNetworkRequestLines.requestId, [...requestIds]), isNull(partsNetworkRequestLines.deletedAt)))
    .orderBy(asc(partsNetworkRequestLines.requestId), asc(partsNetworkRequestLines.lineNo))
  return groupBy(rows, (row) => row.requestId)
}

/** Each quotation's priced lines, in the order of the request lines they
 *  price. */
export async function quotationLinesOf(
  tx: Tx,
  quotationIds: readonly string[],
): Promise<Map<string, QuotationLine[]>> {
  if (quotationIds.length === 0) return new Map()
  const rows = await tx
    .select({ line: partsNetworkQuotationLines })
    .from(partsNetworkQuotationLines)
    .innerJoin(partsNetworkRequestLines, eq(partsNetworkRequestLines.id, partsNetworkQuotationLines.requestLineId))
    .where(
      and(inArray(partsNetworkQuotationLines.quotationId, [...quotationIds]), isNull(partsNetworkQuotationLines.deletedAt)),
    )
    .orderBy(asc(partsNetworkQuotationLines.quotationId), asc(partsNetworkRequestLines.lineNo))
  return groupBy(
    rows.map((row) => row.line),
    (line) => line.quotationId,
  )
}

/** Each order's lines, by `lineNo`. */
export async function orderLinesOf(tx: Tx, orderIds: readonly string[]): Promise<Map<string, OrderLine[]>> {
  if (orderIds.length === 0) return new Map()
  const rows = await tx
    .select()
    .from(partsNetworkOrderLines)
    .where(and(inArray(partsNetworkOrderLines.orderId, [...orderIds]), isNull(partsNetworkOrderLines.deletedAt)))
    .orderBy(asc(partsNetworkOrderLines.orderId), asc(partsNetworkOrderLines.lineNo))
  return groupBy(rows, (row) => row.orderId)
}

/* ---------------------------------------------------------- request lines */

/** The single-part fields a request edit may carry instead of `lines`. */
const SINGLE_PART_FIELDS = ['partSku', 'partName', 'partNumber', 'qty'] as const

export function editsSinglePart(input: Record<string, unknown>): boolean {
  return SINGLE_PART_FIELDS.some((key) => input[key] !== undefined)
}

/** The one line of a one-line request with a single-part edit laid over it.
 *  A request of several lines refuses the single-part form: which line would
 *  `qty: 3` mean? */
export function editedSingleLine(
  code: string,
  current: readonly RequestLine[],
  input: Record<string, unknown>,
): PartsNetworkRequestLineInput {
  const [only] = current
  if (!only || current.length !== 1) {
    throw ruleViolated(`Request ${code} asks for ${current.length} parts; edit them as part lines.`, 'lines')
  }
  const text = (key: 'partSku' | 'partNumber') =>
    input[key] !== undefined ? (input[key] as string) : (only[key] ?? undefined)
  const partSku = text('partSku')
  const partNumber = text('partNumber')
  return {
    partName: input.partName !== undefined ? String(input.partName) : only.partName,
    qty: input.qty !== undefined ? Number(input.qty) : only.qty,
    ...(partSku === undefined ? {} : { partSku }),
    ...(partNumber === undefined ? {} : { partNumber }),
    ...(only.notes == null ? {} : { notes: only.notes }),
  }
}

/** The request's header columns for these lines. */
export function requestHeaderOf(lines: readonly PartsNetworkRequestLineInput[]) {
  return partsNetworkRequestSummary(lines)
}

/** Replaces every line of a request. Only reached while the request has no
 *  quotation (the writer refuses otherwise), so no quotation or order line can
 *  name a line removed here — and the composite key would refuse it if one
 *  did. */
export async function replaceRequestLines(
  tx: Tx,
  principal: Principal,
  requestRow: Record<string, unknown>,
  lines: readonly PartsNetworkRequestLineInput[],
): Promise<void> {
  const parent = parentOf(requestRow)
  await tx.delete(partsNetworkRequestLines).where(eq(partsNetworkRequestLines.requestId, parent.id))
  await tx.insert(partsNetworkRequestLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: parent.orgId,
      branchId: parent.branchId,
      requestId: parent.id,
      lineNo: index + 1,
      partSku: line.partSku ?? null,
      partName: line.partName,
      partNumber: line.partNumber ?? null,
      qty: line.qty,
      notes: line.notes ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

/** Rewrites a one-line request's line in place, keeping its id. */
export async function updateSingleRequestLine(
  tx: Tx,
  principal: Principal,
  lineId: string,
  line: PartsNetworkRequestLineInput,
): Promise<void> {
  await tx
    .update(partsNetworkRequestLines)
    .set({
      partSku: line.partSku ?? null,
      partName: line.partName,
      partNumber: line.partNumber ?? null,
      qty: line.qty,
      updatedBy: principal.userId,
    })
    .where(eq(partsNetworkRequestLines.id, lineId))
}

/* -------------------------------------------------------- quotation lines */

/** A priced line, resolved against the request line it prices. */
export interface ResolvedQuotationLine {
  requestLineId: string
  unitPriceHalalas: number
  qtyAvailable: number
}

/** The single-price fields a quotation may carry instead of `lines`. */
export function editsSinglePrice(input: Record<string, unknown>): boolean {
  return input.unitPriceHalalas !== undefined || input.qtyAvailable !== undefined
}

/** The priced lines a quotation body names, checked against the request's own
 *  lines.
 *
 *  - `lines`: each must name one of *this* request's lines. A line id from
 *    another request — or another tenant, which RLS already hides — is the
 *    same refusal.
 *  - the single-price form, on create: the request must ask for exactly one
 *    part, which is the line priced; `qtyAvailable` defaults to 0, as the
 *    column always has.
 *  - the single-price form, on edit: the quotation must price exactly one
 *    line, which keeps whatever the body does not change. */
export function resolveQuotationLines(
  requestCode: string,
  requestLines: readonly RequestLine[],
  input: Record<string, unknown>,
  current: readonly QuotationLine[] | null,
): ResolvedQuotationLine[] {
  const known = new Set(requestLines.map((line) => line.id))
  const given = input.lines as readonly PartsNetworkQuotationLineInput[] | undefined
  if (given) {
    for (const line of given) {
      if (!known.has(line.requestLineId)) {
        throw ruleViolated(`That part line is not on request ${requestCode}.`, 'lines')
      }
    }
    return given.map((line) => ({ ...line }))
  }
  if (current) {
    const [only] = current
    if (!only || current.length !== 1) {
      throw ruleViolated(`This quotation prices ${current.length} part lines; reprice them as lines.`, 'lines')
    }
    return [
      {
        requestLineId: only.requestLineId,
        unitPriceHalalas:
          input.unitPriceHalalas !== undefined ? Number(input.unitPriceHalalas) : Number(only.unitPriceHalalas),
        qtyAvailable: input.qtyAvailable !== undefined ? Number(input.qtyAvailable) : only.qtyAvailable,
      },
    ]
  }
  const [only] = requestLines
  if (!only || requestLines.length !== 1) {
    throw ruleViolated(`Request ${requestCode} asks for ${requestLines.length} parts; price each part line.`, 'lines')
  }
  return [
    {
      requestLineId: only.id,
      unitPriceHalalas: Number(input.unitPriceHalalas ?? 0),
      qtyAvailable: Number(input.qtyAvailable ?? 0),
    },
  ]
}

/** The quotation's header columns for these priced lines: the first priced
 *  line's price (lowest request `lineNo`), the availability summed, and the
 *  total under the contract's quotation-total rule. */
export function quotationHeaderOf(
  requestLines: readonly RequestLine[],
  priced: readonly ResolvedQuotationLine[],
): { unitPriceHalalas: number; qtyAvailable: number; totalHalalas: number } {
  const coverage = partsNetworkQuotationCoverage(requestLines, priced)
  const first = coverage.lines.find((line) => line.state !== 'not_quoted')
  return {
    unitPriceHalalas: first?.unitPriceHalalas ?? 0,
    qtyAvailable: priced.reduce((sum, line) => sum + line.qtyAvailable, 0),
    totalHalalas: coverage.totalHalalas,
  }
}

/** Replaces every priced line of a quotation. Nothing references a quotation
 *  line (an order line names the request line), so a reprice is a rewrite. */
export async function replaceQuotationLines(
  tx: Tx,
  principal: Principal,
  quotationRow: Record<string, unknown>,
  priced: readonly ResolvedQuotationLine[],
): Promise<void> {
  const parent = parentOf(quotationRow)
  await tx.delete(partsNetworkQuotationLines).where(eq(partsNetworkQuotationLines.quotationId, parent.id))
  await tx.insert(partsNetworkQuotationLines).values(
    priced.map((line) => ({
      id: ulid(),
      orgId: parent.orgId,
      branchId: parent.branchId,
      quotationId: parent.id,
      requestLineId: line.requestLineId,
      unitPriceHalalas: line.unitPriceHalalas,
      qtyAvailable: line.qtyAvailable,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

/* ------------------------------------------------------------ order lines */

export interface NewOrderLine {
  requestLineId: string | null
  partName: string
  qty: number
  unitPriceHalalas: number
}

/** Writes an order's lines, each total `qty × unitPriceHalalas`. */
export async function insertOrderLines(
  tx: Tx,
  principal: Principal,
  orderRow: Record<string, unknown>,
  lines: readonly NewOrderLine[],
): Promise<void> {
  const parent = parentOf(orderRow)
  await tx.insert(partsNetworkOrderLines).values(
    lines.map((line, index) => ({
      id: ulid(),
      orgId: parent.orgId,
      branchId: parent.branchId,
      orderId: parent.id,
      requestLineId: line.requestLineId,
      lineNo: index + 1,
      partName: line.partName,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      totalHalalas: line.qty * line.unitPriceHalalas,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

/** Rewrites a one-line order's line from the order row's own columns. */
export async function syncSingleOrderLine(
  tx: Tx,
  principal: Principal,
  orderRow: Record<string, unknown>,
): Promise<void> {
  const current = (await orderLinesOf(tx, [String(orderRow.id)])).get(String(orderRow.id)) ?? []
  const line: NewOrderLine = {
    requestLineId: current[0]?.requestLineId ?? null,
    partName: String(orderRow.partName),
    qty: Number(orderRow.qty),
    unitPriceHalalas: Number(orderRow.unitPriceHalalas),
  }
  const [only] = current
  if (!only) {
    await insertOrderLines(tx, principal, orderRow, [line])
    return
  }
  await tx
    .update(partsNetworkOrderLines)
    .set({
      partName: line.partName,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      totalHalalas: line.qty * line.unitPriceHalalas,
      updatedBy: principal.userId,
    })
    .where(eq(partsNetworkOrderLines.id, only.id))
}
