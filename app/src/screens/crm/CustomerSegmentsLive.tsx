import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { segmentCriteria } from '@contract'
import { ListPageHeader } from '@/components/shell/ListPage'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal, useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import {
  RepositoryError,
  segmentsApi,
  type SegmentChannel,
  type SegmentCriteria,
  type SegmentPreview,
  type SegmentView,
} from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

const KEY = ['customer-segments'] as const
const CHANNELS: readonly SegmentChannel[] = ['sms', 'whatsapp', 'email']
const CHANNEL_LABEL: Record<SegmentChannel, string> = { sms: 'SMS', whatsapp: 'WhatsApp', email: 'Email' }

const messageOf = (cause: unknown): string => (cause instanceof RepositoryError ? cause.message : String(cause))

/** Customer segments (V5-SEG).
 *
 *  A segment is a named, structured filter over the organization's own
 *  customers, evaluated by the server. The count on the list is a *snapshot*
 *  with the time it was taken; opening a segment evaluates it afresh.
 *
 *  **Members and audience are different things.** Members are whoever matches
 *  the filters. The audience is the subset the workshop may market to on a
 *  channel — customers whose newest marketing consent on that channel is a
 *  grant and who have not switched marketing off. The members list shows each
 *  person's consented channels, and the export only ever contains the audience,
 *  with the address for that channel. It needs the export grant (`crm:x`) and is
 *  audited on the server.
 *
 *  **Nothing is sent from here.** Dispatching a campaign is a separate step; a
 *  segment only says who could be told.
 *
 *  A legacy segment (typed rules and a typed count, from before the filter
 *  existed) is listed and labelled as not computed; editing it and choosing
 *  criteria is what converts it.
 */
