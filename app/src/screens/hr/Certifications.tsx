import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useWholeCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { CertificateCategory, CertificateTypeRow, EmployeeCertificateRow } from '@contract'
import { rowId } from '../registry/writes'
import { ConnectApi } from './bits'
import { CertificateStateChip, DocumentMissingChip, Labelled, typeName, useReport } from './certification-parts'
import {
  openCertificateDocument,
  useAttachDocument,
  useCertificates,
  useCertificateTypes,
  useRecordCertificate,
  useRevokeCertificate,
  useSaveCertificateType,
} from './certifications-api'

/** Staff certificates, as HR records them: who holds what, what is running
 *  out, and the types with their validity, reminder time and training course.
 *
 *  Every certificate here is "recorded by HR"; no outside body is consulted. */

const FILTERS = [
  { value: 'all', label: 'All certificates' },
  { value: 'expiring', label: 'Expiring soon' },
  { value: 'expired', label: 'Expired' },
  { value: 'revoked', label: 'Revoked' },
] as const
type Filter = (typeof FILTERS)[number]['value']

const CATEGORY: Record<CertificateCategory, string> = {
  safety: 'Safety',
  technical: 'Technical',
  oem: 'Manufacturer',
  regulatory: 'Regulatory',
  other: 'Other',
}

const FILE_TYPES = 'application/pdf,image/png,image/jpeg,image/webp'

export function Certifications() {
  const { t } = usePreferences()
  const header = <PageHeader icon="Award" title={t('Certificates')} subtitle={t('Staff certificates, recorded by HR')} />
  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {isLive ? (
        <>
          <Records />
          <Types />
        </>
      ) : (
        <ConnectApi
          icon="Award"
          title="No certificates to show"
          description="Certificates are read from the API. None is shown rather than an invented one."
          collection="certifications/records"
        />
      )}
    </div>
  )
}

function Records() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const records = useCertificates()
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const [revoking, setRevoking] = useState<EmployeeCertificateRow | null>(null)
  const attach = useAttachDocument()
  const report = useReport()

  const rows = (records.data?.rows ?? []).filter((row) => filter === 'all' || row.state === filter)

  const actions = (row: EmployeeCertificateRow) => (
    <div className="flex flex-wrap items-center gap-2">
      {row.documentMissing ? <DocumentMissingChip /> : null}
      {row.documentId ? (
        <Button size="sm" variant="subtle" onClick={() => void report(() => openCertificateDocument(row._id), 'Document downloaded')}>
          <Icon name="Download" size={13} />
          {t('Download document')}
        </Button>
      ) : null}
      {row.state !== 'revoked' && !row.documentId && can('hr', 'c') && can('hr', 'e') ? (
        <label className="flex flex-col gap-1 text-xs text-muted">
          {t('Attach document')}
          <input
            type="file"
            aria-label={`${t('Attach document')} ${row.employeeName}`}
            accept={FILE_TYPES}
            className="max-w-[220px] text-xs"
            disabled={attach.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              void report(
                () => attach.mutateAsync({ certificateId: row._id, employeeId: row.employeeId, file }),
                'Document attached',
              )
            }}
          />
        </label>
      ) : null}
      {row.state !== 'revoked' && can('hr', 'e') ? (
        <Button size="sm" variant="subtle" onClick={() => setRevoking(row)}>
          <Icon name="CircleX" size={13} />
          {t('Revoke')}
        </Button>
      ) : null}
    </div>
  )

  const columns: Column<EmployeeCertificateRow>[] = [
    { header: 'Employee', cell: (row) => <span className="font-medium text-heading">{row.employeeName}</span> },
    { header: 'Certificate', cell: (row) => typeName(row, rtl) },
    { header: 'Certificate number', cell: (row) => <span dir="ltr">{row.certificateNumber ?? '—'}</span> },
    { header: 'Issued', cell: (row) => <span className="font-mono text-muted" dir="ltr">{row.issuedOn}</span> },
    { header: 'Expires', cell: (row) => <span className="font-mono text-muted" dir="ltr">{row.expiresOn ?? '—'}</span> },
    { header: 'Status', cell: (row) => <CertificateStateChip state={row.state} /> },
    { header: 'Actions', cell: actions },
  ]

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Labelled label="Show">
          <Select value={filter} onChange={(event) => setFilter(event.target.value as Filter)}>
            {FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {t(option.label)}
              </option>
            ))}
          </Select>
        </Labelled>
        {can('hr', 'c') ? (
          <Button onClick={() => setAdding(true)}>
            <Icon name="Plus" size={16} />
            {t('Record certificate')}
          </Button>
        ) : null}
      </div>
      {records.isError ? (
        <ErrorState description={records.error.message} onRetry={() => void records.refetch()} />
      ) : (
        <DataTable
          caption="Certificate records"
          columns={columns}
          rows={rows}
          rowKey={(row) => row._id}
          loading={records.isLoading}
          empty={<EmptyState icon="Award" title={t('No certificates to show')} />}
          mobileCard={(row) => (
            <>
              <MobileCardHeader title={row.employeeName} trailing={<CertificateStateChip state={row.state} />} />
              <MobileCardRow label={t('Certificate')} value={typeName(row, rtl)} />
              <MobileCardRow label={t('Issued')} value={row.issuedOn} />
              <MobileCardRow label={t('Expires')} value={row.expiresOn ?? '—'} />
              <div className="pt-2">{actions(row)}</div>
            </>
          )}
        />
      )}
      {adding ? <RecordModal onClose={() => setAdding(false)} /> : null}
      {revoking ? <RevokeModal row={revoking} onClose={() => setRevoking(null)} /> : null}
    </div>
  )
}

