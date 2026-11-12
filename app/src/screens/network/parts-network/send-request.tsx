// Design: project/workshop-flow/PartsRequest.dc.html
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Field, Form, FormErrorSummary } from '@/components/ui/Form'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { PARTS_STAGES, WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { useToast } from '@/components/ui/Toast'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { availableOf } from '../../feature/inventory/part-row'
import { partsFlowHrefs } from '../parts-flow'
import { URGENCY_OPTIONS, memberOptions, useRequestForm } from './bits'

/** Parts request (`PartsNetwork.SendRequest`, `/parts-network/send-request`)
 *  — the workshop-flow board `PartsRequest{,.Mobile}.dc.html`, stage one of
 *  the parts flow (request → supplier quotes → purchase order → receive).
 *
 *  It writes one `partsNetworkRequests` row through `useRequestForm`, the same
 *  definition the rest of the network screens share, so what this page
 *  accepts is exactly what `partsNetworkRequestCreate` accepts.
 *
 *  WHAT IS REAL beyond the form: once «Our SKU» names a part, its stock here
 *  is looked up in this workshop's own `parts` collection (the server search
 *  over name and SKU, narrowed to the exact SKU) and drawn as the board's
 *  availability chip, with the part's zone when it has one. A role without
 *  `inventory:v` is not shown stock at all rather than shown an error.
 *
 *  NOTHING IS TRANSMITTED. `server/drizzle/0024_parts_network.sql` records
 *  that no transport to another organization exists: the request is this
 *  workshop's own record of what it asked for. The page says so beside the
 *  confirm action instead of claiming a send, and the action reads «Confirm
 *  request» for the same reason.
 *
 *  Left out because nothing can serve them, recorded in WAVE-0: more than one
 *  part per request (a request row holds one part), the per-line source
 *  choice (reserve from stock, transfer from a branch, take from a purchase
 *  order), accepted brands, regions, the request code in the header (assigned
 *  by the server on save), and the «reserved to the job immediately» line.
 *
 *  Phone: `MobileSubHeader` back to the network, the four-segment stage bar,
 *  one scroller, the confirm in `MobileActionBar`. The route is in
 *  `OWNS_MOBILE_CHROME`. */
const BACK_TO = '/parts-network'
const STAGE = 'Parts request'

export function PartsNetworkSendRequest() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const navigate = useNavigate()
  const toast = useToast()
  /* Read through the seam in this screen's own body: the member picker needs
   * the directory, and it is also what makes this screen data-backed rather
   * than a form floating above nothing. */
  const members = useCollection('partsNetworkMembers')
  const mayCreate = can('network', 'c')
  const mayReadStock = can('inventory', 'v')

  const { form } = useRequestForm({
    onDone: (partName) => {
      toast.show({ title: t('Parts request recorded'), description: partName })
      navigate('/parts-network/requests')
    },
  })

  if (members.isError) {
    return <ErrorState description={members.error?.message} onRetry={() => void members.refetch()} />
  }

  const memberRows = members.data ?? []
  /* Loaded, and the directory holds nobody: the request can still be
   * recorded, against the whole network. */
  const emptyDirectory = !members.isLoading && memberRows.length === 0

  const confirmButton = (
    <Button
      type="submit"
      size="lg"
      disabled={form.pending}
      loading={form.pending}
      className="min-h-[52px] w-full text-[15px]"
    >
      <Icon name="Send" size={16} />
      {form.pending ? t('Sending...') : t('Confirm request')}
    </Button>
  )

  const partCard = (
    <Card className="flex flex-col gap-4 rounded-xl p-5 sm:px-6">
      <FormErrorSummary />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-4 gap-y-1">
        <Field name="partName" label="Part Name" required placeholder={t('Brake Pads (Front)')} size="lg" />
        <Field name="partNumber" label="Part Number" placeholder="BP-FR-220" size="lg" />
        <Field
          name="partSku"
          label="Our SKU"
          hint={t('If we stock this part, its SKU in our own inventory.')}
          size="lg"
        />
        <Field name="qty" label="Quantity" required size="lg" />
      </div>
      {mayReadStock ? <StockHere sku={String(form.values.partSku ?? '')} /> : null}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-4 gap-y-1 border-t border-border pt-4">
        <Field name="vehicleInfo" label="Vehicle" placeholder={t('Toyota Camry 2022')} size="lg" />
        <Field name="jobCode" label="Job Card" placeholder="A3F8B2C1" size="lg" />
      </div>
    </Card>
  )

  const networkCard = (
    <Card className="flex flex-col gap-3 rounded-xl p-5 sm:p-6">
      <SectionTitle en="Request quotes from the network" />
      <Field
        name="memberId"
        label="Send To"
        kind="select"
        options={[{ value: '', label: 'Everyone in the network' }, ...memberOptions(memberRows)]}
        hint={t('Leave as Everyone to broadcast the request to the whole network.')}
        size="lg"
      />
      {members.isLoading ? <Loading inline label="Loading network members…" /> : null}
      {emptyDirectory ? (
        <p className="m-0 flex items-start gap-2 text-[13px] text-muted">
          <Icon name="Info" size={15} className="mt-0.5 flex-shrink-0" />
          <span>
            {t('Your network directory has no members yet, so the request is recorded for the whole network.')}{' '}
            <Link to="/parts-network/members" className="font-semibold text-link">
              {t('Network Members')}
            </Link>
          </span>
        </p>
      ) : null}
      <Field name="urgency" label="Urgency" kind="select" options={URGENCY_OPTIONS} size="lg" />
      <Field name="neededBy" label="Needed By" kind="date" size="lg" />
      <Field
        name="notes"
        label="Notes to supplier"
        kind="textarea"
        rows={2}
        placeholder={t('e.g. warranty card required')}
      />
    </Card>
  )

  const honesty = (
    <p className="m-0 flex items-start gap-2 text-xs text-muted">
      <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0" />
      <span>
        {t(
          'This records the request in your network ledger. SALIS has no connection to members’ systems, so it does not send it to them: contact them as you normally do.',
        )}
      </span>
    </p>
  )

  if (isMobile) {
    const n = PARTS_STAGES.indexOf(STAGE) + 1
    return (
      <>
        <MobileSubHeader
          backTo={BACK_TO}
          title={t('Parts request')}
          subtitle={`${n} ${t('of')} ${PARTS_STAGES.length}`}
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at
                   a phone width, as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <StageProgressBar current={n} total={PARTS_STAGES.length} className="flex-shrink-0 border-b border-border bg-card py-2.5" />
        {mayCreate ? (
          <Form form={form} className="min-h-0 flex-1 gap-0">
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
              <SectionTitle en="Requested part & availability" />
              {partCard}
              {networkCard}
              {honesty}
            </div>
            <MobileActionBar primary={confirmButton} />
          </Form>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
            <SectionTitle en="Requested part & availability" />
            <ReadOnlyNotice message={t('You may view network requests but not send one.')} />
          </div>
        )}
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to={BACK_TO} className="text-muted no-underline hover:text-salis-blue">
          {t('Parts Network')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Parts request')}
        </span>
      </nav>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Parts request')}</h1>
        <span className="text-[15px] text-muted">{t('Ask the network for a price on a part')}</span>
      </div>
      <WorkflowStepper flow="parts" current={STAGE} hrefs={partsFlowHrefs()} />
      {mayCreate ? (
        <Form form={form} className="flex-row flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
            <SectionTitle en="Requested part & availability" />
            {partCard}
          </div>
          <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
            {networkCard}
            {confirmButton}
            {honesty}
          </aside>
        </Form>
      ) : (
        <div className="flex flex-col gap-4">
          <SectionTitle en="Requested part & availability" />
          <ReadOnlyNotice message={t('You may view network requests but not send one.')} />
        </div>
      )}
    </div>
  )
}

/** The board's section heading: the title in the display face. */
function SectionTitle({ en }: { en: string }) {
  const { t } = usePreferences()
  return <h2 className="m-0 font-display text-xl font-bold leading-7 text-heading">{t(en)}</h2>
}

/** The board's availability chip, for the SKU in «Our SKU»: this workshop's
 *  own stock of that part. A SKU that matches no part says so; nothing is
 *  shown before a SKU is typed. The lookup waits for typing to settle. */
function StockHere({ sku }: { sku: string }) {
  const { t } = usePreferences()
  const settled = useDebouncedValue(sku.trim(), 350)
  const lookup = useCollection('parts', { q: settled, pageSize: MAX_PAGE_SIZE }, { enabled: settled.length > 0 })

  let body: ReactNode
  if (!settled) {
    body = <span className="text-[13px] text-muted">{t('Enter our SKU to see the stock here.')}</span>
  } else if (lookup.isError) {
    body = (
      <span role="alert" className="flex flex-wrap items-center gap-2 text-[13px] text-orange-ink">
        <Icon name="AlertTriangle" size={15} className="flex-shrink-0" />
        {t('Stock could not be checked')}
        <Button size="sm" variant="secondary" onClick={() => void lookup.refetch()}>
          <Icon name="RefreshCw" size={13} />
          {t('Retry')}
        </Button>
      </span>
    )
  } else if (lookup.isLoading || !lookup.data) {
    body = <Loading inline label="Checking stock…" />
  } else {
    const wanted = settled.toLowerCase()
    const part = lookup.data.find((row) => row.sku.toLowerCase() === wanted)
    if (!part) {
      body = <Chip tone="neutral">{t('Not in our inventory')}</Chip>
    } else {
      const available = availableOf(part) ?? 0
      body = (
        <>
          <Chip tone={available > 0 ? 'neutral' : 'orange'}>
            {t(available > 0 ? 'In stock' : 'Out of stock')} ·{' '}
            <span dir="ltr" className="font-mono">
              {available}
            </span>
          </Chip>
          {part.zoneCode ? (
            <span className="text-[13px] text-muted">
              {t('Zone')}{' '}
              <span dir="ltr" className="font-mono font-semibold text-heading">
                {part.zoneCode}
              </span>
            </span>
          ) : null}
        </>
      )
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3" data-testid="parts-request-stock">
      <span className="text-[13px] font-semibold text-muted">{t('Stock here')}</span>
      {body}
    </div>
  )
}

function Chip({ tone, children }: { tone: 'neutral' | 'orange'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center whitespace-nowrap rounded-full px-3 text-xs font-semibold',
        tone === 'orange' ? 'bg-salis-orange text-on-orange' : 'bg-chip text-heading',
      )}
    >
      {children}
    </span>
  )
}
