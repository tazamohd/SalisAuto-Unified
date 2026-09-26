import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { mobilityReports } from '@/data/repository'
import { RepositoryError, useCollection, useCreate, useUpdate } from '@/data/useCollection'
import type { TowProviderRow } from '@/data/mobility-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { NoWritesNotice, asPatch, rowId, serverFieldError } from '../registry/writes'
import { Pill } from '../mobility/shared'
import { TOWING_SUMMARY_KEY, TOW_REQUEST_QUERY, TowRequestModal, TowRequestsTable, TowingFigures } from './TowingShared'

/** Towing Services (BLK-013 wave 2, pack AD).
 *
 *  Was an honest `GapCard`. It is now the recovery-job register — the same
 *  `towRequests` collection Towing Assistance works from — together with the
 *  directory of partner tow operators (`towProviders`, `/towing/providers`).
 *  The directory records who to call and where they cover; it records no
 *  rate and no response time, so neither is shown. An operator is made
 *  inactive rather than deleted, so past tows keep their operator. */
export function TowingServices() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [creating, setCreating] = useState(false)
  const [addingProvider, setAddingProvider] = useState(false)
  const [editing, setEditing] = useState<TowProviderRow | null>(null)
  const providers = useCollection('towProviders', { pageSize: 200, sort: 'name:asc' })
  const requests = useCollection('towRequests', TOW_REQUEST_QUERY)
  const summary = useQuery({
    queryKey: TOWING_SUMMARY_KEY,
    queryFn: () => mobilityReports!.towingSummary(),
    enabled: mobilityReports !== null,
  })
  const update = useUpdate('towProviders')
  const toast = useToast()
  const mayCreate = can('appointments', 'c')
  const mayEdit = can('appointments', 'e')

  const toggle = async (row: TowProviderRow) => {
    const id = rowId(row)
    if (!id) return
    try {
      await update.mutateAsync({ id, patch: { active: !row.active } })
      toast.show({ title: t(row.active ? 'Operator deactivated' : 'Operator reactivated'), description: row.name })
    } catch (cause) {
      toast.show({
        title: t('Could not update the operator'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const columns: Column<TowProviderRow>[] = [
    { header: 'Operator', cell: (r) => r.name },
    {
      header: 'Phone',
      cell: (r) => (r.phone ? <span dir="ltr">{r.phone}</span> : <span className="text-muted">—</span>),
    },
    { header: 'Service Area', cell: (r) => r.serviceArea ?? <span className="text-muted">—</span> },
    {
      header: 'Status',
      cell: (r) => <Pill tone={r.active ? 'blue' : 'neutral'}>{t(r.active ? 'Active' : 'Inactive')}</Pill>,
    },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: TowProviderRow) => (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.name}`}>
                  <Icon name="Pencil" size={13} />
                  {t('Edit')}
                </Button>
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => void toggle(r)}
                  aria-label={`${t(r.active ? 'Deactivate' : 'Reactivate')}: ${r.name}`}
                >
                  {t(r.active ? 'Deactivate' : 'Reactivate')}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ]

  const directory = providers.isError ? (
    <Card className="p-6">
      <ErrorState description={providers.error?.message} onRetry={() => void providers.refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Tow operators"
      columns={columns}
      rows={providers.data ?? []}
      rowKey={(r, index) => rowId(r) ?? `${r.name}-${index}`}
      loading={providers.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.name} trailing={<Pill tone={r.active ? 'blue' : 'neutral'}>{t(r.active ? 'Active' : 'Inactive')}</Pill>} />
          <MobileCardRow label={t('Phone')} value={r.phone ?? '—'} />
          <MobileCardRow label={t('Service Area')} value={r.serviceArea ?? '—'} />
        </>
      )}
      empty={<EmptyState icon="Truck" title={t('No tow operators')} description={t('Add the operators the workshop calls, so a request can be dispatched.')} />}
    />
  )

  const actions = mayCreate ? (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="md" variant="subtle" onClick={() => setAddingProvider(true)}>
        <Icon name="Plus" size={16} />
        {t('Add Operator')}
      </Button>
      <Button size="md" onClick={() => setCreating(true)}>
        <Icon name="Plus" size={16} />
        {t('Request Tow')}
      </Button>
    </div>
  ) : null

  const modals = (
    <>
      {creating ? <TowRequestModal open onClose={() => setCreating(false)} /> : null}
      {addingProvider ? <ProviderFormModal open onClose={() => setAddingProvider(false)} /> : null}
      {editing ? <ProviderFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
    </>
  )
  const heading = (title: string) => <h2 className="m-0 font-display text-[16px] font-bold text-heading">{t(title)}</h2>

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Truck" title={t('Towing Services')} subtitle={t('Recovery jobs and partner tow operators')} />
        {actions}
        {modals}
        <TowingFigures variant="services" summary={summary} />
        {heading('Tow Requests')}
        <TowRequestsTable requests={requests} />
        {heading('Tow Operators')}
        {directory}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="Truck" title={t('Towing Services')} subtitle={t('Recovery jobs and partner tow operators')} />
        {actions}
      </div>
      {modals}
      <TowingFigures variant="services" summary={summary} />
      {heading('Tow Requests')}
      <TowRequestsTable requests={requests} />
      {heading('Tow Operators')}
      {directory}
    </div>
  )
}

/* ------------------------------------------------------------ operator form */

const providerForm = z
  .object({ name: z.string(), phone: z.string(), serviceArea: z.string(), notes: z.string() })
  .superRefine((v, ctx) => {
    if (!v.name.trim()) ctx.addIssue({ code: 'custom', path: ['name'], message: 'Name the operator' })
  })

function ProviderFormModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: TowProviderRow
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const create = useCreate('towProviders')
  const update = useUpdate('towProviders')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: providerForm,
    initial: {
      name: existingRecord?.name ?? '',
      phone: existingRecord?.phone ?? '',
      serviceArea: existingRecord?.serviceArea ?? '',
      notes: existingRecord?.notes ?? '',
    },
    async onSubmit(v) {
      const body: Record<string, unknown> = { name: v.name.trim() }
      for (const key of ['phone', 'serviceArea', 'notes'] as const) {
        if (v[key].trim() || editing) body[key] = v[key].trim()
      }
      try {
        if (existingRecord) {
          const id = rowId(existingRecord)
          if (!id) throw new Error(t('This record has no id, so it cannot be saved.'))
          await update.mutateAsync({ id, patch: asPatch<TowProviderRow>(body) })
        } else {
          await create.mutateAsync({ input: asPatch<TowProviderRow>({ ...body, active: true }) })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      toast.show({ title: t(editing ? 'Operator updated' : 'Operator added'), description: v.name.trim() })
      onClose()
    },
  })
  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)
  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={() => void close()}
      variant="crud"
      icon={editing ? 'Pencil' : 'Truck'}
      title={t(editing ? 'Edit Operator' : 'Add Operator')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Operator')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="name" label="Operator" required />
        <Field name="phone" label="Phone" />
        <Field name="serviceArea" label="Service Area" placeholder={t('Riyadh north, Qassim road')} />
        <Field name="notes" label="Notes" kind="textarea" />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Add Operator')}
        </button>
      </Form>
    </Modal>
  )
}