function RecordModal({ onClose }: { onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const types = useCertificateTypes()
  const employees = useWholeCollection('employees', { sort: 'name:asc' })
  const record = useRecordCertificate()
  const report = useReport()
  const [employeeId, setEmployeeId] = useState('')
  const [certificateTypeId, setTypeId] = useState('')
  const [issuedOn, setIssuedOn] = useState('')
  const [expiresOn, setExpiresOn] = useState('')
  const [number, setNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState<File | null>(null)

  const type = types.data?.rows.find((row) => row._id === certificateTypeId)
  const ready = employeeId && certificateTypeId && issuedOn && (!type?.requiresDocument || file)

  const save = async () => {
    const input = {
      employeeId,
      certificateTypeId,
      issuedOn,
      /* Left out, the server works it out from the type's validity. */
      ...(expiresOn ? { expiresOn } : {}),
      certificateNumber: number.trim() || null,
      notes: notes.trim() || null,
    }
    if (await report(() => record.mutateAsync({ input, file }), 'Certificate recorded')) onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Record certificate"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!ready || record.isPending} onClick={() => void save()}>{t('Save')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Labelled label="Employee">
          <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
            <option value="">{t('Select an employee')}</option>
            {(employees.data ?? []).map((employee) => (
              <option key={rowId(employee)} value={rowId(employee) ?? ''}>{employee.name}</option>
            ))}
          </Select>
        </Labelled>
        <Labelled label="Certificate type">
          <Select value={certificateTypeId} onChange={(event) => setTypeId(event.target.value)}>
            <option value="">{t('Select a type')}</option>
            {(types.data?.rows ?? []).filter((row) => row.active).map((row) => (
              <option key={row._id} value={row._id}>{rtl && row.nameAr ? row.nameAr : row.name}</option>
            ))}
          </Select>
        </Labelled>
        <Labelled label="Issue date">
          <Input type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} />
        </Labelled>
        <Labelled label="Expiry date (blank uses the type's validity)">
          <Input type="date" value={expiresOn} onChange={(event) => setExpiresOn(event.target.value)} />
        </Labelled>
        <Labelled label="Certificate number">
          <Input maxLength={60} value={number} onChange={(event) => setNumber(event.target.value)} />
        </Labelled>
        <Labelled label={type?.requiresDocument ? 'Document (required)' : 'Document (optional)'}>
          <input type="file" aria-label={t('Document')} accept={FILE_TYPES} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </Labelled>
        <Labelled label="Notes">
          <Textarea rows={2} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Labelled>
      </div>
    </Modal>
  )
}

function RevokeModal({ row, onClose }: { row: EmployeeCertificateRow; onClose: () => void }) {
  const { t } = usePreferences()
  const revoke = useRevokeCertificate()
  const report = useReport()
  const [reason, setReason] = useState('')
  const confirm = async () => {
    if (await report(() => revoke.mutateAsync({ certificateId: row._id, reason }), 'Certificate revoked')) onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Revoke certificate"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="destructive" disabled={!reason.trim() || revoke.isPending} onClick={() => void confirm()}>
            {t('Revoke')}
          </Button>
        </>
      }
    >
      <Labelled label="Reason">
        <Textarea rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </Labelled>
    </Modal>
  )
}