export function CustomerSegmentsLive() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const { confirm } = useModal()
  const qc = useQueryClient()
  const [editing, setEditing] = useState<SegmentView | 'new' | null>(null)
  const [viewing, setViewing] = useState<SegmentView | null>(null)

  const list = useQuery({ queryKey: KEY, queryFn: () => segmentsApi!.list() })
  const rows = list.data?.rows ?? []

  const refresh = useMutation({
    mutationFn: (id: string) => segmentsApi!.refresh(id),
    onSuccess: (view) => {
      toast.show({ title: t('Segment recounted'), description: view.name })
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (cause) => toast.show({ title: t('Could not recount'), description: messageOf(cause), error: true }),
  })

  const remove = async (segment: SegmentView) => {
    const agreed = await confirm({
      title: t('Delete segment?'),
      description: segment.name,
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    try {
      await segmentsApi!.remove(segment.id)
      toast.show({ title: t('Segment deleted'), description: segment.name })
      void qc.invalidateQueries({ queryKey: KEY })
    } catch (cause) {
      toast.show({ title: t('Delete failed'), description: messageOf(cause), error: true })
    }
  }

  const summaryOf = (s: SegmentView) => (s.summary ? (rtl ? s.summary.ar : s.summary.en) : null)
  const countedOn = (s: SegmentView) => (s.countedAt ? new Date(s.countedAt).toLocaleDateString(rtl ? 'ar-SA' : 'en-GB') : null)

  const actions = (s: SegmentView) => (
    <span className="flex flex-wrap gap-2">
      {s.criteria ? (
        <Button size="sm" variant="subtle" onClick={() => setViewing(s)}>
          <Icon name="Users" size={13} />
          {t('Members')}
        </Button>
      ) : null}
      {can('crm', 'e') && s.criteria ? (
        <Button size="sm" variant="subtle" disabled={refresh.isPending} onClick={() => refresh.mutate(s.id)}>
          <Icon name="RefreshCw" size={13} />
          {t('Recount')}
        </Button>
      ) : null}
      {can('crm', 'e') ? (
        <Button size="sm" variant="subtle" onClick={() => setEditing(s)}>
          <Icon name="Pencil" size={13} />
          {t('Edit')}
        </Button>
      ) : null}
      {can('crm', 'd') ? (
        <Button size="sm" variant="subtle" onClick={() => void remove(s)}>
          <Icon name="Trash2" size={13} />
          {t('Delete')}
        </Button>
      ) : null}
    </span>
  )

  const criteriaCell = (s: SegmentView) =>
    s.criteria ? (
      <span className="text-[12.5px] text-body">{summaryOf(s)}</span>
    ) : (
      <span className="flex flex-col gap-1">
        <Badge background="var(--tint-orange)" color="var(--salis-orange)">
          {t('Typed rules — not computed')}
        </Badge>
        <span className="text-[12px] text-muted">{s.legacyRules}</span>
      </span>
    )

  const countCell = (s: SegmentView) =>
    s.criteria ? (
      <span className="flex flex-col">
        <span className="font-mono" dir="ltr">
          {s.memberCount}
        </span>
        <span className="text-[11px] text-muted">
          {t('Counted on')} {countedOn(s)}
        </span>
      </span>
    ) : (
      <span className="font-mono text-muted" dir="ltr">
        {s.memberCount}
      </span>
    )

  const columns: Column<SegmentView>[] = [
    { header: 'Name', cell: (s) => s.name },
    { header: 'Criteria', cell: criteriaCell },
    { header: 'Customers', cell: countCell },
    { header: 'Actions', cell: actions },
  ]

  const header = isMobile ? (
    <PageHeader title="Customer Segments" titleEn="Customer Segments" subtitle="CRM" />
  ) : (
    <ListPageHeader
      title={t('Customer Segments')}
      subtitle={t('CRM')}
      actions={
        can('crm', 'c') ? (
          <Button size="md" onClick={() => setEditing('new')}>
            <Icon name="Plus" size={16} />
            {t('New Segment')}
          </Button>
        ) : null
      }
    />
  )

  if (list.isError) {
    return (
      <>
        {header}
        <Card className="p-6">
          <ErrorState description={messageOf(list.error)} onRetry={() => void list.refetch()} />
        </Card>
      </>
    )
  }

  return (
    <>
      {header}
      {isMobile && can('crm', 'c') ? (
        <Button size="md" onClick={() => setEditing('new')}>
          <Icon name="Plus" size={16} />
          {t('New Segment')}
        </Button>
      ) : null}
      <Card className="flex items-start gap-3 p-4">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="ShieldCheck" size={16} />
        </span>
        <p className="m-0 text-[13px] text-body">
          {t('A segment is a saved filter over your customers. The list shows when each count was taken; open a segment to see who matches today. Only customers who agreed to marketing on a channel — and have not switched it off — are in that channel’s audience. Nothing is sent from here.')}
        </p>
      </Card>
      <DataTable
        caption="Customer segments"
        columns={columns}
        rows={rows}
        rowKey={(s) => s.id}
        loading={list.isLoading}
        mobileCard={(s) => (
          <>
            <MobileCardHeader title={s.name} />
            <MobileCardRow label={t('Criteria')}>{criteriaCell(s)}</MobileCardRow>
            <MobileCardRow label={t('Customers')}>{countCell(s)}</MobileCardRow>
            {actions(s)}
          </>
        )}
        empty={<EmptyState icon="Users" title={t('No segments defined')} description={t('Create one to save a group of customers you want to reach.')} />}
      />
      <SegmentEditor
        segment={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null)
          void qc.invalidateQueries({ queryKey: KEY })
        }}
      />
      <MembersModal segment={viewing} onClose={() => setViewing(null)} />
    </>
  )
}

/* ── editor ─────────────────────────────────────────────────────────────── */

interface Draft {
  name: string
  customerType: '' | 'individual' | 'fleet'
  noVisitForDays: string
  minSpendSar: string
  maxSpendSar: string
  minVehicleCount: string
  keyword: string
  keywordMonths: string
  consentOn: '' | SegmentChannel
}

const EMPTY: Draft = {
  name: '',
  customerType: '',
  noVisitForDays: '',
  minSpendSar: '',
  maxSpendSar: '',
  minVehicleCount: '',
  keyword: '',
  keywordMonths: '',
  consentOn: '',
}

const sarToHalalas = (text: string): number => Math.round(Number(text) * 100)

