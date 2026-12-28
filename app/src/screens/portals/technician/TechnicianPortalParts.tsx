import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { MobileCardHeader, MobileCardRow, MobileFilterPills } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { EmptyState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useWholeCollection } from '@/data/useCollection'
import { portalApi, type PartRequest, type TechnicianParts } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'
import { errorText } from '@/lib/errorMessage'
import { isOpen } from '../portal-data'
import type { JobRow } from '@/screens/workshop/stages'
import { PART_REQUEST_BADGE, PART_REQUEST_LABEL } from './part-request-status'

/* Technician Portal — Parts (BLK-013 wave 2, pack AE; GL-05).
 *
 * Reads `GET /portal/technician/parts`:
 *
 *   - part lines quoted on an estimate for the job (what the job needs),
 *   - part lines billed on the job's invoice (what was fitted),
 *   - parts-network requests raised for the job, and
 *   - the technician's own requests for more parts (GL-05), with where each
 *     one is: requested, approved, declined or issued.
 *
 * A technician raises a request here (`POST /portal/technician/part-requests`)
 * on one of their own open jobs, with a quantity and a reason. An approver the
 * organization names decides it (D-096) and the storekeeper issues it from
 * stock; both happen on the staff side, not here.
 *
 * Every row is reached through the technician's own records — `r_own` on
 * `job_cards` and `job_part_requests` — so another technician's parts never
 * appear. No prices: a technician fits parts, and cost and margin are hidden
 * from the role. */
type Line = TechnicianParts['lines'][number]

/** No step links: an empty href renders the step as a named, unlinked item. */
const TECHNICIAN_PARTS_HREFS = {
  'Parts request': '',
  'Supplier quotes': '',
  'Purchase order': '',
  'Receive & issue': '',
} as const
type NetworkRequest = TechnicianParts['networkRequests'][number]

/** The phone's four sections, in the order a technician wants them: raise a
 *  request, then where their own requests got to, then what is on the jobs. */
type PartsSection = 'request' | 'own' | 'lines' | 'network'

