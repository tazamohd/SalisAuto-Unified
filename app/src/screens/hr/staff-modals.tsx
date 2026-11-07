import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { parseSar } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection, useCreate, queryKeys } from '@/data/useCollection'
import type { EmployeeRow } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { actionFailureMessage } from './api'
import { Pay, StatusPill } from './bits'

/** The two sheets the staff directory opens: an employee's record, and the
 *  form that adds one. Moved out of `StaffDirectory.tsx` when that screen was
 *  ported to the workshop-flow `Staff` boards, unchanged. */

type Dept = RowOf<'departments'>

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="flex-shrink-0 text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t(label)}
      </span>
      <span className="min-w-0 text-end text-[13px] text-heading">{children}</span>
    </div>
  )
}

export function EmployeeDetail({
  employee,
  department,
  onClose,
}: {
  employee: EmployeeRow
  department: string | null
  onClose: () => void
}) {
  return (
    <Modal
      open
      onClose={onClose}
      variant="data"
      icon="User"
      title={employee.name}
      meta={<StatusPill value={employee.status} />}
    >
      <div className="flex flex-col divide-y divide-border">
        <div className="pb-1">
          <Row label="Employee number">
            <span className="font-mono" dir="ltr">
              {employee.employeeNumber}
            </span>
          </Row>
          {employee.nameAr ? (
            <Row label="Name (Arabic)">
              <span dir="rtl">{employee.nameAr}</span>
            </Row>
          ) : null}
          <Row label="Title">{employee.title || '—'}</Row>
          <Row label="Department">{department || '—'}</Row>
          <Row label="Hire date">
            <span dir="ltr">{employee.hireDate || '—'}</span>
          </Row>
          <Row label="Salary">
            <Pay halalas={employee.salaryHalalas} className="font-bold" />
          </Row>
        </div>
      </div>
    </Modal>
  )
}

export function CreateEmployee({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('employees')
  const departments = useCollection('departments')

  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [salary, setSalary] = useState('')
  const [busy, setBusy] = useState(false)

  const deptRows = (departments.data ?? []) as Dept[]
  const salaryHalalas = Math.round(parseSar(salary) * 100)
  const valid = name.trim().length > 0 && salaryHalalas >= 0 && salary.trim().length > 0

  async function submit() {
    if (!valid) return
    setBusy(true)
    try {
      const row = await create.mutateAsync({
        input: {
          name: name.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(departmentId ? { departmentId } : {}),
          salaryHalalas,
        } as Partial<EmployeeRow>,
      })
      void client.invalidateQueries({ queryKey: queryKeys.all('employees') })
      toast.show({ title: t('Employee added'), description: row.name })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not add the employee'),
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
      title={t('Add employee')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!valid || busy}>
            {t(busy ? 'Adding...' : 'Add employee')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-name" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Name')}
        </label>
        <Input id="emp-name" inputSize="md" value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-title" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Job Title')}
        </label>
        <Input id="emp-title" inputSize="md" value={title} disabled={busy} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-dept" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Department')}
        </label>
        <Select
          id="emp-dept"
          value={departmentId}
          disabled={busy}
          onChange={(e) => setDepartmentId(e.target.value)}
          aria-label={t('Department')}
          className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">{t('Unassigned')}</option>
          {deptRows.map((d) => (
            <option key={d._id ?? d.name} value={d._id ?? ''}>
              {d.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="emp-salary" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
          {t('Monthly salary (SAR)')}
        </label>
        <Input
          id="emp-salary"
          inputSize="md"
          inputMode="decimal"
          dir="ltr"
          value={salary}
          disabled={busy}
          onChange={(e) => setSalary(e.target.value)}
          placeholder="0.00"
        />
      </div>
    </Modal>
  )
}
