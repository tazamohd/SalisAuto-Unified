// Design: project/workshop-flow/PartsQuotes.dc.html
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useModal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { partsNetwork } from '@/data/repository'
import { MAX_PAGE_SIZE, RepositoryError, useCollection, useUpdate } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../../registry/writes'
import type { Member, NetworkRequest, Quotation } from './bits'
import {
  QuoteCard,
  ReplyCount,
  SelectedQuote,
  SortTabs,
  bestQuotation,
  daysUntil,
  groupByRequest,
  quoteTags,
  quoteTotal,
  sortQuotations,
  type SortKey,
} from './quotations-parts'
import { CAN_ACCEPT_LIVE, useNetworkErrors } from './shared'

/** Quotations (`PartsNetwork.Quotations`, `/parts-network/quotations`), drawn
 *  to the workshop-flow board `PartsQuotes{,.Mobile}.dc.html` — «عروض
 *  الموردين · Supplier quotes».
 *
 *  The board compares the quotes for one parts request; this route holds the
 *  quotes for all of them. So the quotations are grouped by request, a picker
 *  chooses the request (kept in `?request=` so a link can open one), and the
 *  board's comparison is drawn for it. The request still waiting on a decision
 *  comes first. `/parts-quotes/:requestId` is the same comparison inside the
 *  parts flow, reached from the request code here.
 *
 *  Desktop, in a `max-w-[1240px]` column: breadcrumb with the request code,
 *  the title with the reply count, the picker, then the sort rail and the quote
 *  cards beside «Selected». Phone: `MobileSubHeader` over the picker and count
 *  over one scroller of cards over `MobileActionBar` (total and Accept & Order).
 *  `/parts-network/quotations` is in `OWNS_MOBILE_CHROME`.
 *
 *  Real, from the quotation, its request and the quoting member: name, city and
 *  rating; the price of every request line (migration 0155), with what the
 *  member has and a short or not-quoted tag per line; the quote total by the
 *  contract's rule (`partsNetworkQuotationCoverage`: Σ min(requested,
 *  available) × price over the priced lines); condition; lead time against the
 *  request's needed-by date; warranty; status.
 *
 *  «Create PO» is the existing Accept & Order: `POST
 *  /parts-network/quotations/:id/accept` rejects the siblings, orders the
 *  request and raises the network order in one transaction. It commits money,
 *  so it takes `network:a`, and it is live-only — on the fixtures the screen
 *  says so rather than offering a button that cannot work. Reject (`network:e`)
 *  is kept from the screen before the port and sits where the board draws
 *  «Counter-offer».
 *
 *  Not drawn because nothing serves them (recorded in WAVE-0): Counter-offer
 *  (no route or field), brand and origin, the invited-supplier count, the
 *  not-yet-replied row and the closing time, the suggestion panel, the VAT
 *  preview (a network order carries no VAT line) and the margin against the
 *  customer price, and the parts-flow stepper. */