function draftFrom(segment: SegmentView | 'new' | null): Draft {
  if (!segment || segment === 'new') return EMPTY
  const c = segment.criteria
  return {
    name: segment.name,
    customerType: c?.customerType ?? '',
    noVisitForDays: c?.noVisitForDays !== undefined ? String(c.noVisitForDays) : '',
    minSpendSar: c?.minTotalSpentHalalas !== undefined ? String(c.minTotalSpentHalalas / 100) : '',
    maxSpendSar: c?.maxTotalSpentHalalas !== undefined ? String(c.maxTotalSpentHalalas / 100) : '',
    minVehicleCount: c?.minVehicleCount !== undefined ? String(c.minVehicleCount) : '',
    keyword: c?.servicedKeyword?.text ?? '',
    keywordMonths: c?.servicedKeyword?.withinMonths !== undefined ? String(c.servicedKeyword.withinMonths) : '',
    consentOn: c?.marketingConsentOn ?? '',
  }
}

/** The form's fields as the contract's criteria. Empty fields are left out. */
function criteriaFrom(d: Draft): SegmentCriteria {
  const out: SegmentCriteria = {}
  if (d.customerType) out.customerType = d.customerType
  if (d.noVisitForDays.trim()) out.noVisitForDays = Number(d.noVisitForDays)
  if (d.minSpendSar.trim()) out.minTotalSpentHalalas = sarToHalalas(d.minSpendSar)
  if (d.maxSpendSar.trim()) out.maxTotalSpentHalalas = sarToHalalas(d.maxSpendSar)
  if (d.minVehicleCount.trim()) out.minVehicleCount = Number(d.minVehicleCount)
  if (d.keyword.trim()) {
    out.servicedKeyword = { text: d.keyword.trim(), ...(d.keywordMonths.trim() ? { withinMonths: Number(d.keywordMonths) } : {}) }
  }
  if (d.consentOn) out.marketingConsentOn = d.consentOn
  return out
}

function Labeled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[12.5px] text-muted">
      <span>{label}</span>
      {children}
      {hint ? <span className="text-[11.5px]">{hint}</span> : null}
    </label>
  )
}

function ReachableLine({ preview }: { preview: SegmentPreview }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-inset px-3 py-2 text-[12.5px]">
      <p className="m-0 text-heading">
        <span className="font-mono" dir="ltr">
          {preview.count}
        </span>{' '}
        {t('customers match today')}
      </p>
      <p className="m-0 text-muted">
        {t('May be marketed to:')}{' '}
        {CHANNELS.map((ch) => (
          <span key={ch} className="me-3">
            {t(CHANNEL_LABEL[ch])}{' '}
            <span className="font-mono text-body" dir="ltr">
              {preview.reachable[ch]}
            </span>
          </span>
        ))}
      </p>
    </div>
  )
}

