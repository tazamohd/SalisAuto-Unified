import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, useUnsavedChangesGuard, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import { RepositoryError, useCreate, useUpdate } from '@/data/useCollection'
import type { OemState, OemSubscriptionRow } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Halalas, LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { DecisionNote, NumberSettingForm, formatHalalas, halalasToSarInput, sarInputToHalalas } from '../compliance/shared'
import { NoWritesNotice, serverFieldError } from '../registry/writes'
import { OPS_KEY, OpsPage, Pill, localDate, useRefreshOps, type Tone } from './shared'

/** OEM Software Subscriptions (BLK-013 wave 2, pack AC, feature-map 040). Was
 *  the kit's all-zero tiles.
 *
 *  The manufacturer diagnostic tools the workshop already records
 *  (`oemTools`, shown on OEM Integrations), with the licence facts a person
 *  reads off each subscription: seats, seats in use, annual cost and expiry.
 *  Each is optional — a subscription with no cost recorded adds nothing to the
 *  annual total and is counted as unrecorded, never as free. Totals come from
 *  `GET /integrations/oem-tools/summary`.
 *
 *  "Expiring soon" needs the organization's notice window, decision D-101;
 *  until it is set subscriptions show active or expired only, and whoever
 *  holds `settings:e` can set it here. */

const STATE: Record<OemState, { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'blue' },
  expiring_soon: { label: 'Expiring Soon', tone: 'orange' },
  expired: { label: 'Expired', tone: 'navy' },
  no_expiry_recorded: { label: 'No Expiry Recorded', tone: 'neutral' },
}