export function TechnicianPortalParts() {
  const { t } = usePreferences()
  /* The job the technician came from, when they came from one: the portal's
   * current job sends them here to ask for parts `for that job`, so the form
   * opens on it instead of on an empty picker. */
  const [searchParams] = useSearchParams()
  const wanted = searchParams.get('job')
  const isMobile = useIsMobile()
  const [section, setSection] = useState<PartsSection>('request')
  /* Every job the technician holds, not the first page: the portal's queue
   * reads the whole set, so the job it links here may sit past row 25, and
   * the row-level scope keeps this to the technician's own jobs. */
  const jobs = useWholeCollection('jobs')
  /* The technician's own cards that are still open, by the one shared rule
   * (isOpen: not finished, not cancelled) - the same rule the job timer uses,
   * and the server's assigned rule (4.3.1) with the finished cards left out.
   * The two screens used to decide in the browser, each its own way. */
  /* The parts this organization carries. The technician picks the part from
   * the catalogue rather than typing a SKU — the whole collection, not one
   * page, because a part past row 25 is still a part they work with, and
   * the server resolves what they pick. */
  const catalogue = useWholeCollection('parts')
  const openJobs = useMemo(() => {
    const rows = (jobs.data ?? []) as unknown as JobRow[]
    return rows
      .filter(isOpen)
      .map((job) => ({ _id: job._id ?? job.id, id: job.id, veh: job.veh }))
  }, [jobs.data])
  /* The picker carries the row id; the link carries the job code. Both name
   * the same job, so either answers. A code that is not one of this
   * technician's open jobs preselects nothing — the picker still lists only
   * their own jobs. */
  const preselected = useMemo(
    () => openJobs.find((row) => row.id === wanted || row._id === wanted)?._id ?? null,
    [openJobs, wanted],
  )
  const parts = useQuery<TechnicianParts>({
    queryKey: ['portal', 'technician', 'parts'],
    queryFn: () => portalApi!.technicianParts(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="Package" title={t('Parts Requests')} subtitle={t('Parts on the jobs assigned to you')}>
      {/* Stage 1 of the parts flow. The later stages are staff screens a
       * technician holds no grant on, so the rail names them without linking. */}
      <WorkflowStepper flow="parts" current="Parts request" hrefs={TECHNICIAN_PARTS_HREFS} />
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/parts" />)
  if (parts.isError) return frame(<PortalLoadError error={parts.error} onRetry={() => void parts.refetch()} />)
  if (parts.isLoading || !parts.data) return frame(<Loading />)

  const sourceLabel = (line: Line) => (line.source === 'estimate' ? t('Quoted on estimate') : t('Billed on invoice'))
  const lineColumns: Column<Line>[] = [
    { header: 'Job Card', kind: 'id', cell: (l) => l.jobCode },
    { header: 'Vehicle', cell: (l) => l.vehicle },
    { header: 'Part', cell: (l) => l.description },
    { header: 'SKU', cell: (l) => (l.partSku ? <span dir="ltr" className="font-mono">{l.partSku}</span> : '—') },
    { header: 'Qty', cell: (l) => l.qty },
    { header: 'Source', cell: (l) => sourceLabel(l) },
    { header: 'Status', cell: (l) => <StatusBadge value={l.documentStatus} label={t(l.documentStatus)} /> },
  ]
  const ownColumns: Column<PartRequest>[] = [
    { header: 'Request', kind: 'id', cell: (r) => r.code },
    { header: 'Job Card', kind: 'id', cell: (r) => r.jobCode },
    { header: 'Part', cell: (r) => r.description },
    { header: 'Qty', cell: (r) => r.qty },
    { header: 'Reason', cell: (r) => r.reason },
    { header: 'Status', cell: (r) => <StatusBadge value={PART_REQUEST_BADGE[r.status]} label={t(PART_REQUEST_LABEL[r.status])} /> },
    { header: 'Note', cell: (r) => r.decisionNote ?? '—' },
  ]
  const requestColumns: Column<NetworkRequest>[] = [
    { header: 'Request', kind: 'id', cell: (r) => r.code },
    { header: 'Job Card', kind: 'id', cell: (r) => r.jobCode },
    { header: 'Part', cell: (r) => r.partName },
    { header: 'Qty', cell: (r) => r.qty },
    { header: 'Status', cell: (r) => <StatusBadge value={r.status} label={t(r.status)} /> },
  ]

  const ownRequests = parts.data.partRequests

  const requestCard = (
    <Card dense>
      <h2 className="mb-3 mt-0 font-display text-base font-bold text-heading"><Bilingual en="Request more parts" inline /></h2>
      {openJobs.length === 0 ? (
        <EmptyState icon="Package" title={t('No open jobs to request parts for')} description={t('Parts can be requested on your jobs that are pending or in progress.')} />
      ) : (
        <PartRequestForm
          jobs={openJobs}
          selected={preselected}
          stacked={isMobile}
          catalogue={catalogue.data ?? []}
        />
      )}
    </Card>
  )

  const ownCard = (
    <Card dense>
      <h2 className="mb-3 mt-0 font-display text-base font-bold text-heading"><Bilingual en="Your part requests" inline /></h2>
      {ownRequests.length === 0 ? (
        <EmptyState icon="ClipboardList" title={t('No part requests yet')} description={t('Parts you request appear here with their approval and issue status.')} />
      ) : (
        <DataTable
          caption="Your part requests"
          columns={ownColumns}
          rows={ownRequests}
          rowKey={(r) => r.id}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.description} trailing={<StatusBadge value={PART_REQUEST_BADGE[r.status]} label={t(PART_REQUEST_LABEL[r.status])} />} />
              <MobileCardRow label={t('Job Card')} value={r.jobCode} />
              <MobileCardRow label={t('Qty')} value={String(r.qty)} />
              <MobileCardRow label={t('Reason')} value={r.reason} />
              {r.decisionNote ? <MobileCardRow label={t('Note')} value={r.decisionNote} /> : null}
            </>
          )}
        />
      )}
    </Card>
  )

  const linesCard = (
    <Card dense>
      <h2 className="mb-3 mt-0 font-display text-base font-bold text-heading"><Bilingual en="Parts on your jobs" inline /></h2>
      {parts.data.lines.length === 0 ? (
        <EmptyState icon="Package" title={t('No parts on your jobs yet')} description={t('Parts quoted or billed on the jobs assigned to you appear here.')} />
      ) : (
        <DataTable
          caption="Parts on your jobs"
          columns={lineColumns}
          rows={parts.data.lines}
          rowKey={(l) => `${l.source}-${l.documentCode}-${l.description}-${l.partSku ?? ''}`}
          mobileCard={(l) => (
            <>
              <MobileCardHeader title={l.description} trailing={<StatusBadge value={l.documentStatus} label={t(l.documentStatus)} />} />
              <MobileCardRow label={t('Job Card')} value={l.jobCode} />
              <MobileCardRow label={t('Qty')} value={String(l.qty)} />
              <MobileCardRow label={t('Source')} value={sourceLabel(l)} />
            </>
          )}
        />
      )}
    </Card>
  )

  const networkCard = (
    <Card dense>
      <h2 className="mb-3 mt-0 font-display text-base font-bold text-heading"><Bilingual en="Parts network requests for your jobs" inline /></h2>
      {parts.data.networkRequests.length === 0 ? (
        <EmptyState icon="Network" title={t('No network requests for your jobs')} description={t('Parts the workshop sources from the network for your jobs appear here.')} />
      ) : (
        <DataTable
          caption="Parts network requests for your jobs"
          columns={requestColumns}
          rows={parts.data.networkRequests}
          rowKey={(r) => r.code}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.partName} trailing={<StatusBadge value={r.status} label={t(r.status)} />} />
              <MobileCardRow label={t('Job Card')} value={r.jobCode} />
              <MobileCardRow label={t('Qty')} value={String(r.qty)} />
            </>
          )}
        />
      )}
    </Card>
  )

  /* A phone shows one section at a time, chosen on the design's pill rail:
   * four stacked card lists on a 390px screen is a page a technician has to
   * scroll through to reach the one thing they came for, and the counts on the
   * pills say what is in each without opening it. */
  if (isMobile) {
    const sections: Record<PartsSection, ReactNode> = {
      request: requestCard,
      own: ownCard,
      lines: linesCard,
      network: networkCard,
    }
    return frame(
      <>
        <MobileFilterPills
          label="Parts sections"
          active={section}
          onPick={(id) => setSection(id as PartsSection)}
          pills={[
            { id: 'request', label: 'Request' },
            { id: 'own', label: 'Yours', count: ownRequests.length },
            { id: 'lines', label: 'On your jobs', count: parts.data.lines.length },
            { id: 'network', label: 'Network', count: parts.data.networkRequests.length },
          ]}
        />
        {sections[section]}
      </>,
    )
  }

  return frame(
    <>
      {requestCard}
      {ownCard}
      {linesCard}
      {networkCard}
    </>,
  )
}

