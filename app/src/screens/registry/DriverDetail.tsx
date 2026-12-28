import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { DetailPage, type DetailStat } from '@/components/shell/DetailPage'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { EmptyState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { isLive } from '@/data/repository'
import { useDelete, useRecord, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { DocumentVerificationPanel } from './DocumentVerificationPanel'
import { DriverStatusBadge, LicenceStateBadge } from './badges'
import { DriverFormModal } from './DriverForm'
import { derived, rowId } from './writes'

/** Driver 360 — the roster entry read on its own.
 *
 *  The screen is one record and the two documents that make it meaningful: the
 *  driving licence and, when the driver holds one, the residence permit. Each
 *  has its own expiry and its own state, because they expire on different
 *  days and a permit is not a licence.
 *
 *  The state beside a date is the server's own answer — computed on read from
 *  the recorded date and today's date, never stored, because a stored copy
 *  would be wrong by tomorrow. It says what the date on the record says. It
 *  does not say the document is genuine: checking a licence against the
 *  authority is a separate concern with its own boundary
 *  (`docs/gov-access/REGISTER.md`), and nothing on this screen claims it.
 *
 *  Both documents are for the staff who may change vehicles. The server sends
 *  them to nobody else, and the screen says so instead of showing blanks.
 *
 *  There is no sign-in, no password and no account here. This is a roster
 *  entry: it says who may drive what, and nothing more. */
type Driver = RowOf<'drivers'>

/** One document row in the table below the header. */
interface Document {
  id: string
  document: string
  number: string | null
  expiresOn: string | null
  state: string | null
  daysRemaining: number | null
}

export function DriverDetail() {
  const { t } = usePreferences()
  const { can } = useSession()
  const seesPapers = can('vehicles', 'e')
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const ref = params.get('id') ?? params.get('licence') ?? ''

  /* Fetched by id, falling back to a server search on the licence number for
   * `?licence=` links and fixture rows without an id — never `.find()` over
   * page 1 of the roster, where a driver past row 25 was "not found" after a
   * reload (DEF-002). Against the server a link that names none reads none: the first on file is
   * a record nobody chose (API-043). */
  const drivers = useRecord('drivers', ref, { naturalKey: (row) => row.licenceNumber ?? undefined, orFirst: !isLive })
  const driver = drivers.data as Driver | undefined
  const remove = useDelete('drivers')

  if (drivers.isLoading) return <DetailPage title={t('All Drivers')} loading />

  if (drivers.isError) {
    return (
      <DetailPage
        title={t('All Drivers')}
        back={{ to: '/drivers', label: 'Drivers' }}
        error={{ message: drivers.error?.message, onRetry: () => void drivers.refetch() }}
      />
    )
  }

  if (!driver) {
    return (
      <DetailPage
        title={t('All Drivers')}
        back={{ to: '/drivers', label: 'Drivers' }}
        notFound={{
          title: ref ? 'Driver not found' : 'No driver chosen',
          description: ref
            ? 'It may have been deleted, or the link is out of date.'
            : 'Open one from the list of drivers.',
          action: (
            <Link to="/drivers" className="font-action text-[13px] font-medium">
              {t('Drivers')}
            </Link>
          ),
        }}
      />
    )
  }

  const id = rowId(driver)

  const documents: Document[] = [
    {
      id: 'licence',
      document: 'Driving Licence',
      number: driver.licenceNumber,
      expiresOn: driver.licenceExpiresOn,
      state: driver.licenceState,
      daysRemaining: driver.licenceDaysRemaining,
    },
    ...(driver.iqamaNumber
      ? [
          {
            id: 'iqama',
            document: 'Residence Permit',
            number: driver.iqamaNumber,
            expiresOn: driver.iqamaExpiresOn,
            state: driver.iqamaState,
            daysRemaining: driver.iqamaDaysRemaining,
          },
        ]
      : []),
  ]

  const licenceSummary: DetailStat[] = [
    {
      label: 'Licence Expiry',
      value: (
        <span className="inline-flex items-center gap-2">
          <span dir="ltr" className="font-mono">
            {derived(driver.licenceExpiresOn)}
          </span>
          <LicenceStateBadge value={driver.licenceState} />
        </span>
      ),
      on: 'desktop',
    },
    {
      label: 'Days Left',
      value:
        driver.licenceDaysRemaining === null ? (
          derived(null)
        ) : (
          <span dir="ltr" className="font-mono">
            {driver.licenceDaysRemaining}
          </span>
        ),
      on: 'desktop',
    },
    {
      label: 'Licence Expiry',
      value: (
        <span dir="ltr" className="font-mono">
          {derived(driver.licenceExpiresOn)}
        </span>
      ),
      on: 'mobile',
    },
  ]

  const documentColumns: Column<Document>[] = [
    { header: 'Document', cell: (d) => d.document },
    { header: 'Number', cell: (d) => derived(d.number), code: true },
    { header: 'Expires On', cell: (d) => derived(d.expiresOn), code: true },
    { header: 'State', cell: (d) => <LicenceStateBadge value={d.state} /> },
  ]

  return (
    <>
      <DetailPage
        back={{ to: '/drivers', label: 'Drivers' }}
        title={driver.name}
        avatar={{ icon: 'IdCard' }}
        meta={[
          ...(seesPapers
            ? [{ icon: 'IdCard', label: 'Licence Number', value: derived(driver.licenceNumber), code: true }]
            : []),
          { icon: 'Car', label: 'Assigned Vehicle', value: derived(driver.vehicleLabel) },
          ...(driver.phone ? [{ icon: 'Phone', label: 'Phone', value: driver.phone, code: true }] : []),
        ]}
        status={<DriverStatusBadge value={driver.status} />}
        actions={
          can('vehicles', 'e') || can('vehicles', 'd') ? (
            <>
              {can('vehicles', 'e') ? (
                <Button variant="subtle" onClick={() => setEditing(true)}>
                  <Icon name="Pencil" size={14} />
                  {t('Edit')}
                </Button>
              ) : null}
              {can('vehicles', 'd') ? (
                <Button variant="subtle" onClick={() => setDeleting(true)}>
                  <Icon name="Trash2" size={14} />
                  {t('Delete')}
                </Button>
              ) : null}
            </>
          ) : undefined
        }
        summary={seesPapers ? licenceSummary : undefined}
        readOnly={
          seesPapers
            ? false
            : 'Read-only — your role can view this driver but not change it, or see the licence and residence permit.'
        }
        sections={seesPapers ? [
          {
            id: 'documents',
            title: 'Documents',
            icon: 'FileText',
            on: 'desktop',
            children: (
              <DataTable
                caption="Documents held for this driver"
                columns={documentColumns}
                rows={documents}
                rowKey={(d) => d.id}
                empty={
                  <EmptyState
                    icon="FileText"
                    title={t('No documents on record for this driver.')}
                  />
                }
              />
            ),
          },
          {
            /* What is known about the authenticity of those papers. The state
             * beside a date above says what the date says; this says whether
             * anybody has checked the document itself, and who. */
            id: 'verification',
            title: 'Document verification',
            icon: 'ShieldCheck',
            on: 'desktop',
            span: 'full',
            children: <DocumentVerificationPanel subjectKind="driver" subjectId={id} />,
          },
        ] : []}
      />

      {editing ? (
        <DriverFormModal open onClose={() => setEditing(false)} driver={driver} />
      ) : null}

      {deleting ? (
        <DeleteRecordModal
          open
          onClose={() => setDeleting(false)}
          kind="Driver"
          name={driver.name}
          consequences={
            <>
              <Consequence label="The vehicle keeps its record and returns to no assigned driver" />
              <Consequence label="The licence number is freed for another driver" />
            </>
          }
          onConfirm={async () => {
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            await remove.mutateAsync({ id })
            toast.show({ title: t('Driver deleted'), description: driver.name })
            navigate('/drivers')
          }}
        />
      ) : null}
    </>
  )
}
