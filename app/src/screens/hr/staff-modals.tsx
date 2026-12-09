import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { gosiNumber, phone as phoneShape, saudiIban, saudiNationalId } from '@contract'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Select'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
/* `toHalalas` parses the typed SAR amount as decimal text — `null` for text
 * that is not an amount, negative for `-500` or `(500)` — so the salary field
 * can say *why* it refuses instead of silently reading garbage as zero. */
import { toHalalas } from '@/screens/finance/money'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useCreate, queryKeys } from '@/data/useCollection'
import { can } from '@/data/rbac'
import { listStaff } from '@/screens/admin/api'
import { isLive } from '@/data/repository'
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
  const { t } = usePreferences()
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
          {/* KSA HR master data (audit H7). Latin-digit identifiers are pinned
            * LTR and monospaced so the bidi algorithm cannot reorder them in
            * Arabic. The IBAN arrives null both when unrecorded and when the
            * `Bank account details` rule redacts it for this role; either way
            * there is nothing to show but the dash. */}
          <Row label="Phone">
            {employee.phone ? <span className="font-mono" dir="ltr">{employee.phone}</span> : '—'}
          </Row>
          <Row label="Nationality">{employee.nationality || '—'}</Row>
          <Row label="National ID / Iqama">
            {employee.nationalId ? <span className="font-mono" dir="ltr">{employee.nationalId}</span> : '—'}
          </Row>
          <Row label="GOSI number">
            {employee.gosiNumber ? <span className="font-mono" dir="ltr">{employee.gosiNumber}</span> : '—'}
          </Row>
          <Row label="IBAN (WPS)">
            {employee.iban ? <span className="font-mono" dir="ltr">{employee.iban}</span> : '—'}
          </Row>
          <Row label="Salary">
            <Pay halalas={employee.salaryHalalas} className="font-bold" />
          </Row>
          {/* BLK-013 pack U: whether this record is tied to a login. The link
            * is what lets technician clock punches reach the timesheet view,
            * so its absence is worth a word, not a silent dash. */}
          <Row label="Login account">
            {employee.userId ? t('Linked') : t('Not linked')}
          </Row>
        </div>
      </div>
    </Modal>
  )
}

/** One labelled control of the add-employee form, with its inline error. The
 *  error is wired through `aria-describedby` and shown in orange ink — this
 *  palette has no red, and colour is never the only signal (the wording is). */
function CreateField({
  id,
  label,
  value,
  onChange,
  disabled,
  error,
  ltr,
  type,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (next: string) => void
  disabled: boolean
  error?: string | null
  ltr?: boolean
  type?: string
  placeholder?: string
}) {
  const { t } = usePreferences()
  const messageId = `${id}-message`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
        {t(label)}
      </label>
      <Input
        id={id}
        inputSize="md"
        type={type}
        dir={ltr ? 'ltr' : undefined}
        className={ltr ? 'font-mono' : undefined}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <span id={messageId} className="text-[13px] font-medium text-orange-ink">
          {t(error)}
        </span>
      ) : null}
    </div>
  )
}

