import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal } from '@/components/ui/Modal'
import { parseSar } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, useCreate, queryKeys } from '@/data/useCollection'
import type { EmployeeRow, PayrollLineRow, PayrollRunRow } from '@/data/repository'
import { actionFailureMessage } from './api'

/** The two sheets on Payroll Management that write: add a line to a draft run,
 *  and create a draft run. Kept out of `PayrollManagement.tsx` so the screen
 *  file holds the layout and this one holds the forms. */

export function AddLine({ runId, onClose }: { runId: string; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('payrollLines')
  const employees = useCollection('employees', { sort: 'name:asc' })
  const empRows = (employees.data ?? []) as readonly EmployeeRow[]

  const [employeeId, setEmployeeId] = useState('')
  const [gross, setGross] = useState('')
  const [allowances, setAllowances] = useState('')
  const [deductions, setDeductions] = useState('')
  const [busy, setBusy] = useState(false)

  const grossHalalas = Math.round(parseSar(gross) * 100)
  const valid = Boolean(runId) && Boolean(employeeId) && gross.trim().length > 0 && grossHalalas >= 0

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      // The create body is the contract's `payrollLineCreate`: run, employee and
      // the raw halalas inputs `grossHalalas` / `allowancesHalalas` /
      // `deductionsHalalas`. The presented row exposes them as `grossPayHalalas`
      // etc., but the server reads the contract's names, so send those — the net
      // is computed server-side and never sent.
      const input = {
        payrollRunId: runId,
        employeeId,
        grossHalalas,
        ...(allowances.trim() ? { allowancesHalalas: Math.round(parseSar(allowances) * 100) } : {}),
        ...(deductions.trim() ? { deductionsHalalas: Math.round(parseSar(deductions) * 100) } : {}),
      }
      await create.mutateAsync({ input: input as unknown as Partial<PayrollLineRow> })
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollLines') })
      toast.show({ title: t('Line added') })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not add the line'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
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
      icon="UserPlus"
      title={t('Add payroll line')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Adding...' : 'Add line')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="line-emp" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Employee')}
        </label>
        <Select
          id="line-emp"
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
          <span className="text-[11px] text-muted">{t('No employees are loaded to line up.')}</span>
        ) : null}
      </div>

      {(
        [
          ['line-gross', 'Gross pay (SAR)', gross, setGross],
          ['line-allow', 'Allowances (SAR)', allowances, setAllowances],
          ['line-deduct', 'Deductions (SAR)', deductions, setDeductions],
        ] as const
      ).map(([id, label, value, set]) => (
        <div key={id} className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t(label)}
          </label>
          <Input
            id={id}
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={value}
            disabled={busy}
            onChange={(e) => set(e.target.value)}
            placeholder="0.00"
          />
        </div>
      ))}
      <p className="text-[11px] text-muted">
        {t('Net pay is computed on the server as gross + allowances − deductions.')}
      </p>
    </Modal>
  )
}

export function CreateRun({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('payrollRuns')

  const [period, setPeriod] = useState('')
  const [busy, setBusy] = useState(false)
  const valid = /^\d{4}-\d{2}$/.test(period)

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const row = await create.mutateAsync({ input: { period } as Partial<PayrollRunRow> })
      void client.invalidateQueries({ queryKey: queryKeys.all('payrollRuns') })
      toast.show({ title: t('Draft run created'), description: row.period })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not create the run'),
        description: actionFailureMessage(cause, t('Something went wrong. Nothing was saved.')),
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
      title={t('New payroll run')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Creating...' : 'Create draft')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="run-period" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Period (YYYY-MM)')}
        </label>
        <Input
          id="run-period"
          inputSize="md"
          dir="ltr"
          value={period}
          invalid={period.length > 0 && !valid}
          disabled={busy}
          onChange={(e) => setPeriod(e.target.value)}
          placeholder="2026-08"
        />
        {period.length > 0 && !valid ? (
          <span className="text-[11px] text-salis-orange-ink">{t('Use the calendar-month form YYYY-MM.')}</span>
        ) : null}
      </div>
    </Modal>
  )
}
