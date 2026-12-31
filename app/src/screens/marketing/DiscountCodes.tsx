import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { typedHalalas } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import {
  discountCodesApi,
  RepositoryError,
  type DiscountCodeView,
} from '@/data/repository'
import { ApiRequiredNotice, Note } from './crm-loyalty-ui'

const CATALOGUE_KEY = ['discount-codes'] as const

/** Promotions and discount codes (MM-11 · N32).
 *
 *  The catalogue the organization actually runs: what each code is worth, when
 *  it runs, how many uses exist and how many are left. It reads the server the
 *  feature is built on (`server/src/routes/promotions.ts`) rather than a
 *  collection that does not exist, for the reason the loyalty screen gives: the
 *  cap is a database invariant, so "the list of codes" and "how much of each is
 *  left" have to come from one read.
 *
 *  **This screen never computes a discount.** It types the value the server
 *  wants — basis points for a percentage, halalas for a fixed amount — and shows
 *  back `valueLabel`, which the server formatted. A screen that multiplied
 *  anything itself would be a second answer to a question the invoice header
 *  also answers, and the two would eventually disagree by a halala.
 *
 *  **Caps are shown as limits, not as zeroes.** "Unlimited" is written out; a
 *  cap of 5 with 5 used reads "no uses left" and the row is marked, so nobody
 *  retypes a code that cannot work.
 *
 *  Editing is `settings:e` (owner, manager, superadmin) — a promotion is priced
 *  by the company. Reading is `estimates:v` or `invoices:v`, which is what the
 *  counter needs to offer one.
 */
export function DiscountCodes() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const header = isMobile ? (
    <MobilePageHeader icon="Tag" title={t('Discount Codes')} subtitle={t('Offers with caps')} />
  ) : (
    <PageHeader icon="Tag" title={t('Discount Codes')} subtitle={t('Offers with caps')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const catalogue = useQuery({
    queryKey: CATALOGUE_KEY,
    queryFn: () => discountCodesApi!.list(),
    enabled: discountCodesApi !== null,
  })

  if (discountCodesApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Tag"
          title="Discount codes need the live API"
          description="A code's remaining uses are counted in the database beside the code itself, so they cannot be listed from fixtures without inventing the one number that matters."
          endpoint="discount-codes"
        />
      </div>
    )
  }

  if (catalogue.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the discount codes…')} />
        </Card>
      </div>
    )
  }

  if (catalogue.isError || !catalogue.data) {
    const error = catalogue.error
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState
            title={t('Could not read the discount codes')}
            description={error?.message}
            onRetry={() => void catalogue.refetch()}
          />
        </Card>
      </div>
    )
  }

  const rows = catalogue.data.rows
  const running = rows.filter(
    (row: DiscountCodeView) => row.status === 'active' && (row.endsAt === null || row.endsAt > new Date().toISOString()),
  )
  const limited = rows.filter((row: DiscountCodeView) => row.maxRedemptions !== null)
  const uses = rows.reduce((sum: number, row: DiscountCodeView) => sum + row.redeemedCount, 0)

  const kpis = [
    { label: t('Codes'), value: String(rows.length), icon: 'Tag' },
    { label: t('Running'), value: String(running.length), icon: 'Play' },
    { label: t('Capped'), value: String(limited.length), icon: 'Lock' },
    { label: t('Uses'), value: uses.toLocaleString('en-US'), icon: 'Coins' },
  ] as const

  return (
    <div className={shell}>
      {header}
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4'}>
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} label={kpi.label} value={kpi.value} icon={kpi.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
        ))}
      </div>
      <CodeTable rows={rows} />
      <NewCodeForm />
      <Note title="What the caps count">
        {t(
          'A total cap counts every use across the company; a per-customer cap counts one customer’s uses. A cap is spent when a code is applied to an estimate or an invoice, and given back if the code is removed again before the document is approved or issued.',
        )}
      </Note>
    </div>
  )
}