export function CreateEmployee({ onClose }: { onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('employees')
  const departments = useCollection('departments')
  const { role } = useSession()

  /* The login picker (live audit, HR row: `employees.userId` existed in the
   * contract and the presenter, but no screen ever set it, so the directory
   * never linked to accounts and clock punches stayed unattributed). The org's
   * accounts come from `GET /admin/staff`, which is gated on `admin:v` — a
   * role without it (hr among them today) simply does not see the picker;
   * guessing a ULID into a text field would be worse than omitting it. */
  const mayPickAccount = isLive && can('admin', 'v', role)
  const accounts = useQuery({ queryKey: ['admin', 'staff', 'employee-link'], queryFn: listStaff, enabled: mayPickAccount })

  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [salary, setSalary] = useState('')
  /* KSA HR master data (audit H7). Optional on the form — a record can be
   * completed later — but validated against the same contract shapes the
   * server enforces, so nothing is refused only after the round trip. */
  const [nationality, setNationality] = useState('')
  const [nationalId, setNationalId] = useState('')
  const [gosi, setGosi] = useState('')
  const [iban, setIban] = useState('')
  const [phone, setPhone] = useState('')
  const [hireDate, setHireDate] = useState('')
  const [userId, setUserId] = useState('')
  const [busy, setBusy] = useState(false)

  const deptRows = (departments.data ?? []) as Dept[]
  /* Audit M7: a negative or unreadable salary used to only disable the
   * button, silently (and unreadable text parsed as zero). The reason now
   * sits under the field, like every other inline error on this form. */
  const salaryHalalas = toHalalas(salary)
  const salaryError =
    salary.trim() && (salaryHalalas === null || salaryHalalas < 0)
      ? 'Enter a monthly salary of zero or more, like 4500.00.'
      : null
  const idError =
    nationalId.trim() && !saudiNationalId.safeParse(nationalId.trim()).success
      ? 'Enter the 10-digit national ID or Iqama number, starting with 1 or 2.'
      : null
  const gosiError =
    gosi.trim() && !gosiNumber.safeParse(gosi.trim()).success
      ? 'Enter the GOSI subscriber number, digits only.'
      : null
  const ibanError =
    iban.trim() && !saudiIban.safeParse(iban.trim()).success
      ? 'Enter a Saudi IBAN: SA followed by 22 digits or letters.'
      : null
  const phoneError =
    phone.trim() && !phoneShape.safeParse(phone.trim()).success
      ? 'Enter a valid phone number.'
      : null
  const valid =
    name.trim().length > 0 &&
    salary.trim().length > 0 &&
    salaryHalalas !== null &&
    salaryHalalas >= 0 &&
    !idError &&
    !gosiError &&
    !ibanError &&
    !phoneError

  async function submit() {
    if (!valid || salaryHalalas === null) return
    setBusy(true)
    try {
      const row = await create.mutateAsync({
        input: {
          name: name.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(departmentId ? { departmentId } : {}),
          salaryHalalas,
          ...(nationality.trim() ? { nationality: nationality.trim() } : {}),
          ...(nationalId.trim() ? { nationalId: nationalId.trim() } : {}),
          ...(gosi.trim() ? { gosiNumber: gosi.trim() } : {}),
          /* Normalised the way the contract will: no spaces, upper case. */
          ...(iban.trim() ? { iban: iban.replace(/\s/g, '').toUpperCase() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(hireDate ? { hireDate } : {}),
          ...(userId ? { userId } : {}),
        } as Partial<EmployeeRow>,
      })
      void client.invalidateQueries({ queryKey: queryKeys.all('employees') })
      toast.show({ title: t('Employee added'), description: row.name })
      onClose()
    } catch (cause) {
      toast.show({
        title: t('Could not add the employee'),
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
          aria-invalid={salaryError ? true : undefined}
          aria-describedby={salaryError ? 'emp-salary-message' : undefined}
          onChange={(e) => setSalary(e.target.value)}
          placeholder="0.00"
        />
        {salaryError ? (
          <span id="emp-salary-message" className="text-[13px] font-medium text-orange-ink">
            {t(salaryError)}
          </span>
        ) : null}
      </div>
      {/* KSA HR master data (audit H7) — what Nitaqat, GOSI and WPS payroll
        * need on file. Optional here; validated against the contract shapes. */}
      <CreateField id="emp-hire-date" label="Hire date" type="date" ltr value={hireDate} onChange={setHireDate} disabled={busy} />
      <CreateField id="emp-phone" label="Phone" ltr value={phone} onChange={setPhone} disabled={busy} error={phoneError} placeholder="+966 5x xxx xxxx" />
      <CreateField id="emp-nationality" label="Nationality" value={nationality} onChange={setNationality} disabled={busy} />
      <CreateField id="emp-national-id" label="National ID / Iqama" ltr value={nationalId} onChange={setNationalId} disabled={busy} error={idError} placeholder="1xxxxxxxxx" />
      <CreateField id="emp-gosi" label="GOSI number" ltr value={gosi} onChange={setGosi} disabled={busy} error={gosiError} />
      <CreateField id="emp-iban" label="IBAN (WPS)" ltr value={iban} onChange={setIban} disabled={busy} error={ibanError} placeholder="SAxx xxxx xxxx xxxx xxxx xxxx" />
      {mayPickAccount ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="emp-user" className="text-[11px] font-semibold uppercase tracking-[.04em] text-muted">
            {t('Login account')}
          </label>
          <Select
            id="emp-user"
            value={userId}
            disabled={busy || accounts.isLoading || Boolean(accounts.isError)}
            onChange={(e) => setUserId(e.target.value)}
            aria-label={t('Login account')}
            className="h-11 w-full bg-inset px-3.5 font-action text-sm transition-all duration-200 focus:bg-card disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="">{t('No login account')}</option>
            {(accounts.data ?? []).map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} — {user.email}
              </option>
            ))}
          </Select>
          <span className="text-[11px] text-muted">
            {accounts.isError
              ? t('The accounts list could not be loaded. The employee can be added without a login and linked later.')
              : t('Optional. Linking the login attributes technician clock punches to this employee.')}
          </span>
        </div>
      ) : null}
    </Modal>
  )
}
