/** PR K: the queries behind the technician KPI series. Every one names the
 *  organization as well as running under the caller's RLS. Minutes only; no
 *  pay column is read. */
import { sql, type SQL } from 'drizzle-orm'
import {
  creditNoteLines,
  creditNotes,
  employees,
  invoiceLines,
  invoices,
  jobCards,
  staffSchedules,
  technicians,
  timeClockEntries,
} from '../../db/schema'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface Window {
  orgId: string
  timeZone: string
  from: string
  to: string
}

export interface DayMinutes {
  day: string
  minutes: number | string
}

export async function findTechnician(tx: Tx, orgId: string, where: { id: string } | { userId: string }) {
  const match = 'id' in where ? sql`${technicians.id} = ${where.id}` : sql`${technicians.userId} = ${where.userId}`
  const [row] = await rows<{ id: string; user_id: string | null }>(
    tx,
    sql`select ${technicians.id} as id, ${technicians.userId} as user_id
        from ${technicians}
        where ${technicians.orgId} = ${orgId} and ${match} and ${technicians.deletedAt} is null
        limit 1`,
  )
  return row
}

/** Whether the technician's login has an employee record, which is what a
 *  roster hangs off. */
export async function hasEmployeeRecord(tx: Tx, orgId: string, userId: string): Promise<boolean> {
  const found = await rows(
    tx,
    sql`select 1 from ${employees}
        where ${employees.orgId} = ${orgId} and ${employees.userId} = ${userId}
          and ${employees.deletedAt} is null
        limit 1`,
  )
  return found.length > 0
}

/** Closed punches, on the local day the shift started. An open shift has no
 *  `worked_minutes` yet and contributes nothing. */
export function clockedByDay(tx: Tx, w: Window, technicianId: string) {
  return rows<DayMinutes>(
    tx,
    sql`select p.day::text as day, sum(p.minutes)::bigint as minutes
        from (
          select (${timeClockEntries.clockInAt} at time zone ${w.timeZone})::date as day,
                 ${timeClockEntries.workedMinutes} as minutes
          from ${timeClockEntries}
          where ${timeClockEntries.orgId} = ${w.orgId}
            and ${timeClockEntries.technicianId} = ${technicianId}
            and ${timeClockEntries.deletedAt} is null
            and ${timeClockEntries.workedMinutes} is not null
        ) p
        where p.day between ${w.from}::date and ${w.to}::date
        group by p.day`,
  )
}

/** Published shifts only, through the login `employees` and `technicians`
 *  share. */
export function scheduledByDay(tx: Tx, w: Window, userId: string) {
  return rows<DayMinutes>(
    tx,
    sql`select ${staffSchedules.workDate}::text as day,
               sum(${staffSchedules.endMinute} - ${staffSchedules.startMinute})::bigint as minutes
        from ${staffSchedules}
        join ${employees}
          on ${employees.id} = ${staffSchedules.employeeId} and ${employees.orgId} = ${staffSchedules.orgId}
        where ${staffSchedules.orgId} = ${w.orgId}
          and ${employees.userId} = ${userId}
          and ${employees.deletedAt} is null
          and ${staffSchedules.deletedAt} is null
          and ${staffSchedules.published} = true
          and ${staffSchedules.workDate} between ${w.from}::date and ${w.to}::date
        group by ${staffSchedules.workDate}`,
  )
}

/** Labour lines (quantity in hours) on issued invoices of the job cards
 *  assigned to the technician, less the labour hours issued credit notes took
 *  back, both on the invoice's local issue day. Summed in thousandths of an
 *  hour and rounded to minutes once per day. */
export function billedByDay(tx: Tx, w: Window, technicianId: string) {
  const invoiceMatches = sql`${invoices.orgId} = ${w.orgId}
    and ${invoices.deletedAt} is null
    and ${invoices.issuedAt} is not null
    and ${invoices.status} not in ('draft', 'cancelled')
    and ${jobCards.assignedTechId} = ${technicianId}
    and ${jobCards.deletedAt} is null
    and ${invoiceLines.kind} = 'labour'
    and ${invoiceLines.deletedAt} is null`
  return rows<DayMinutes>(
    tx,
    sql`select b.day::text as day, div(sum(b.milli) * 60 + 500, 1000)::bigint as minutes
        from (
          select (${invoices.issuedAt} at time zone ${w.timeZone})::date as day,
                 (${invoiceLines.qty} * 1000)::bigint as milli
          from ${invoiceLines}
          join ${invoices}
            on ${invoices.id} = ${invoiceLines.invoiceId} and ${invoices.orgId} = ${invoiceLines.orgId}
          join ${jobCards}
            on ${jobCards.id} = ${invoices.jobCardId} and ${jobCards.orgId} = ${invoices.orgId}
          where ${invoiceMatches}
          union all
          select (${invoices.issuedAt} at time zone ${w.timeZone})::date as day,
                 -(${creditNoteLines.qty} * 1000)::bigint as milli
          from ${creditNoteLines}
          join ${creditNotes}
            on ${creditNotes.id} = ${creditNoteLines.creditNoteId} and ${creditNotes.orgId} = ${creditNoteLines.orgId}
          join ${invoiceLines}
            on ${invoiceLines.id} = ${creditNoteLines.invoiceLineId} and ${invoiceLines.orgId} = ${creditNoteLines.orgId}
          join ${invoices}
            on ${invoices.id} = ${invoiceLines.invoiceId} and ${invoices.orgId} = ${invoiceLines.orgId}
          join ${jobCards}
            on ${jobCards.id} = ${invoices.jobCardId} and ${jobCards.orgId} = ${invoices.orgId}
          where ${invoiceMatches}
            and ${creditNotes.status} = 'issued'
            and ${creditNotes.deletedAt} is null
            and ${creditNoteLines.deletedAt} is null
        ) b
        where b.day between ${w.from}::date and ${w.to}::date
        group by b.day`,
  )
}

/** Each live technician and their published shift minutes on one day (null
 *  when they have none). `userId` narrows to the caller's own record. */
export function shiftMinutesOn(tx: Tx, orgId: string, date: string, userId: string | null) {
  return rows<{ technician_id: string; minutes: number | string | null }>(
    tx,
    sql`select ${technicians.id} as technician_id,
               sum(${staffSchedules.endMinute} - ${staffSchedules.startMinute})::bigint as minutes
        from ${technicians}
        left join ${employees}
          on ${employees.userId} = ${technicians.userId} and ${employees.orgId} = ${technicians.orgId}
         and ${employees.deletedAt} is null
        left join ${staffSchedules}
          on ${staffSchedules.employeeId} = ${employees.id} and ${staffSchedules.orgId} = ${employees.orgId}
         and ${staffSchedules.deletedAt} is null
         and ${staffSchedules.published} = true
         and ${staffSchedules.workDate} = ${date}::date
        where ${technicians.orgId} = ${orgId}
          and ${technicians.deletedAt} is null
          ${userId === null ? sql`` : sql`and ${technicians.userId} = ${userId}`}
        group by ${technicians.id}`,
  )
}