function Types() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const types = useCertificateTypes()
  const [editing, setEditing] = useState<CertificateTypeRow | 'new' | null>(null)
  const nameOf = (row: CertificateTypeRow) => (rtl && row.nameAr ? row.nameAr : row.name)
  const validity = (row: CertificateTypeRow) =>
    row.validityMonths ? `${row.validityMonths} ${t('months')}` : t('Does not expire')

  const edit = (row: CertificateTypeRow) =>
    can('hr', 'e') ? (
      <Button size="sm" variant="subtle" onClick={() => setEditing(row)}>
        <Icon name="Pencil" size={13} />
        {t('Edit')}
      </Button>
    ) : null

  const columns: Column<CertificateTypeRow>[] = [
    { header: 'Name', cell: (row) => <span className="font-medium text-heading">{nameOf(row)}</span> },
    { header: 'Category', cell: (row) => t(CATEGORY[row.category]) },
    { header: 'Validity', cell: validity },
    { header: 'Reminder', cell: (row) => `${row.reminderDays} ${t('days before')}` },
    { header: 'Training course', cell: (row) => <span dir="ltr">{row.issuedByCourseCode ?? '—'}</span> },
    { header: 'Status', cell: (row) => t(row.active ? 'Active' : 'Inactive') },
    { header: 'Actions', cell: edit },
  ]

  return (
    <Card padded className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 font-display text-base font-bold text-heading">{t('Certificate types')}</h2>
        {can('hr', 'c') ? (
          <Button variant="secondary" onClick={() => setEditing('new')}>
            <Icon name="Plus" size={16} />
            {t('Add type')}
          </Button>
        ) : null}
      </div>
      {types.isError ? (
        <ErrorState description={types.error.message} onRetry={() => void types.refetch()} />
      ) : (
        <DataTable
          caption="Certificate types"
          columns={columns}
          rows={types.data?.rows ?? []}
          rowKey={(row) => row._id}
          loading={types.isLoading}
          empty={<EmptyState icon="Award" title={t('No certificate types yet')} />}
          mobileCard={(row) => (
            <>
              <MobileCardHeader title={nameOf(row)} />
              <MobileCardRow label={t('Validity')} value={validity(row)} />
              <MobileCardRow label={t('Reminder')} value={`${row.reminderDays} ${t('days before')}`} />
              <div className="pt-2">{edit(row)}</div>
            </>
          )}
        />
      )}
      {editing ? <TypeModal type={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
    </Card>
  )
}

function TypeModal({ type, onClose }: { type: CertificateTypeRow | null; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const courses = useWholeCollection('trainingCourses')
  const save = useSaveCertificateType()
  const report = useReport()
  const [name, setName] = useState(type?.name ?? '')
  const [nameAr, setNameAr] = useState(type?.nameAr ?? '')
  const [issuingBody, setBody] = useState(type?.issuingBody ?? '')
  const [category, setCategory] = useState<CertificateCategory>(type?.category ?? 'other')
  const [validity, setValidity] = useState(type?.validityMonths ? String(type.validityMonths) : '')
  const [reminder, setReminder] = useState(String(type?.reminderDays ?? 30))
  const [course, setCourse] = useState(type?.issuedByCourseCode ?? '')
  const [requiresDocument, setRequires] = useState(type?.requiresDocument ?? false)
  const [active, setActive] = useState(type?.active ?? true)

  const submit = async () => {
    const input = {
      name: name.trim(),
      nameAr: nameAr.trim() || null,
      issuingBody: issuingBody.trim() || null,
      category,
      validityMonths: validity ? Number(validity) : null,
      reminderDays: reminder ? Number(reminder) : 30,
      issuedByCourseCode: course || null,
      requiresDocument,
      active,
    }
    if (await report(() => save.mutateAsync({ id: type?._id, input }), 'Certificate type saved')) onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={type ? 'Edit certificate type' : 'Add type'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!name.trim() || save.isPending} onClick={() => void submit()}>{t('Save')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Labelled label="Name">
          <Input maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
        </Labelled>
        <Labelled label="Name in Arabic">
          <Input dir="rtl" maxLength={200} value={nameAr} onChange={(event) => setNameAr(event.target.value)} />
        </Labelled>
        <Labelled label="Issuing body">
          <Input maxLength={160} value={issuingBody} onChange={(event) => setBody(event.target.value)} />
        </Labelled>
        <Labelled label="Category">
          <Select value={category} onChange={(event) => setCategory(event.target.value as CertificateCategory)}>
            {(Object.keys(CATEGORY) as CertificateCategory[]).map((value) => (
              <option key={value} value={value}>{t(CATEGORY[value])}</option>
            ))}
          </Select>
        </Labelled>
        <Labelled label="Validity in months (blank: does not expire)">
          <Input type="number" min={1} max={120} value={validity} onChange={(event) => setValidity(event.target.value)} />
        </Labelled>
        <Labelled label="Remind this many days before expiry">
          <Input type="number" min={0} max={365} value={reminder} onChange={(event) => setReminder(event.target.value)} />
        </Labelled>
        <Labelled label="Issued on completing this training course">
          <Select value={course} onChange={(event) => setCourse(event.target.value)}>
            <option value="">{t('No course')}</option>
            {(courses.data ?? []).map((row) => (
              <option key={row.code} value={row.code}>{rtl && row.titleAr ? row.titleAr : row.title}</option>
            ))}
          </Select>
        </Labelled>
        <label className="flex items-center gap-2 text-sm text-body">
          <input type="checkbox" checked={requiresDocument} onChange={(event) => setRequires(event.target.checked)} />
          {t('A document must be attached')}
        </label>
        <label className="flex items-center gap-2 text-sm text-body">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          {t('Active')}
        </label>
      </div>
    </Modal>
  )
}
