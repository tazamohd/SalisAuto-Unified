import { useCallback, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { PHONE_ICON_BUTTON, PhoneBoard } from '@/components/shell/BoardPage'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money, formatSar } from '@/components/ui/Money'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, EmptyState, TableFooter, type Column } from '@/components/ui/DataTable'
import { Modal, useModal } from '@/components/ui/Modal'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import {
  MobileActionBar,
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileFilterPills,
  MobileList,
} from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { approvalLimit, canApprove as roleCanApprove } from '@/data/rbac'
import { bilingualReason } from '@/lib/refusal-text'
import { type ProcurementApi, procurementApi, procurementUnavailableReason } from './transport'
import {
  REQUISITION_ROWS,
  type ReqStatus,
  type ReqView,
  REQ_TABS,
  reqStatusLabel,
  reqWhen,
  reqTone,
  priorityTone,
  reqFromRow,
  reqFromDesign,
} from './requisition-data'
import { RequisitionFormModal, RequisitionDetailModal } from './requisition-modals'

/* ───────────────────────────────────────────────────────── the requisitions list */

/** Requisitions — list, lifecycle and conversion queue.
 *
 *  Reads come from the transport when one exists (`repository.requisitions`) and
 *  from the design fixture otherwise. Writes exist exactly as far as the server
 *  supports them — draft, submit, approve within the ceiling, reject — and the
 *  fixture build says so where the actions would be, so nothing here "approves"
 *  into local state.
 *
 *  `api` is injected only by tests. Production passes nothing and gets the live
 *  transport, or the honest state on a fixture build. */
