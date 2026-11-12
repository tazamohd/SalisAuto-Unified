import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import type { PartnerDirectoryEntry, PartnerKind } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, Loading, PermissionDenied } from '@/components/ui/States'
import { FilterChips } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { workshopPartnersApi } from '@/data/repository/apis-workshop-partners'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PARTNER_LINKS_KEY } from './WorkshopPartners'
import {
  KIND_ICON,
  KindLabel,
  LinkStatusChip,
  PARTNER_KINDS_IN_ORDER,
  PartnersNeedService,
  ReadFailure,
  useFailureText,
} from './partners/shared'

type KindFilter = 'all' | PartnerKind

const KIND_FILTER_LABEL: Record<PartnerKind, string> = {
  insurer: 'Insurers',
  fleet: 'Fleets',
  supplier: 'Suppliers',
}

/** Find a partner (`/partners/directory`, module `partnerlinks`).
 *
 *  The directory of active insurers, fleets and suppliers on the platform
 *  (`GET /partner-directory`): a name, a kind and a city, nothing more. Each
 *  entry can be sent a request to link (`POST /partner-links`); the partner
 *  accepts on its side, and until it does nothing of this workshop's is open to
 *  it. A partner this workshop already has a link or a request with shows that
 *  link's status instead of a button, read from `GET /partner-links`. A link
 *  that was declined or ended can be asked for again. */
export function WorkshopPartnerDirectory() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const navigate = useNavigate()
  const failureText = useFailureText()
  const [kind, setKind] = useState<KindFilter>('all')
  const [text, setText] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const query = useDebouncedValue(text.trim())

  const mayView = can('partnerlinks', 'v')
  const mayInvite = can('partnerlinks', 'c')
  const live = workshopPartnersApi !== null && mayView

  const directory = useQuery({
    queryKey: ['workshop-partner-directory', kind, query],
    queryFn: () =>
      workshopPartnersApi!.directory({
        q: query || undefined,
        kind: kind === 'all' ? undefined : kind,
      }),
    enabled: live,
  })
  const links = useQuery({
    queryKey: PARTNER_LINKS_KEY,
    queryFn: () => workshopPartnersApi!.links(),
    enabled: live,
  })

  const invite = useMutation({
    mutationFn: (partner: PartnerDirectoryEntry) =>
      workshopPartnersApi!.invite(partner.id),
    onMutate: (partner) => setBusyId(partner.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: PARTNER_LINKS_KEY })
      toast.show({ title: t('Request sent'), description: t('The partner will see it and can accept.') })
    },
    onError: (cause) => toast.show({ title: t('Could not send the request'), description: failureText(cause), error: true }),
    onSettled: () => setBusyId(null),
  })

  const header = (
    <PageHeader
      title="Find a partner"
      titleEn="Find a partner"
      subtitle="Insurers, fleets and suppliers on SALIS that you can ask to link."
      secondaryActions={
        <Button variant="outline" onClick={() => navigate('/partners')}>
          {t('Your partners')}
        </Button>
      }
    />
  )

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

  const statusOf = new Map((links.data?.links ?? []).map((l) => [l.partnerOrgId, l.status]))
  const partners = directory.data?.partners ?? []

  const kindOptions = [
    { id: 'all', label: 'All partners' },
    ...PARTNER_KINDS_IN_ORDER.map((k) => ({ id: k, label: KIND_FILTER_LABEL[k] })),
  ]

  const action = (partner: PartnerDirectoryEntry) => {
    const current = statusOf.get(partner.id)
    if (current === 'active' || current === 'pending_partner' || current === 'pending_workshop') {
      return <LinkStatusChip status={current} />
    }
    if (!mayInvite) return <span className="text-xs text-muted">{t('Your role cannot send requests')}</span>
    return (
      <Button
        size="sm"
        loading={busyId === partner.id}
        aria-label={`${t('Send a link request to')} ${language === 'ar' && partner.nameAr ? partner.nameAr : partner.name}`}
        onClick={() => invite.mutate(partner)}
      >
        {t(current ? 'Ask again' : 'Send request')}
      </Button>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {header}
      <OfflineBanner />

      <div className="flex flex-col gap-3">
        <FilterChips label="Filter by kind of partner" options={kindOptions} value={kind} onChange={(id) => setKind(id as KindFilter)} />
        <Search value={text} onChange={setText} label="Search the directory" placeholder={t('Search by name')} className="max-w-[420px]" />
      </div>

      <Card padded className="flex flex-col gap-2">
        {directory.isLoading ? (
          <Loading label="Searching the directory" />
        ) : directory.isError ? (
          <ReadFailure error={directory.error} onRetry={() => void directory.refetch()} />
        ) : partners.length === 0 ? (
          <EmptyState
            icon="Search"
            title="No partner found"
            description="Try another name or kind. Only partners that SALIS has approved are listed."
          />
        ) : (
          <ul className="m-0 list-none p-0" aria-label={t('Partner directory')}>
            {partners.map((partner) => (
              <li
                key={partner.id}
                className="flex min-h-[64px] flex-wrap items-center gap-4 border-b border-border py-3 last:border-b-0"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
                  <Icon name={KIND_ICON[partner.kind]} size={20} aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-semibold text-heading">
                    {language === 'ar' && partner.nameAr ? partner.nameAr : partner.name}
                  </span>
                  <span className="flex flex-wrap items-center gap-3">
                    <KindLabel kind={partner.kind} />
                    {partner.city ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <Icon name="MapPin" size={14} aria-hidden />
                        {partner.city}
                      </span>
                    ) : null}
                  </span>
                </div>
                {action(partner)}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