export function PartsNetworkQuotations() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const [params, setParams] = useSearchParams()

  const update = useUpdate('partsNetworkQuotations')
  const quotations = useCollection('partsNetworkQuotations', { pageSize: MAX_PAGE_SIZE })
  const requests = useCollection('partsNetworkRequests', { pageSize: MAX_PAGE_SIZE })
  const members = useCollection('partsNetworkMembers', { pageSize: MAX_PAGE_SIZE })
  const failure = useNetworkErrors(quotations, requests)

  const mayEdit = can('network', 'e')
  /* Accepting commits money, so it takes approval authority on the module —
   * `a`, not `e`. Under the enforced matrix that is owner, procurement and
   * test: a Branch Manager or a Parts Manager may compare quotes and reject
   * one, but not place the order. */
  const mayAccept = can('network', 'a')

  const [sort, setSort] = useState<SortKey>('fit')
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const groups = useMemo(
    () => groupByRequest(quotations.data ?? [], requests.data ?? []),
    [quotations.data, requests.data],
  )
  const memberById = useMemo(() => {
    const map = new Map<string, Member>()
    for (const m of members.data ?? []) {
      const id = rowId(m)
      if (id) map.set(id, m)
    }
    return map
  }, [members.data])

  const wanted = params.get('request')
  const group = groups.find((g) => g.requestId === wanted || g.request?.code === wanted) ?? groups[0]
  const request = group?.request
  const quotes = useMemo(() => group?.quotes ?? [], [group])
  const daysLeft = daysUntil(request?.neededBy, new Date())
  const ratingOf = (q: Quotation) => (q.memberId ? (memberById.get(q.memberId)?.rating ?? null) : null)
  const ordered = sortQuotations(quotes, sort, ratingOf, daysLeft, (q) => quoteTotal(q, request))
  const tags = quoteTags(quotes, request)

  /* The pick is honoured only while it is a pending quote of the request on
   * screen; otherwise the cheapest pending quote that covers the request,
   * else the accepted one, so a decided request still shows what it chose. */
  const best = bestQuotation(quotes, request)
  const selected =
    quotes.find((q) => rowId(q) === picked && q.status === 'pending') ??
    best ??
    quotes.find((q) => q.status === 'accepted') ??
    null
  const selectedId = selected ? (rowId(selected) ?? selected.code) : null
  const selectedOpen = selected?.status === 'pending'

  const pickRequest = (requestId: string) => {
    const next = groups.find((g) => g.requestId === requestId)
    setPicked(null)
    setParams(
      (current) => {
        const out = new URLSearchParams(current)
        out.set('request', next?.request?.code ?? requestId)
        return out
      },
      { replace: true },
    )
  }

  const refetch = async () => {
    await Promise.all([quotations.refetch(), requests.refetch()])
  }

  const handleAccept = async () => {
    const id = selected ? rowId(selected) : undefined
    if (!selected || !id || !partsNetwork) return
    const agreed = await confirm({
      title: t('Accept Quotation?'),
      description: t(
        'Accepting places the order with this member and rejects every other quotation on the request.',
      ),
      icon: 'Check',
      confirmLabel: t('Accept & Order'),
      variant: 'lifecycle',
    })
    if (!agreed) return
    setBusy(true)
    try {
      const result = await partsNetwork.acceptQuotation(id)
      await refetch()
      toast.show({ title: t('Order placed'), description: `${result.order.code} — ${selected.memberName}` })
    } catch (cause) {
      toast.show({
        title: t('Could not accept quotation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleReject = async () => {
    const id = selected ? rowId(selected) : undefined
    if (!selected || !id) return
    setBusy(true)
    try {
      await update.mutateAsync({ id, patch: { status: 'rejected' } as Partial<Quotation> })
      setPicked(null)
      toast.show({ title: t('Quotation rejected'), description: selected.memberName })
    } catch (cause) {
      toast.show({
        title: t('Could not update quotation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  /* Absent, not disabled, when the action can never work here — without the
   * live server, or without approval authority — and the notice below says
   * why. Disabled only while the selection is not an open quote. */
  const acceptButton =
    mayAccept && CAN_ACCEPT_LIVE && selected ? (
      <Button
        size={isMobile ? 'lg' : 'md'}
        className="w-full"
        loading={busy}
        disabled={!selectedOpen}
        onClick={() => void handleAccept()}
      >
        <Icon name="Check" size={16} />
        {t('Accept & Order')}
      </Button>
    ) : null
  const rejectButton =
    mayEdit && selected ? (
      <Button
        variant="secondary"
        size={isMobile ? 'lg' : 'md'}
        className={isMobile ? undefined : 'w-full'}
        disabled={!selectedOpen || busy}
        onClick={() => void handleReject()}
      >
        <Icon name="X" size={16} />
        {t('Reject')}
      </Button>
    ) : null

  const notices = (
    <>
      {mayAccept && !CAN_ACCEPT_LIVE ? (
        <ReadOnlyNotice
          message={t(
            'Accepting a quotation places the order and rejects the others in one server transaction, so it needs a live connection.',
          )}
        />
      ) : null}
      {mayAccept ? null : (
        <ReadOnlyNotice message={t('Placing an order against a quotation needs approval authority on the network.')} />
      )}
    </>
  )

  const picker =
    groups.length > 0 ? (
      <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold text-heading">
        {t('Parts request')}
        <Select
          value={group?.requestId ?? ''}
          onChange={(event) => pickRequest(event.target.value)}
          className="w-full desktop:max-w-[480px]"
        >
          {groups.map((g) => (
            <option key={g.requestId} value={g.requestId}>
              {g.request
                ? `${g.request.code} · ${requestLabel(g.request, t)} (${g.quotes.length})`
                : `${t('Unknown request')} (${g.quotes.length})`}
            </option>
          ))}
        </Select>
      </label>
    ) : null

  const cards = (compact: boolean) => (
    <div role="radiogroup" aria-label={t('Choose a quote')} className="flex flex-col gap-3">
      {ordered.map((q) => {
        const id = rowId(q) ?? q.code
        return (
          <QuoteCard
            key={id}
            quote={q}
            request={request}
            member={q.memberId ? memberById.get(q.memberId) : undefined}
            daysLeft={daysLeft}
            selected={id === selectedId}
            onPick={() => setPicked(id)}
            tags={tags}
            compact={compact}
          />
        )
      })}
    </div>
  )

  const loading = quotations.isLoading || requests.isLoading
  const state = failure ? (
    <ErrorState description={failure} onRetry={() => void refetch()} />
  ) : loading ? (
    <Loading />
  ) : groups.length === 0 ? (
    <EmptyState
      icon="FileText"
      title={t('No quotations yet')}
      description={t('Quotes appear here once a member answers one of your requests.')}
    />
  ) : null

  const subtitle = request ? requestLabel(request, t) : t('Compare quotes received from the network')

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/parts-network"
          title={t('Supplier quotes')}
          subtitle={subtitle}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at a
                   phone width, as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        {state ? null : (
          <div className="flex flex-shrink-0 flex-col gap-2 border-b border-border bg-card px-4 py-3 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
            {picker}
            <ReplyCount quotes={quotes} className="self-start" />
          </div>
        )}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          {notices}
          {state ?? cards(true)}
        </div>
        {!state && selected ? (
          <MobileActionBar
            secondary={rejectButton}
            primary={
              <div className="flex flex-col gap-2">
                <span className="flex justify-between gap-3 text-[13px] text-body">
                  <span>{t('Order total')}</span>
                  <Money halalas={quoteTotal(selected, request)} className="font-semibold text-heading" />
                </span>
                {acceptButton}
              </div>
            }
          />
        ) : null}
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
          <Link to="/parts-network" className="text-muted no-underline hover:text-salis-blue">
            {t('Parts Network')}
          </Link>
          <span aria-hidden>/</span>
          <span aria-current="page" className="truncate font-semibold text-heading">
            {t('Quotations')}
          </span>
        </nav>
        {request ? <MonoId id={request.code} to={`/parts-quotes/${encodeURIComponent(request.code)}`} /> : null}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Supplier quotes')}</h1>
          <span className="text-[15px] text-muted">{subtitle}</span>
        </div>
        {state ? null : <ReplyCount quotes={quotes} />}
      </div>

      {state ? null : picker}
      {notices}

      {state ? (
        <div className="rounded-xl border border-border bg-card p-6">{state}</div>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
            <SortTabs active={sort} onPick={setSort} />
            {cards(false)}
          </div>
          <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
            <SelectedQuote quote={selected} request={request}>
              {acceptButton || rejectButton ? (
                <div className="mt-1.5 flex flex-col gap-2">
                  {acceptButton}
                  {rejectButton}
                </div>
              ) : null}
            </SelectedQuote>
          </aside>
        </div>
      )}
    </div>
  )
}

/** A request as one line of text: «Brake pads × 4» for one part, «Brake pads
 *  × 4 +2 more» when it carries more lines. Line 1 is the header summary's
 *  part, so the quantity shown is line 1's, not the summed header `qty`. */
function requestLabel(request: NetworkRequest, t: (key: string) => string): string {
  const first = request.lines[0]
  const head = `${first?.partName ?? request.partName} × ${first?.qty ?? request.qty}`
  return request.lineCount > 1 ? `${head} ${t('+%n more').replace('%n', String(request.lineCount - 1))}` : head
}