function windowLabel(row: DiscountCodeView, t: (key: string) => string): string {
  const from = row.startsAt ? row.startsAt.slice(0, 10) : null
  const to = row.endsAt ? row.endsAt.slice(0, 10) : null
  if (from && to) return `${t('From')} ${from} ${t('to')} ${to}`
  if (from) return `${t('From')} ${from}`
  if (to) return `${t('Until')} ${to}`
  return t('Always on')
}

function CodeTable({ rows }: { rows: DiscountCodeView[] }) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const client = useQueryClient()
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('settings', 'e')

  const pause = useMutation({
    mutationFn: (row: DiscountCodeView) =>
      discountCodesApi!.update(row._id, { status: row.status === 'active' ? 'paused' : 'active' }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: CATALOGUE_KEY })
      toast.show({ title: t('Discount code saved') })
    },
    onError: (cause: unknown) => {
      toast.show({
        title: t('Could not save the discount code'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    },
  })

  const usage = (row: DiscountCodeView) => {
    if (row.maxRedemptions === null) return `${t('Unlimited')} (${row.redeemedCount} ${t('used')})`
    return `${row.redeemedCount} / ${row.maxRedemptions} ${t('used')}`
  }

  const status = (row: DiscountCodeView) => {
    if (row.status !== 'active') {
      return <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t('Paused')}</Badge>
    }
    if (row.redemptionsRemaining === 0) {
      return (
        <Badge background="rgba(249,115,22,.13)" color="var(--salis-orange-ink)">
          <Icon name="AlertTriangle" size={12} aria-hidden /> {t('No uses left')}
        </Badge>
      )
    }
    return (
      <Badge background="var(--tint-blue)" color="var(--salis-blue)">
        <Icon name="Play" size={12} aria-hidden /> {t('Running')}
      </Badge>
    )
  }

  const columns: Column<DiscountCodeView>[] = [
    {
      header: t('Code'),
      cell: (row) => (
        <span dir="ltr" className="font-mono font-semibold text-heading">
          {row.code}
        </span>
      ),
    },
    { header: t('Label'), cell: (row) => row.label },
    { header: t('Worth'), cell: (row) => <span dir="ltr">{row.valueLabel}</span> },
    { header: t('Window'), cell: (row) => windowLabel(row, t) },
    { header: t('Uses'), cell: (row) => usage(row) },
    { header: t('Status'), cell: (row) => status(row) },
    ...(canEdit
      ? [
          {
            header: t('Pause'),
            cell: (row: DiscountCodeView) => (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => pause.mutate(row)}
                disabled={pause.isPending}
                aria-label={
                  row.status === 'active'
                    ? `${t('Pause discount code')} ${row.code}`
                    : `${t('Resume discount code')} ${row.code}`
                }
              >
                <Icon name={row.status === 'active' ? 'Pause' : 'Play'} size={14} />
              </Button>
            ),
          } as Column<DiscountCodeView>,
        ]
      : []),
  ]

  const table = (
    <DataTable
      caption={t('Discount codes this organization runs')}
      columns={columns}
      rows={rows}
      rowKey={(row) => row._id}
      empty={
        <EmptyState
          icon="Tag"
          title={t('No discount codes yet')}
          description={t('Create one below and it can be typed on any estimate or draft invoice.')}
        />
      }
      mobileCard={(row) => (
        <>
          <MobileCardHeader title={row.label} trailing={status(row)} code />
          <MobileCardRow label={t('Code')}><span dir="ltr">{row.code}</span></MobileCardRow>
          <MobileCardRow label={t('Worth')}>{row.valueLabel}</MobileCardRow>
          <MobileCardRow label={t('Window')}>{windowLabel(row, t)}</MobileCardRow>
          <MobileCardRow label={t('Uses')}>{usage(row)}</MobileCardRow>
        </>
      )}
    />
  )

  return isMobile ? (
    table
  ) : (
    <div className="flex flex-col gap-4">
      {table}
      {canEdit ? null : (
        <p className="text-[12px] text-muted">
          {t('Creating or pausing a code needs the settings edit permission.')}
        </p>
      )}
    </div>
  )
}