/** The request form: one of the technician's open jobs, what they need, how
 *  many, and why. The server re-checks every field and the job's ownership. */
function PartRequestForm({
  jobs,
  selected,
  stacked,
  catalogue,
}: {
  jobs: Array<{ _id: string; id: string; veh: string }>
  /** The job to open the picker on, when the technician arrived from one. */
  selected?: string | null
  /** One field per row — a phone has no room for two. */
  stacked?: boolean
  /** The parts this organization carries, for the picker. */
  catalogue: readonly { sku: string; name: string }[]
}) {
  const { t, language } = usePreferences()
  const queryClient = useQueryClient()
  const [jobCardId, setJobCardId] = useState(selected ?? '')
  const [description, setDescription] = useState('')
  const [partSku, setPartSku] = useState('')
  const [qty, setQty] = useState('1')
  const [reason, setReason] = useState('')
  const [sent, setSent] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: () =>
      portalApi!.createPartRequest({
        jobCardId,
        description: description.trim(),
        ...(partSku.trim() ? { partSku: partSku.trim() } : {}),
        qty: Number(qty),
        reason: reason.trim(),
      }),
    onSuccess: (created) => {
      setSent(created.code)
      setDescription('')
      setPartSku('')
      setQty('1')
      setReason('')
      void queryClient.invalidateQueries({ queryKey: ['portal', 'technician', 'parts'] })
    },
  })

  /* A different job in the URL — the technician opened another job's parts
   * from the portal — moves the picker with it. The technician's own choice
   * is left alone: this only fires when the link's job changes. */
  useEffect(() => {
    if (selected) setJobCardId(selected)
  }, [selected])

  /* The request travels with the catalogue part's own name. Picking a part
   * fills an empty description from the catalogue, and replaces a wording
   * that only echoed the previous pick; a wording the technician typed for
   * themselves is left for the server, which takes the catalogue name when a
   * part is chosen (RP10). */
  const onPickPart = (sku: string) => {
    const next = catalogue.find((part) => part.sku === sku)
    const previous = catalogue.find((part) => part.sku === partSku)
    if (next && (description.trim().length === 0 || (previous !== undefined && description === previous.name))) {
      setDescription(next.name)
    }
    setPartSku(sku)
  }

  const qtyNumber = Number(qty)
  const ready =
    jobCardId.length > 0 &&
    description.trim().length > 0 &&
    reason.trim().length > 0 &&
    Number.isInteger(qtyNumber) &&
    qtyNumber >= 1

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready || create.isPending) return
    setSent(null)
    create.mutate()
  }

  return (
    <form className={stacked ? 'grid gap-3' : 'grid gap-3 md:grid-cols-2'} onSubmit={submit} noValidate>
      <FormRow id="pr-job" label={t('Job')}>
        <Select id="pr-job" size="md" className="w-full" value={jobCardId} onChange={(e) => setJobCardId(e.target.value)}>
          <option value="">{t('Choose a job')}</option>
          {jobs.map((job) => (
            <option key={job._id} value={job._id}>
              {job.id} · {job.veh}
            </option>
          ))}
        </Select>
      </FormRow>
      <FormRow id="pr-description" label={t('Part needed')}>
        <Input id="pr-description" inputSize="md" maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormRow>
      <FormRow id="pr-part" label={t('Part')}>
        <Select id="pr-part" size="md" className="w-full" value={partSku} onChange={(e) => onPickPart(e.target.value)}>
          <option value="">{t('Choose a part')}</option>
          {catalogue.map((part) => (
            <option key={part.sku} value={part.sku}>
              {part.sku} · {t(part.name)}
            </option>
          ))}
        </Select>
      </FormRow>
      <FormRow id="pr-qty" label={t('Qty')}>
        <Input id="pr-qty" inputSize="md" type="number" inputMode="numeric" min={1} max={999} step={1} value={qty} onChange={(e) => setQty(e.target.value)} />
      </FormRow>
      <div className={stacked ? undefined : 'md:col-span-2'}>
        <FormRow id="pr-reason" label={t('Reason')}>
          <Textarea id="pr-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </FormRow>
      </div>
      <div className={stacked ? 'flex flex-col gap-2' : 'flex flex-col gap-2 md:col-span-2'}>
        <div>
          <Button type="submit" size={stacked ? 'lg' : 'md'} className={stacked ? 'w-full' : undefined} disabled={!ready || create.isPending}>
            <Icon name="Send" size={14} />
            {t('Send request')}
          </Button>
        </div>
        {create.isError ? (
          <p role="alert" className="m-0 text-[12.5px] font-medium text-salis-orange-ink">
            {/* The server's refusal, in the reader's language: the sentences the
             * server writes about a part request are known, so they are said in
             * Arabic rather than shown in English. */}
            {errorText(create.error instanceof Error ? create.error.message : '', t, language) ??
              t('The request could not be sent.')}
          </p>
        ) : null}
        {sent ? (
          <p role="status" className="m-0 flex items-center gap-1.5 text-[12.5px] font-medium text-salis-blue-ink">
            <Icon name="CheckCircle" size={14} />
            {t('Request sent for approval.')} <span dir="ltr" className="font-mono">{sent}</span>
          </p>
        ) : null}
      </div>
    </form>
  )
}

function FormRow({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[12.5px] font-semibold text-heading">
        {label}
      </label>
      {children}
    </div>
  )
}
