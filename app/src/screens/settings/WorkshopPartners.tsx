import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import type { PartnerKind, WorkshopPartnerLink } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Modal, useModal } from '@/components/ui/Modal'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, Loading, PermissionDenied } from '@/components/ui/States'
import { FilterChips } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { useCollection } from '@/data/useCollection'
import { workshopPartnersApi } from '@/data/repository/apis-workshop-partners'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  KindLabel,
  LinkStatusChip,
  PARTNER_KINDS_IN_ORDER,
  PartnersNeedService,
  ReadFailure,
  useFailureText,
} from './partners/shared'

export const PARTNER_LINKS_KEY = ['workshop-partner-links'] as const

type KindFilter = 'all' | PartnerKind
type StatusFilter = 'all' | 'active' | 'mine' | 'theirs' | 'closed'

const KIND_FILTER_LABEL: Record<PartnerKind, string> = {
  insurer: 'Insurers',
  fleet: 'Fleets',
  supplier: 'Suppliers',
}

/** A link's place among the status chips. */
function bucketOf(link: WorkshopPartnerLink): Exclude<StatusFilter, 'all'> {
  if (link.status === 'active') return 'active'
  if (link.status === 'pending_workshop') return 'mine'
  if (link.status === 'pending_partner') return 'theirs'
  return 'closed'
}

/** Partners (`/partners`, module `partnerlinks`).
 *
 *  The workshop's own side of its relationships with insurers, fleets and
 *  suppliers: who is linked, who has asked to link and who has not yet
 *  answered. Reads `GET /partner-links`. A partner who invited the workshop
 *  can be accepted or declined here (`POST .../respond`); a link, or an
 *  invitation the workshop sent, can be ended (`POST .../revoke`), which shuts
 *  the partner out on the very next request. For a linked supplier the
 *  workshop can tie it to its vendor of record, so purchase orders and parts
 *  requests reach it (`POST|DELETE .../vendor`).
 *
 *  The server is the boundary: every button here is hidden when the role's
 *  grant lacks the letter, and the route checks the same grant again. */
