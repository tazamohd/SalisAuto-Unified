import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCreate, useWholeCollection, queryKeys } from '@/data/useCollection'
import type { EmployeeRow, LeaveRequestRow } from '@/data/repository'
import { actionFailureMessage } from './api'

/** The form that submits a leave request (live audit, HR row: requests could be
 *  listed and decided but never *created* from any screen — the generic
 *  `POST /leave-requests` existed with no door to it).
 *
 *  The body is the contract's `leaveRequestCreate`: employee, type, the date
 *  range and the day count, with an optional reason. Days are counted from the
 *  dates (inclusive — a one-day leave starts and ends on the same date) rather
 *  than typed, so the three fields cannot disagree. The server sets the status
 *  to `submitted` and the decision stays with `hr:a` on the detail sheet.
 *  Creation is gated on `hr:c` in the opener, which the server re-checks. */

const LEAVE_TYPES = ['annual', 'sick', 'unpaid', 'other'] as const

/** Whole days from `start` to `end`, both ends counted; 0 when the range is
 *  empty or backwards. ISO `YYYY-MM-DD` parses as UTC midnight on both sides,
 *  so the difference is an exact multiple of a day — no DST arithmetic. */
export function leaveDaysInclusive(start: string, end: string): number {
  if (!start || !end) return 0
  const from = Date.parse(start)
  const to = Date.parse(end)
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return 0
  return Math.round((to - from) / 86_400_000) + 1
}

export function CreateLeaveRequest({ onClose }: { onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('leaveRequests')
  /* The whole staff list, not one 25-row page: this select is how HR files a
   * request for ANY employee, and a name past the server's default page size
   * would simply not be offered. */
  const employees = useWholeCollection('employees', { sort: 'name:asc' })
  const empRows = (employees.data ?? []) as readonly EmployeeRow[]

  const [employeeId, setEmployeeId] = useState('')
  const [type, setType] = useState<(typeof LEAVE_TYPES)[number]>('annual')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const days = leaveDaysInclusive(startDate, endDate)
  const backwards = Boolean(startDate) && Boolean(endDate) && days === 0
  const valid = Boolean(employeeId) && days >= 1

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const input = {
        employeeId,
        type,
        startDate,
        endDate,
        days,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }
      await create.mutateAsync({ input: input as unknown as Partial<LeaveRequestRow> })
      void client.invalidateQueries({ queryKey: queryKeys.all('leaveRequests') })
      toast.show({ title: t('Leave request submitted') })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not submit the request'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.'), rtl),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="CalendarPlus"
      title={t('New leave request')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Submitting...' : 'Submit request')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="leave-emp" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Employee')}
        </label>
        <Select
          id="leave-emp"
          value={employeeId}
          disabled={busy || empRows.length === 0}
          onChange={(e) => setEmployeeId(e.target.value)}
          aria-label={t('Employee')}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">{t('Select an employee')}</option>
          {empRows.map((e) => (
            <option key={e._id ?? e.employeeNumber} value={e._id ?? ''}>
              {e.employeeNumber} — {e.name}
            </option>
          ))}
        </Select>
        {empRows.length === 0 ? (
          <span className="text-[11px] text-muted">{t('No employees are loaded to request leave for.')}</span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="leave-type" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Leave type')}
        </label>
        <Select
          id="leave-type"
          value={type}
          disabled={busy}
          onChange={(e) => setType(e.target.value as (typeof LEAVE_TYPES)[number])}
          aria-label={t('Leave type')}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm capitalize transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
        >
          {LEAVE_TYPES.map((value) => (
            <option key={value} value={value}>
              {t(value)}
            </option>
          ))}
        </Select>
      </div>

      {(
        [
          ['leave-start', 'First day', startDate, setStartDate],
          ['leave-end', 'Last day', endDate, setEndDate],
        ] as const
      ).map(([id, label, value, set]) => (
        <div key={id} className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t(label)}
          </label>
          <Input
            id={id}
            inputSize="md"
            type="date"
            dir="ltr"
            value={value}
            disabled={busy}
            aria-invalid={backwards ? true : undefined}
            onChange={(e) => set(e.target.value)}
          />
        </div>
      ))}
      {backwards ? (
        <span className="text-[13px] font-medium text-orange-ink">
          {t('The leave ends before it starts. Swap the dates.')}
        </span>
      ) : days >= 1 ? (
        <p className="m-0 text-[12px] text-muted">
          <span dir="ltr">{days}</span> {t(days === 1 ? 'day' : 'days')}{' '}
          {t('— counted from the dates, both days included.')}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="leave-create-reason" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Reason')}
        </label>
        <Textarea
          id="leave-create-reason"
          rows={2}
          value={reason}
          disabled={busy}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('Optional')}
        />
      </div>
    </Modal>
  )
}