export function ProcurementRequisitions({ api: injected }: { api?: ProcurementApi | null } = {}) {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { role, can } = useSession()
  const { confirm } = useModal()
  const toast = useToast()
  const client = useQueryClient()

  const api = injected === undefined ? procurementApi() : injected
  const unavailable = api ? null : procurementUnavailableReason()

  const [tab, setTab] = useState<ReqStatus | 'all'>('submitted')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [creating, setCreating] = useState(false)
  const [openRef, setOpenRef] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const liveQuery = useQuery({
    queryKey: ['procurement-requisitions'],
    queryFn: () => api!.listRequisitions(),
    enabled: !!api,
  })

  const requisitions: ReqView[] = useMemo(
    () =>
      api
        ? (liveQuery.data ?? []).map(reqFromRow)
        : REQUISITION_ROWS.map(reqFromDesign),
    [api, liveQuery.data]
  )

  const isLoading = api ? liveQuery.isLoading : false
  const isError = api ? liveQuery.isError : false

  const rows = useMemo(() => {
    const inTab = tab === 'all' ? requisitions : requisitions.filter((r) => r.status === tab)
    if (!search.trim()) return inTab
    const needle = search.trim().toLowerCase()
    return inTab.filter((r) =>
      [r.code, r.requester, r.department, r.notes].some((value) =>
        value.toLowerCase().includes(needle)
      )
    )
  }, [requisitions, tab, search])

  const selectedRows = rows.filter((r) => selected[r.ref])
  const mayCreate = can('procurement', 'c')
  const mayDecide = can('procurement', 'a')
  const openRow = openRef ? requisitions.find((r) => r.ref === openRef) ?? null : null

  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: ['procurement-requisitions'] })
    setSelected({})
  }, [client])

  /** CSV of the rows currently in view — the design's Export does real work. */
  const exportCsv = useCallback(() => {
    const header = 'Reference,Requested By,Department,Priority,When,Estimated SAR,Status'
    const body = rows.map((r) =>
      [
        r.code,
        r.requester,
        r.department,
        r.priority,
        r.when,
        (r.amountHalalas / 100).toFixed(2),
        r.status,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    )
    const csv = [header, ...body].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'requisitions.csv'
    link.click()
    URL.revokeObjectURL(url)
    toast.show({ title: t('Exported'), description: t('requisitions.csv — rows currently in view.') })
  }, [rows, t, toast])

  async function approveSelected() {
    if (!api || !selectedRows.length) return
    const submittable = selectedRows.filter((r) => r.status === 'submitted')
    if (!submittable.length) {
      toast.show({
        title: t('Nothing to approve'),
        description: t('Only submitted requisitions can be approved.'),
        error: true,
      })
      return
    }
    const over = submittable.find((r) => !roleCanApprove(role, r.amountHalalas / 100, 'procurement'))
    if (over) {
      const limit = approvalLimit(role)
      toast.show({
        title: t('Above your approval limit'),
        description: `${over.code} · ${formatSar(over.amountHalalas / 100)} — ${t('Limit')}: ${
          limit === null ? '∞' : formatSar(limit)
        }`,
        error: true,
      })
      return
    }
    const ok = await confirm({
      title: 'Approve selected requisitions?',
      description: 'Each approval releases the request for conversion to a purchase order.',
      icon: 'CheckCircle2',
      confirmLabel: 'Approve',
    })
    if (!ok) return
    setBusy(true)
    try {
      /* Count the two outcomes apart (V5-09): where an approval chain owes a
       * further signature the requisition is still `submitted`, and reporting
       * every resolved request as approved would overstate what just
       * happened. */
      let approved = 0
      let awaiting = 0
      for (const row of submittable) {
        const decided = await api.approveRequisition(row.ref)
        if (decided.workflow?.pending) awaiting += 1
        else approved += 1
      }
      toast.show({
        title: awaiting ? t('Signatures recorded') : t('Approved'),
        description: awaiting
          ? `${approved} ${t('approved')} · ${awaiting} ${t('still awaiting approval')}`
          : `${approved} ${t('requisitions')}`,
      })
      refresh()
    } catch (error) {
      toast.show({
        title: t('Error'),
        description:
          bilingualReason(error, rtl) ?? (error instanceof Error ? error.message : t('The request failed.')),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const columns: Column<ReqView>[] = [
    {
      header: 'Select',
      cell: (r) => (
        <input
          type="checkbox"
          aria-label={`${t('Select')} ${r.code}`}
          checked={!!selected[r.ref]}
          onChange={() => setSelected((s) => ({ ...s, [r.ref]: !s[r.ref] }))}
          onClick={(event) => event.stopPropagation()}
          className="h-[15px] w-[15px] cursor-pointer accent-salis-blue"
        />
      ),
      className: 'w-[44px]',
    },
    {
      header: 'Req #',
      cell: (r) => <span className="font-semibold text-salis-blue">{r.code}</span>,
      code: true,
    },
    {
      header: 'Requested By',
      cell: (r) => (
        <span className="flex flex-col">
          <span className="text-[13px] text-body">{t(r.requester)}</span>
          {r.department ? (
            <span className="mt-0.5 text-[11px] text-muted">{t(r.department)}</span>
          ) : null}
        </span>
      ),
    },
    {
      header: 'Priority',
      cell: (r) => {
        const [bg, fg] = priorityTone(r.priority)
        return (
          <Badge background={bg} color={fg}>
            {t(r.priority[0].toUpperCase() + r.priority.slice(1))}
          </Badge>
        )
      },
    },
    { header: 'When', cell: (r) => <span className="text-[13px] text-muted">{reqWhen(r, t)}</span> },
    {
      header: 'Estimated',
      cell: (r) => <Money sar={r.amountHalalas / 100} className="font-semibold" />,
      className: 'text-end',
    },
    {
      header: 'Status',
      cell: (r) => {
        const [bg, fg] = reqTone(r.status)
        return (
          <Badge background={bg} color={fg}>
            {t(reqStatusLabel(r.status))}
          </Badge>
        )
      },
    },
  ]

  /* The two modals are the same on both layouts, so they are built once and
   * mounted by whichever branch is running. */
  const creatingModal = creating ? (
    api ? (
      <RequisitionFormModal
        api={api}
        onClose={() => setCreating(false)}
        onSaved={(saved) => {
          setCreating(false)
          refresh()
          /* A new request is a draft, which the default tab does not list:
           * show it where it is, open, so it can be checked and submitted. */
          setSearch('')
          setTab('draft')
          setOpenRef(saved.id)
        }}
      />
    ) : (
      <Modal
        open
        onClose={() => setCreating(false)}
        variant="status"
        layout="centred"
        icon="CloudOff"
        title="Creating requisitions is not available yet"
        description={t(unavailable ?? procurementUnavailableReason())}
        footer={
          <Button size="lg" onClick={() => setCreating(false)}>
            {t('Close')}
          </Button>
        }
      />
    )
  ) : null

  const detailModal = openRow ? (
    <RequisitionDetailModal
      row={openRow}
      api={api}
      unavailable={unavailable}
      onClose={() => setOpenRef(null)}
      onChanged={refresh}
    />
  ) : null

  /* ── the phone composition ───────────────────────────────────────────────
   *
   * The portal's own header is the top of the viewport on a phone, so this
   * screen draws its title block and nothing else above it — no second shell
   * header under the portal's. The status tabs become the phone's filter
   * rail, the table becomes a stack of cards, and the one primary action
   * moves to the foot of the content. Same rows, same filter, same
   * selection and the same actions as the wide screen offers. */
  if (isMobile) {
    const pills = REQ_TABS.map((option) => ({
      id: option,
      label: option === 'all' ? 'All' : reqStatusLabel(option as ReqStatus),
      count:
        option === 'all'
          ? requisitions.length
          : requisitions.filter((r) => r.status === option).length,
    }))
    return (
      <>
        <PhoneBoard
          title="Requisitions"
          subtitle="Requests raised by branches awaiting procurement action"
          titleAction={
            <button
              type="button"
              onClick={exportCsv}
              aria-label={t('Export')}
              className={PHONE_ICON_BUTTON}
            >
              <Icon name="Download" size={18} />
            </button>
          }
        >
          {unavailable ? <ReadOnlyNotice message={t(unavailable)} /> : null}

          <MobileFilterPills
            pills={pills}
            active={tab}
            onPick={(id) => {
              setTab(id as ReqStatus | 'all')
              setSelected({})
            }}
            label="Filter by status"
          />

          <label className="block">
            <span className="sr-only">{t('Search requisitions')}</span>
            <Input
              icon={<Icon name="Search" size={14} />}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('Search requisitions...')}
              inputSize="sm"
            />
          </label>

          {isError ? (
            <ErrorState
              title={t("Couldn't load requisitions")}
              onRetry={() => void liveQuery.refetch()}
            />
          ) : isLoading ? (
            <Loading label="Loading requisitions..." />
          ) : rows.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon="ClipboardList"
                title={t('Nothing to review')}
                description={t(
                  'No requisitions in this state. New requests from branches will appear here.',
                )}
              />
            </Card>
          ) : (
            <MobileList>
              {rows.map((r) => {
                const [bg, fg] = reqTone(r.status)
                return (
                  <MobileCard key={r.ref} onClick={() => setOpenRef(r.ref)}>
                    <MobileCardHeader
                      title={r.code}
                      code
                      trailing={
                        <Badge background={bg} color={fg}>
                          {t(reqStatusLabel(r.status))}
                        </Badge>
                      }
                    />
                    <MobileCardRow label={t('Requested By')}>{t(r.requester)}</MobileCardRow>
                    {r.department ? (
                      <MobileCardRow label={t('Department')}>{t(r.department)}</MobileCardRow>
                    ) : null}
                    <MobileCardRow label={t('Priority')}>
                      {t(r.priority[0].toUpperCase() + r.priority.slice(1))}
                    </MobileCardRow>
                    <MobileCardRow label={t('When')}>{reqWhen(r, t)}</MobileCardRow>
                    <MobileCardRow label={t('Estimated')}>
                      <Money sar={r.amountHalalas / 100} className="font-semibold text-heading" />
                    </MobileCardRow>
                    <MobileCardRow label={t('Select')}>
                      <input
                        type="checkbox"
                        aria-label={`${t('Select')} ${r.code}`}
                        checked={!!selected[r.ref]}
                        onChange={() => setSelected((s) => ({ ...s, [r.ref]: !s[r.ref] }))}
                        onClick={(event) => event.stopPropagation()}
                        className="h-[15px] w-[15px] cursor-pointer accent-salis-blue"
                      />
                    </MobileCardRow>
                  </MobileCard>
                )
              })}
            </MobileList>
          )}

          {selectedRows.length ? (
            <div className="flex items-center gap-2 rounded-lg border border-salis-blue/[.22] bg-salis-blue/[.05] py-1 ps-3 pe-1.5">
              <span className="text-xs font-semibold text-salis-blue">
                <span dir="ltr" className="font-mono">
                  {selectedRows.length}
                </span>{' '}
                {t('selected')}
              </span>
              {mayDecide ? (
                <Button
                  size="sm"
                  disabled={!api || busy}
                  onClick={() => void approveSelected()}
                >
                  {t('Approve')}
                </Button>
              ) : null}
            </div>
          ) : null}

          {mayCreate ? (
            <MobileActionBar
              primary={
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  onClick={() => setCreating(true)}
                >
                  <Icon name="Plus" size={18} />
                  {t('New Requisition')}
                </Button>
              }
            />
          ) : null}
        </PhoneBoard>
        {creatingModal}
        {detailModal}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="ClipboardList"
        title={t('Requisitions')}
        subtitle={t('Requests raised by branches awaiting procurement action')}
        actions={
          <>
            <Button variant="outline" size="md" onClick={exportCsv}>
              <Icon name="Download" size={15} />
              {t('Export')}
            </Button>
            {mayCreate ? (
              <Button size="md" onClick={() => setCreating(true)}>
                <Icon name="Plus" size={15} />
                {t('New Requisition')}
              </Button>
            ) : null}
          </>
        }
      />

      {unavailable ? <ReadOnlyNotice message={t(unavailable)} /> : null}

      <div className="flex flex-wrap items-center gap-2">
        <ChipGroup label={t('Status')}>
          {REQ_TABS.map((option) => {
            const count =
              option === 'all'
                ? requisitions.length
                : requisitions.filter((r) => r.status === option).length
            const label = option === 'all' ? 'All' : reqStatusLabel(option as ReqStatus)
            return (
              <Chip key={option} label={`${t(label)} ${count}`} selected={tab === option} onToggle={() => { setTab(option); setSelected({}) }} />
            )
          })}
        </ChipGroup>
        <span className="flex-1" />
        {selectedRows.length ? (
          <div className="flex items-center gap-2 rounded-lg border border-salis-blue/[.22] bg-salis-blue/[.05] py-1 ps-3 pe-1.5">
            <span className="text-xs font-semibold text-salis-blue">
              <span dir="ltr" className="font-mono">
                {selectedRows.length}
              </span>{' '}
              {t('selected')}
            </span>
            {mayDecide ? (
              <Button size="sm" disabled={!api || busy} onClick={() => void approveSelected()}>
                {t('Approve')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="max-w-[340px]">
        <label className="block">
          <span className="sr-only">{t('Search requisitions')}</span>
          <Input
            icon={<Icon name="Search" size={14} />}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('Search requisitions...')}
            inputSize="sm"
          />
        </label>
      </div>

      {isError ? (
        <ErrorState title={t("Couldn't load requisitions")} onRetry={() => void liveQuery.refetch()} />
      ) : (
        <DataTable
          caption="Procurement requisitions"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.ref}
          loading={isLoading}
          onRowClick={(r) => setOpenRef(r.ref)}
          mobileCard={(r) => {
            const [bg, fg] = reqTone(r.status)
            return (
              <>
                <MobileCardHeader
                  title={r.code}
                  code
                  trailing={
                    <Badge background={bg} color={fg}>
                      {t(reqStatusLabel(r.status))}
                    </Badge>
                  }
                />
                <MobileCardRow>{t(r.requester)}</MobileCardRow>
                {r.department ? (
                  <MobileCardRow label={t('Department')}>{t(r.department)}</MobileCardRow>
                ) : null}
                <MobileCardRow label={t('Estimated')}>
                  <Money sar={r.amountHalalas / 100} className="font-semibold text-heading" />
                </MobileCardRow>
              </>
            )
          }}
          footer={
            rows.length ? (
              <TableFooter
                summary={
                  <>
                    {t('Showing')}{' '}
                    <span dir="ltr" className="font-mono">
                      1–{rows.length}
                    </span>{' '}
                    {t('of')}{' '}
                    <span dir="ltr" className="font-mono">
                      {rows.length}
                    </span>
                  </>
                }
              />
            ) : undefined
          }
          empty={
            <EmptyState
              icon="ClipboardList"
              title={t('Nothing to review')}
              description={t('No requisitions in this state. New requests from branches will appear here.')}
            />
          }
        />
      )}

      {creatingModal}
      {detailModal}
    </>
  )
}