export function WorkshopPartners() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const client = useQueryClient()
  const navigate = useNavigate()
  const failureText = useFailureText()
  const [kind, setKind] = useState<KindFilter>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [text, setText] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [vendorFor, setVendorFor] = useState<WorkshopPartnerLink | null>(null)

  const mayView = can('partnerlinks', 'v')
  const mayAnswer = can('partnerlinks', 'e')
  const mayRevoke = can('partnerlinks', 'd')
  const mayInvite = can('partnerlinks', 'c')

  const links = useQuery({
    queryKey: PARTNER_LINKS_KEY,
    queryFn: () => workshopPartnersApi!.links(),
    enabled: workshopPartnersApi !== null && mayView,
  })

  const act = useMutation({
    mutationFn: (job: { link: WorkshopPartnerLink; run: () => Promise<unknown>; done: string }) => job.run(),
    onMutate: (job) => setBusyId(job.link.id),
    onSuccess: async (_data, job) => {
      await client.invalidateQueries({ queryKey: PARTNER_LINKS_KEY })
      toast.show({ title: t(job.done) })
    },
    onError: (cause) => toast.show({ title: t('Could not save the change'), description: failureText(cause), error: true }),
    onSettled: () => setBusyId(null),
  })

  const header = (
    <PageHeader
      title="Partners"
      titleEn="Partners"
      subtitle="Insurers, fleets and suppliers that work with this workshop."
      primaryAction={
        mayInvite ? (
          <Button
            variant="primary"
            onClick={() => navigate('/partners/directory')}
          >
            <Icon name="UserPlus" size={18} aria-hidden />
            {t('Find a partner')}
          </Button>
        ) : undefined
      }
    />
  )

  const all = useMemo(() => links.data?.links ?? [], [links.data])
  const visible = useMemo(() => {
    const needle = text.trim().toLowerCase()
    return all.filter(
      (link) =>
        (kind === 'all' || link.partnerKind === kind) &&
        (status === 'all' || bucketOf(link) === status) &&
        (needle === '' || link.partnerName.toLowerCase().includes(needle)),
    )
  }, [all, kind, status, text])

  if (workshopPartnersApi === null) return <PartnersNeedService>{header}</PartnersNeedService>
  if (!mayView) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <Card>
          <PermissionDenied
            title={t('Your role cannot open partners')}
            description={t('Ask the account owner for access to partner links.')}
          />
        </Card>
      </div>
    )
  }

  const count = (pick: (link: WorkshopPartnerLink) => boolean) => all.filter(pick).length
  const kindOptions = [
    { id: 'all', label: 'All partners', count: all.length },
    ...PARTNER_KINDS_IN_ORDER.map((k) => ({
      id: k,
      label: KIND_FILTER_LABEL[k],
      count: count((l) => l.partnerKind === k),
    })),
  ]
  const statusOptions = [
    { id: 'all', label: 'Any status' },
    { id: 'active', label: 'Linked', count: count((l) => bucketOf(l) === 'active') },
    { id: 'mine', label: 'Waiting for your answer', count: count((l) => bucketOf(l) === 'mine') },
    { id: 'theirs', label: 'Waiting for the partner', count: count((l) => bucketOf(l) === 'theirs') },
    { id: 'closed', label: 'Ended or declined', count: count((l) => bucketOf(l) === 'closed') },
  ]

  async function revoke(link: WorkshopPartnerLink) {
    const withdrawing = link.status !== 'active'
    const agreed = await confirm({
      title: withdrawing ? 'Withdraw this request?' : 'End this link?',
      description: withdrawing
        ? 'The partner will no longer be able to answer it.'
        : 'The partner loses access to this workshop at once. You can invite it again later.',
      subject: link.partnerName,
      confirmLabel: withdrawing ? 'Withdraw request' : 'End link',
      destructive: true,
    })
    if (!agreed) return
    act.mutate({
      link,
      run: () => workshopPartnersApi!.revoke(link.id),
      done: withdrawing ? 'Request withdrawn' : 'Link ended',
    })
  }

  const actions = (link: WorkshopPartnerLink) => {
    const busy = busyId === link.id
    const open = link.status === 'active' || link.status === 'pending_partner' || link.status === 'pending_workshop'
    return (
      <span className="flex flex-wrap items-center gap-2">
        {link.status === 'pending_workshop' && mayAnswer ? (
          <>
            <Button
              size="sm"
              loading={busy}
              aria-label={`${t('Accept the request from')} ${link.partnerName}`}
              onClick={() =>
                act.mutate({ link, run: () => workshopPartnersApi!.respond(link.id, 'accept'), done: 'Request accepted' })
              }
            >
              {t('Accept')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              aria-label={`${t('Decline the request from')} ${link.partnerName}`}
              onClick={() =>
                act.mutate({ link, run: () => workshopPartnersApi!.respond(link.id, 'decline'), done: 'Request declined' })
              }
            >
              {t('Decline')}
            </Button>
          </>
        ) : null}
        {link.status === 'active' && link.partnerKind === 'supplier' && mayAnswer ? (
          link.vendorSupplierId ? (
            <Button
              size="sm"
              variant="outline"
              loading={busy}
              aria-label={`${t('Remove as vendor of record')}: ${link.partnerName}`}
              onClick={() =>
                act.mutate({ link, run: () => workshopPartnersApi!.detachVendor(link.id), done: 'Vendor record untied' })
              }
            >
              {t('Untie vendor')}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              aria-label={`${t('Make a vendor of record')}: ${link.partnerName}`}
              onClick={() => setVendorFor(link)}
            >
              {t('Tie to a vendor')}
            </Button>
          )
        ) : null}
        {open && mayRevoke ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            aria-label={`${t(link.status === 'active' ? 'End the link with' : 'Withdraw the request to')} ${link.partnerName}`}
            onClick={() => void revoke(link)}
          >
            {t(link.status === 'active' ? 'End link' : 'Withdraw')}
          </Button>
        ) : null}
      </span>
    )
  }

  const who = (link: WorkshopPartnerLink) =>
    link.initiatedBy === 'partner'
      ? link.invitedByName
        ? `${t('Asked by')} ${link.invitedByName}`
        : t('Asked by the partner')
      : link.invitedByName
        ? `${t('Sent by')} ${link.invitedByName}`
        : t('Sent by this workshop')

  const columns: Column<WorkshopPartnerLink>[] = [
    {
      header: 'Partner',
      cell: (row) => (
        <span className="flex flex-col gap-1">
          <span className="font-semibold text-heading">{row.partnerName}</span>
          <KindLabel kind={row.partnerKind} />
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => (
        <span className="flex flex-wrap items-center gap-2">
          <LinkStatusChip status={row.status} />
          {row.vendorSupplierId ? <StatusChip tone="progress">{t('Vendor of record')}</StatusChip> : null}
        </span>
      ),
    },
    {
      header: 'Request',
      cell: (row) => (
        <span className="flex flex-col text-xs text-muted">
          <span>{who(row)}</span>
          <span>{formatDate(row.respondedAt ?? row.createdAt, language)}</span>
        </span>
      ),
    },
    { header: 'Action', cell: actions },
  ]

  const filtered = kind !== 'all' || status !== 'all' || text.trim() !== ''

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {header}
      <OfflineBanner />

      <div className="flex flex-col gap-3">
        <FilterChips label="Filter by kind of partner" options={kindOptions} value={kind} onChange={(id) => setKind(id as KindFilter)} />
        <FilterChips label="Filter by status" options={statusOptions} value={status} onChange={(id) => setStatus(id as StatusFilter)} />
        <Search value={text} onChange={setText} label="Search partners" placeholder={t('Search partners')} className="max-w-[420px]" />
      </div>

      <Card padded className="flex flex-col gap-4">
        {links.isLoading ? (
          <Loading label="Loading your partners" />
        ) : links.isError ? (
          <ReadFailure error={links.error} onRetry={() => void links.refetch()} />
        ) : all.length === 0 ? (
          <EmptyState
            icon="Users"
            title="No partners yet"
            description="Find an insurer, fleet or supplier on SALIS and send it a request to link."
            action={
              mayInvite ? (
                <Button variant="primary" onClick={() => navigate('/partners/directory')}>
                  {t('Find a partner')}
                </Button>
              ) : undefined
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon="Search"
            title="No partner matches"
            description="Change the filters or the search."
            action={
              filtered ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setKind('all')
                    setStatus('all')
                    setText('')
                  }}
                >
                  {t('Clear filters')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable
            caption="Partner links"
            columns={columns}
            rows={visible}
            rowKey={(row) => row.id}
            mobileCard={(row) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex flex-col gap-1">
                    <span className="font-semibold text-heading">{row.partnerName}</span>
                    <KindLabel kind={row.partnerKind} />
                  </span>
                  <LinkStatusChip status={row.status} />
                </div>
                {row.vendorSupplierId ? (
                  <span>
                    <StatusChip tone="progress">{t('Vendor of record')}</StatusChip>
                  </span>
                ) : null}
                <span className="text-xs text-muted">
                  {who(row)} · {formatDate(row.respondedAt ?? row.createdAt, language)}
                </span>
                {actions(row)}
              </div>
            )}
          />
        )}
      </Card>

      {vendorFor ? (
        <TieVendorModal
          link={vendorFor}
          takenIds={all.map((l) => l.vendorSupplierId).filter((id): id is string => id !== null)}
          onClose={() => setVendorFor(null)}
          onDone={async () => {
            setVendorFor(null)
            await client.invalidateQueries({ queryKey: PARTNER_LINKS_KEY })
            toast.show({ title: t('Vendor record tied') })
          }}
        />
      ) : null}
    </div>
  )
}