export function OemSoftwareSubscriptions() {
  const { t } = usePreferences()
  const { can } = useSession()
  const today = localDate()
  const [editing, setEditing] = useState<OemSubscriptionRow | null>(null)
  const [creating, setCreating] = useState(false)
  const summary = useQuery({
    queryKey: [OPS_KEY, 'oem-summary', today],
    queryFn: () => workshopOps!.oemSummary(today),
    enabled: workshopOps !== null,
  })
  const mayEdit = can('settings', 'e')
  const mayCreate = can('settings', 'c')

  const columns: Column<OemSubscriptionRow>[] = [
    {
      header: 'Manufacturer',
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-semibold">{r.brand}</span>
          <span className="text-[12px] text-muted">{r.tool}</span>
        </span>
      ),
    },
    { header: 'Licence', cell: (r) => r.licence ?? <span className="text-muted">—</span> },
    {
      header: 'Seats',
      cell: (r) =>
        r.seats === null ? (
          <span className="text-muted">{t('Not recorded')}</span>
        ) : (
          <span dir="ltr">
            {r.seatsInUse ?? '—'} / {r.seats}
          </span>
        ),
    },
    { header: 'Annual Cost', cell: (r) => (r.annualCostHalalas === null ? <span className="text-muted">{t('Not recorded')}</span> : <Halalas value={r.annualCostHalalas} />) },
    { header: 'Renews', cell: (r) => (r.expiresOn ? <span dir="ltr">{r.expiresOn}</span> : <span className="text-muted">—</span>) },
    { header: 'Status', cell: (r) => <Pill tone={STATE[r.state].tone}>{t(STATE[r.state].label)}</Pill> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: OemSubscriptionRow) => (
              <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.brand} ${r.tool}`}>
                <Icon name="Pencil" size={13} />
                {t('Edit')}
              </Button>
            ),
          },
        ]
      : []),
  ]

  const action = mayCreate && workshopOps !== null ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('Add Subscription')}
    </Button>
  ) : null

  if (workshopOps === null) {
    return (
      <OpsPage icon="KeyRound" title="OEM Software Subscriptions" subtitle="Manufacturer diagnostic licences and renewal dates">
        <LiveOnlyNotice endpoint="integrations/oem-tools/summary" />
      </OpsPage>
    )
  }
  const data = summary.data
  return (
    <OpsPage icon="KeyRound" title="OEM Software Subscriptions" subtitle="Manufacturer diagnostic licences and renewal dates" action={action}>
      {editing ? <SubscriptionModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
      {creating ? <SubscriptionModal open onClose={() => setCreating(false)} /> : null}
      {summary.isError ? (
        <Card className="p-6">
          <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Subscriptions', value: data.totals.active, caption: `${data.totals.subscriptions} ${t('recorded')}`, highlight: true },
                {
                  label: 'Expiring Soon',
                  value: data.totals.expiringSoon ?? '—',
                  caption: data.totals.expiringSoon === null ? 'Not configured' : `${t('Within')} ${data.noticeDays.value} ${t('days')}`,
                  tone: 'warning',
                },
                {
                  label: 'Seats In Use',
                  value: data.totals.subscriptionsWithSeats ? `${data.totals.seatsInUse} / ${data.totals.seats}` : '—',
                  caption: `${data.totals.subscriptionsWithSeats} ${t('with seats recorded')}`,
                  tone: 'info',
                },
                {
                  label: 'Annual Cost',
                  value: formatHalalas(data.totals.annualCostHalalas),
                  caption: `${data.totals.subscriptionsWithCost} ${t('with a cost recorded')}`,
                },
              ]}
            />
          ) : null}
          {data && !data.noticeDays.configured ? (
            <DecisionNote decision={data.noticeDays.decision}>
              {t('How many days before expiry a subscription counts as expiring soon has not been decided, so subscriptions show active or expired only.')}
            </DecisionNote>
          ) : null}
          {data && mayEdit ? (
            <NumberSettingForm
              settingKey="oem.renewalNoticeDays"
              label="Renewal notice (days)"
              current={typeof data.noticeDays.value === 'number' ? data.noticeDays.value : null}
              min={1}
              max={365}
              refresh={[[OPS_KEY]]}
            />
          ) : null}
          <SourceNote>
            {t('Seats, cost and expiry are what each subscription records; the annual cost adds only the subscriptions with a cost recorded.')}
          </SourceNote>
          <DataTable
            caption="Licences"
            columns={columns}
            rows={data?.rows ?? []}
            loading={summary.isLoading}
            rowKey={(r) => r.id}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.brand} trailing={<Pill tone={STATE[r.state].tone}>{t(STATE[r.state].label)}</Pill>} />
                <MobileCardRow label={t('Product')} value={r.tool} />
                <MobileCardRow label={t('Renews')} value={r.expiresOn ?? '—'} />
              </>
            )}
            empty={<EmptyState icon="KeyRound" title={t('No OEM subscriptions recorded')} />}
          />
        </>
      )}
    </OpsPage>
  )
}

const subscriptionForm = z
  .object({
    brand: z.string(),
    tool: z.string(),
    licence: z.string(),
    expiresOn: z.string(),
    seats: z.string(),
    seatsInUse: z.string(),
    annualCost: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!v.brand.trim()) ctx.addIssue({ code: 'custom', path: ['brand'], message: 'Enter the manufacturer' })
    if (!v.tool.trim()) ctx.addIssue({ code: 'custom', path: ['tool'], message: 'Enter the product' })
    for (const key of ['seats', 'seatsInUse'] as const) {
      const value = v[key].trim()
      if (value && !/^\d{1,6}$/.test(value)) ctx.addIssue({ code: 'custom', path: [key], message: 'Enter a whole number' })
    }
    if (v.annualCost.trim() && sarInputToHalalas(v.annualCost) === null) {
      ctx.addIssue({ code: 'custom', path: ['annualCost'], message: 'Enter an amount in SAR, such as 12500.00' })
    }
    if (v.expiresOn.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(v.expiresOn.trim())) {
      ctx.addIssue({ code: 'custom', path: ['expiresOn'], message: 'Use YYYY-MM-DD' })
    }
  })

function SubscriptionModal({
  open,
  onClose,
  existingRecord,
}: {
  open: boolean
  onClose: () => void
  existingRecord?: OemSubscriptionRow
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const refresh = useRefreshOps()
  const create = useCreate('oemTools')
  const update = useUpdate('oemTools')
  const editing = Boolean(existingRecord)

  const form = useZodForm({
    schema: subscriptionForm,
    initial: {
      brand: existingRecord?.brand ?? '',
      tool: existingRecord?.tool ?? '',
      licence: existingRecord?.licence ?? '',
      expiresOn: existingRecord?.expiresOn ?? '',
      seats: existingRecord?.seats == null ? '' : String(existingRecord.seats),
      seatsInUse: existingRecord?.seatsInUse == null ? '' : String(existingRecord.seatsInUse),
      annualCost: halalasToSarInput(existingRecord?.annualCostHalalas ?? null),
    },
    async onSubmit(values) {
      const whole = (s: string) => (s.trim() ? Number(s.trim()) : null)
      const body: Record<string, unknown> = {
        brand: values.brand.trim(),
        tool: values.tool.trim(),
        licence: values.licence.trim() || undefined,
        expiresOn: values.expiresOn.trim() || (editing ? null : undefined),
        seats: whole(values.seats) ?? (editing ? null : undefined),
        seatsInUse: whole(values.seatsInUse) ?? (editing ? null : undefined),
        annualCostHalalas: values.annualCost.trim() ? sarInputToHalalas(values.annualCost) : editing ? null : undefined,
      }
      for (const key of Object.keys(body)) if (body[key] === undefined) delete body[key]
      try {
        if (existingRecord) {
          await update.mutateAsync({ id: existingRecord.id, patch: body as never })
        } else {
          await create.mutateAsync({ input: body as never })
        }
      } catch (cause) {
        const attributed = serverFieldError(cause)
        if (attributed) throw attributed
        throw cause instanceof RepositoryError ? new Error(cause.message) : cause
      }
      await refresh()
      toast.show({ title: t(editing ? 'Subscription updated' : 'Subscription recorded'), description: `${values.brand} ${values.tool}` })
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
      icon={editing ? 'Pencil' : 'KeyRound'}
      title={t(editing ? 'Edit Subscription' : 'Add Subscription')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t(editing ? 'Save Changes' : 'Add Subscription')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field name="brand" label="Manufacturer" required placeholder={t('Toyota / Lexus')} />
        <Field name="tool" label="Product" required placeholder={t('Techstream')} />
        <Field name="licence" label="Licence" hint={t('The licence reference or state, as the subscription shows it.')} />
        <Field name="expiresOn" label="Renews On" kind="date" hint={t('Leave empty if no expiry is recorded.')} />
        <Field name="seats" label="Seats" hint={t('How many users the licence allows.')} />
        <Field name="seatsInUse" label="Seats In Use" />
        <Field name="annualCost" label="Annual Cost (SAR)" hint={t('Leave empty if not recorded; it is then left out of the total, never counted as free.')} />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t(editing ? 'Save Changes' : 'Add Subscription')}
        </button>
      </Form>
    </Modal>
  )
}