interface NewCodeState {
  code: string
  label: string
  kind: 'percent' | 'fixed'
  percent: string
  amount: string
  maxDiscount: string
  minSubtotal: string
  maxRedemptions: string
  maxPerCustomer: string
  startsAt: string
  endsAt: string
}

const EMPTY: NewCodeState = {
  code: '',
  label: '',
  kind: 'percent',
  percent: '15',
  amount: '',
  maxDiscount: '',
  minSubtotal: '',
  maxRedemptions: '',
  maxPerCustomer: '',
  startsAt: '',
  endsAt: '',
}

function optional(text: string): number | null | undefined {
  if (text.trim() === '') return null
  const value = Number(text)
  return Number.isInteger(value) && value > 0 ? value : undefined
}

function NewCodeForm() {
  const { t } = usePreferences()
  const client = useQueryClient()
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('settings', 'e')
  const [draft, setDraft] = useState<NewCodeState>(EMPTY)

  const value = draft.kind === 'percent' ? Math.round(Number(draft.percent) * 100) : typedHalalas(draft.amount)
  const maxDiscountHalalas = typedHalalas(draft.maxDiscount)
  const minSubtotalHalalas = typedHalalas(draft.minSubtotal)
  const maxRedemptions = optional(draft.maxRedemptions)
  const maxPerCustomer = optional(draft.maxPerCustomer)

  const ready =
    draft.code.trim().length >= 4 &&
    draft.label.trim() !== '' &&
    Number.isInteger(value) &&
    (value as number) > 0 &&
    (draft.kind === 'percent' ? (value as number) <= 10_000 : true) &&
    (draft.maxDiscount === '' || maxDiscountHalalas !== null) &&
    (draft.minSubtotal === '' || minSubtotalHalalas !== null) &&
    maxRedemptions !== undefined &&
    maxPerCustomer !== undefined

  const create = useMutation({
    mutationFn: () =>
      discountCodesApi!.create({
        code: draft.code,
        label: draft.label,
        kind: draft.kind,
        value: value as number,
        maxDiscountHalalas: draft.maxDiscount === '' ? null : maxDiscountHalalas,
        minSubtotalHalalas: draft.minSubtotal === '' ? null : minSubtotalHalalas,
        maxRedemptions: maxRedemptions ?? null,
        maxPerCustomer: maxPerCustomer ?? null,
        startsAt: draft.startsAt === '' ? null : new Date(draft.startsAt).toISOString(),
        endsAt: draft.endsAt === '' ? null : new Date(draft.endsAt).toISOString(),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: CATALOGUE_KEY })
      setDraft(EMPTY)
      toast.show({ title: t('Discount code created') })
    },
    onError: (cause: unknown) => {
      toast.show({
        title: t('Could not create the discount code'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    },
  })

  if (!canEdit) return null

  const set = <K extends keyof NewCodeState>(key: K) => (value: string) =>
    setDraft((current) => ({ ...current, [key]: value }))

  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="Plus" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('New discount code')}</h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Code')}</span>
          <Input
            value={draft.code}
            onChange={(event) => set('code')(event.target.value.toUpperCase())}
            placeholder={t('SPRING10')}
            aria-label={t('Code')}
            inputSize="sm"
            dir="ltr"
            maxLength={24}
          />
        </label>
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Label')}</span>
          <Input
            value={draft.label}
            onChange={(event) => set('label')(event.target.value)}
            placeholder={t('Spring offer')}
            aria-label={t('Label')}
            inputSize="sm"
            maxLength={200}
          />
        </label>

        <fieldset className="grid gap-1 text-[13px]">
          <legend className="font-medium text-heading">{t('Worth')}</legend>
          <div className="flex gap-2">
            <label className="flex items-center gap-1 text-[13px] text-body">
              <input
                type="radio"
                name="discount-kind"
                checked={draft.kind === 'percent'}
                onChange={() => setDraft((current) => ({ ...current, kind: 'percent' }))}
              />
              {t('Percentage')}
            </label>
            <label className="flex items-center gap-1 text-[13px] text-body">
              <input
                type="radio"
                name="discount-kind"
                checked={draft.kind === 'fixed'}
                onChange={() => setDraft((current) => ({ ...current, kind: 'fixed' }))}
              />
              {t('Fixed amount (SAR)')}
            </label>
          </div>
          {draft.kind === 'percent' ? (
            <Input
              value={draft.percent}
              onChange={(event) => set('percent')(event.target.value)}
              inputMode="decimal"
              aria-label={t('Percentage off')}
              inputSize="sm"
              className="max-w-[120px]"
              dir="ltr"
            />
          ) : (
            <>
              <Input
                value={draft.amount}
                invalid={isUnreadableAmount(draft.amount)}
                aria-describedby={isUnreadableAmount(draft.amount) ? 'discount-amount-error' : undefined}
                onChange={(event) => set('amount')(event.target.value)}
                inputMode="decimal"
                placeholder="50.00"
                aria-label={t('Amount off in SAR')}
                inputSize="sm"
                className="max-w-[160px]"
                dir="ltr"
              />
              <AmountError id="discount-amount-error" text={draft.amount} />
            </>
          )}
        </fieldset>

        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Maximum off one document (SAR)')}</span>
          <Input
            value={draft.maxDiscount}
            invalid={isUnreadableAmount(draft.maxDiscount)}
            aria-describedby={isUnreadableAmount(draft.maxDiscount) ? 'discount-max-error' : undefined}
            onChange={(event) => set('maxDiscount')(event.target.value)}
            inputMode="decimal"
            placeholder={t('No ceiling')}
            aria-label={t('Maximum off one document in SAR')}
            inputSize="sm"
            dir="ltr"
          />
          <AmountError id="discount-max-error" text={draft.maxDiscount} />
        </label>
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Minimum subtotal (SAR)')}</span>
          <Input
            value={draft.minSubtotal}
            invalid={isUnreadableAmount(draft.minSubtotal)}
            aria-describedby={isUnreadableAmount(draft.minSubtotal) ? 'discount-min-error' : undefined}
            onChange={(event) => set('minSubtotal')(event.target.value)}
            inputMode="decimal"
            placeholder={t('Any')}
            aria-label={t('Minimum subtotal in SAR')}
            inputSize="sm"
            dir="ltr"
          />
          <AmountError id="discount-min-error" text={draft.minSubtotal} />
        </label>
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Maximum uses in total')}</span>
          <Input
            value={draft.maxRedemptions}
            onChange={(event) => set('maxRedemptions')(event.target.value)}
            inputMode="numeric"
            placeholder={t('Unlimited')}
            aria-label={t('Maximum uses in total')}
            inputSize="sm"
            dir="ltr"
          />
        </label>
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Maximum uses per customer')}</span>
          <Input
            value={draft.maxPerCustomer}
            onChange={(event) => set('maxPerCustomer')(event.target.value)}
            inputMode="numeric"
            placeholder={t('Unlimited')}
            aria-label={t('Maximum uses per customer')}
            inputSize="sm"
            dir="ltr"
          />
        </label>
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Starts on')}</span>
          <Input
            type="date"
            value={draft.startsAt}
            onChange={(event) => set('startsAt')(event.target.value)}
            aria-label={t('Starts on')}
            inputSize="sm"
            dir="ltr"
          />
        </label>
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Ends on')}</span>
          <Input
            type="date"
            value={draft.endsAt}
            onChange={(event) => set('endsAt')(event.target.value)}
            aria-label={t('Ends on')}
            inputSize="sm"
            dir="ltr"
          />
        </label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Button onClick={() => create.mutate()} disabled={!ready || create.isPending}>
          {create.isPending ? <Loading inline label={t('Creating…')} /> : t('Create code')}
        </Button>
        {!ready ? (
          <p className="text-[12px] text-muted">{t('A code needs four characters, a label and a value above zero.')}</p>
        ) : null}
      </div>
    </Card>
  )
}