/** Ties a linked supplier to a vendor of record: a new record made from the
 *  partner, or one of the workshop's existing vendors. The picker reads the
 *  workshop's own suppliers; a role that cannot read them still gets the "new
 *  record" choice, which is all the route needs. */
function TieVendorModal({
  link,
  takenIds,
  onClose,
  onDone,
}: {
  link: WorkshopPartnerLink
  takenIds: readonly string[]
  onClose: () => void
  onDone: () => Promise<void>
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const failureText = useFailureText()
  const [choice, setChoice] = useState('')
  const [error, setError] = useState<string | null>(null)
  const suppliers = useCollection('suppliers', undefined, { enabled: can('procurement', 'v') })
  const options = (suppliers.data ?? []).filter((s) => s.status === 'active' && !takenIds.includes(s.id))

  const tie = useMutation({
    mutationFn: () => workshopPartnersApi!.attachVendor(link.id, choice || undefined),
    onSuccess: () => onDone(),
    onError: (cause) => setError(failureText(cause)),
  })

  return (
    <Modal
      open
      onClose={onClose}
      title="Tie to a vendor"
      icon="Package"
      subject={link.partnerName}
      description="Purchase orders and parts requests to the vendor you pick will reach this supplier."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={tie.isPending}>
            {t('Cancel')}
          </Button>
          <Button loading={tie.isPending} onClick={() => tie.mutate()}>
            {t('Tie vendor')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-heading">
          {t('Vendor record')}
          <Select value={choice} onChange={(event) => setChoice(event.target.value)}>
            <option value="">{t('Create a new vendor from this partner')}</option>
            {options.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </Select>
        </label>
        {suppliers.isLoading ? <Loading inline label="Loading your vendors" /> : null}
        {suppliers.isError ? <p className="m-0 text-sm text-muted">{t('Your existing vendors could not be loaded.')}</p> : null}
        {error ? (
          <p role="alert" className="m-0 text-sm text-orange-ink">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