function SegmentEditor({
  segment,
  onClose,
  onSaved,
}: {
  segment: SegmentView | 'new' | null
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [problem, setProblem] = useState<string | null>(null)
  const [preview, setPreview] = useState<SegmentPreview | null>(null)
  const [busy, setBusy] = useState<null | 'preview' | 'save'>(null)

  useEffect(() => {
    if (segment === null) return
    setDraft(draftFrom(segment))
    setProblem(null)
    setPreview(null)
  }, [segment])

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
    setPreview(null)
  }
  const criteria = useMemo(() => criteriaFrom(draft), [draft])
  const checked = segmentCriteria.safeParse(criteria)
  const editing = segment !== null && segment !== 'new' ? segment : null

  const issue = (): string | null => {
    if (draft.name.trim() === '') return t('Give the segment a name.')
    if (!checked.success) return checked.error.issues[0]?.message ?? t('Invalid')
    return null
  }

  const runPreview = async () => {
    if (!checked.success) {
      setProblem(checked.error.issues[0]?.message ?? t('Invalid'))
      return
    }
    setBusy('preview')
    setProblem(null)
    try {
      setPreview(await segmentsApi!.preview(checked.data))
    } catch (cause) {
      setProblem(messageOf(cause))
    } finally {
      setBusy(null)
    }
  }

  const save = async () => {
    const found = issue()
    if (found || !checked.success) {
      setProblem(found)
      return
    }
    setBusy('save')
    setProblem(null)
    try {
      const body = { name: draft.name.trim(), criteria: checked.data }
      if (editing) await segmentsApi!.replace(editing.id, { ...body, expectedVersion: editing.version })
      else await segmentsApi!.create(body)
      toast.show({ title: editing ? t('Segment updated') : t('Segment created'), description: body.name })
      onSaved()
    } catch (cause) {
      setProblem(messageOf(cause))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open={segment !== null}
      onClose={() => (busy ? undefined : onClose())}
      variant="crud"
      icon="Users"
      title={editing ? t('Edit segment') : t('New Segment')}
      dismissible={busy === null}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy !== null}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void save()} disabled={busy !== null}>
            {busy === 'save' ? t('Saving...') : editing ? t('Save Changes') : t('Create segment')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {editing && !editing.criteria ? (
          <p className="m-0 rounded-lg border border-salis-orange/40 bg-tint-orange px-3 py-2 text-[12.5px] text-heading">
            {t('This segment only has typed rules, which nothing computes:')} <span className="text-muted">{editing.legacyRules}</span>{' '}
            {t('Choose criteria to make it real.')}
          </p>
        ) : null}
        <Labeled label={t('Segment name')}>
          <Input inputSize="md" value={draft.name} maxLength={120} onChange={(e) => set('name', e.target.value)} />
        </Labeled>
        <p className="m-0 text-[12.5px] font-semibold text-heading">{t('Customers who match all of these:')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled label={t('Customer type')}>
            <Select size="md" value={draft.customerType} onChange={(e) => set('customerType', e.target.value as Draft['customerType'])}>
              <option value="">{t('Any')}</option>
              <option value="individual">{t('Individual')}</option>
              <option value="fleet">{t('Fleet account')}</option>
            </Select>
          </Labeled>
          <Labeled label={t('No visit for more than (days)')} hint={t('Customers who never visited are not included.')}>
            <Input inputSize="md" type="number" min={1} dir="ltr" value={draft.noVisitForDays} onChange={(e) => set('noVisitForDays', e.target.value)} />
          </Labeled>
          <Labeled label={t('Spent at least (SAR)')}>
            <Input inputSize="md" type="number" min={0} dir="ltr" value={draft.minSpendSar} onChange={(e) => set('minSpendSar', e.target.value)} />
          </Labeled>
          <Labeled label={t('Spent at most (SAR)')}>
            <Input inputSize="md" type="number" min={0} dir="ltr" value={draft.maxSpendSar} onChange={(e) => set('maxSpendSar', e.target.value)} />
          </Labeled>
          <Labeled label={t('At least this many vehicles')}>
            <Input inputSize="md" type="number" min={1} dir="ltr" value={draft.minVehicleCount} onChange={(e) => set('minVehicleCount', e.target.value)} />
          </Labeled>
          <Labeled label={t('Marketing consent on')}>
            <Select size="md" value={draft.consentOn} onChange={(e) => set('consentOn', e.target.value as Draft['consentOn'])}>
              <option value="">{t('Not required')}</option>
              {CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {t(CHANNEL_LABEL[ch])}
                </option>
              ))}
            </Select>
          </Labeled>
          <Labeled label={t('Invoiced for a line containing')} hint={t('Matches the text exactly, in Arabic or English; draft and cancelled invoices are ignored.')}>
            <Input inputSize="md" value={draft.keyword} maxLength={60} onChange={(e) => set('keyword', e.target.value)} />
          </Labeled>
          <Labeled label={t('…within the last (months)')} hint={t('Leave empty for any time.')}>
            <Input inputSize="md" type="number" min={1} dir="ltr" value={draft.keywordMonths} disabled={draft.keyword.trim() === ''} onChange={(e) => set('keywordMonths', e.target.value)} />
          </Labeled>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="md" variant="subtle" onClick={() => void runPreview()} disabled={busy !== null}>
            <Icon name="Eye" size={14} />
            {busy === 'preview' ? t('Counting...') : t('Count who matches')}
          </Button>
        </div>
        {preview ? <ReachableLine preview={preview} /> : null}
        {problem ? (
          <p role="alert" className="m-0 text-[12.5px] text-salis-orange-ink">
            {problem}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}

/* ── members and audience ───────────────────────────────────────────────── */

const PAGE_SIZE = 25

function csvCell(value: string): string {
  /* A cell that starts with a formula character is neutralised so a spreadsheet
   * never evaluates a customer's name or address as one. A plain phone number
   * (`+966500000001`) starts with `+` too but is digits only, and prefixing it
   * would corrupt the very address the export exists to carry. */
  const formulaLike = /^[=+\-@\t\r]/.test(value) && !/^\+?\d[\d ]*$/.test(value)
  const safe = formulaLike ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

function MembersModal({ segment, onClose }: { segment: SegmentView | null; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState<SegmentChannel | null>(null)

  useEffect(() => {
    setPage(1)
  }, [segment?.id])

  const live = useQuery({
    queryKey: ['customer-segment', segment?.id],
    queryFn: () => segmentsApi!.get(segment!.id),
    enabled: segment !== null,
  })
  const members = useQuery({
    queryKey: ['customer-segment-members', segment?.id, page],
    queryFn: () => segmentsApi!.members(segment!.id, page, PAGE_SIZE),
    enabled: segment !== null,
  })

  const exportAudience = async (channel: SegmentChannel) => {
    if (!segment) return
    setExporting(channel)
    try {
      const audience = await segmentsApi!.audience(segment.id, channel)
      const header = [t('Customer'), channel === 'email' ? t('Email') : t('Phone')].map(csvCell).join(',')
      const lines = audience.recipients.map((r) => [r.name, r.address].map(csvCell).join(','))
      const blob = new Blob([`﻿${[header, ...lines].join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${segment.name.replace(/[^\p{L}\p{N}]+/gu, '_')}-${channel}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.show({
        title: t('Audience exported'),
        description: `${audience.consented} / ${audience.matched}${audience.truncated ? ` — ${t('list was cut at the limit')}` : ''}`,
      })
    } catch (cause) {
      toast.show({ title: t('Export failed'), description: messageOf(cause), error: true })
    } finally {
      setExporting(null)
    }
  }

  const reachable = live.data?.live?.reachable
  const total = members.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <Modal
      open={segment !== null}
      onClose={onClose}
      variant="data"
      icon="Users"
      title={segment?.name ?? t('Members')}
      description={segment?.summary ? (rtl ? segment.summary.ar : segment.summary.en) : undefined}
      footer={
        <Button variant="subtle" size="lg" onClick={onClose}>
          {t('Close')}
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {live.data?.live ? <ReachableLine preview={live.data.live} /> : null}
        {can('crm', 'x') && reachable ? (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-[12.5px] text-muted">
              {t('Export the audience: only customers who agreed to marketing on that channel, with the address to use.')}
            </p>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map((ch) => (
                <Button key={ch} size="sm" variant="subtle" disabled={exporting !== null || reachable[ch] === 0} onClick={() => void exportAudience(ch)}>
                  <Icon name="Download" size={13} />
                  {exporting === ch ? t('Exporting...') : `${t(CHANNEL_LABEL[ch])} (${reachable[ch]})`}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
        {members.isError ? <ErrorState description={messageOf(members.error)} onRetry={() => void members.refetch()} /> : null}
        <DataTable
          caption="Segment members"
          columns={[
            { header: 'Customer', cell: (m) => m.name },
            { header: 'Type', cell: (m) => (m.type === 'fleet' ? t('Fleet account') : t('Individual')) },
            { header: 'Vehicles', cell: (m) => <span className="font-mono" dir="ltr">{m.vehicleCount}</span> },
            { header: 'Total spent', cell: (m) => <Money sar={m.totalSpentHalalas / 100} /> },
            {
              header: 'Last visit',
              cell: (m) => (m.lastVisitAt ? new Date(m.lastVisitAt).toLocaleDateString(rtl ? 'ar-SA' : 'en-GB') : '—'),
            },
            {
              header: 'May be marketed to',
              cell: (m) =>
                m.marketingChannels.length > 0 ? (
                  <span className="flex flex-wrap gap-1">
                    {m.marketingChannels.map((ch) => (
                      <Badge key={ch} background="var(--tint-blue)" color="var(--salis-blue)">
                        {t(CHANNEL_LABEL[ch])}
                      </Badge>
                    ))}
                  </span>
                ) : (
                  <span className="text-muted">{t('No consent')}</span>
                ),
            },
          ]}
          rows={members.data?.rows ?? []}
          rowKey={(m) => m.customerId}
          loading={members.isLoading}
          empty={<EmptyState icon="Users" title={t('Nobody matches today')} />}
        />
        {total > PAGE_SIZE ? (
          <div className="flex items-center justify-between gap-2 text-[12.5px] text-muted">
            <Button size="sm" variant="subtle" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t('Previous')}
            </Button>
            <span dir="ltr">
              {page} / {pages}
            </span>
            <Button size="sm" variant="subtle" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              {t('Next')}
            </Button>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
