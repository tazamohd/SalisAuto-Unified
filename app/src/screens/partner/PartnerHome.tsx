import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { PartnerWorkshopLink } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerError } from '@/components/partner/PartnerStates'
import { PARTNER_KIND_LABEL, PARTNER_ROLE_LABEL } from '@/data/partner-vocabulary'
import { partnerApi } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { usePartnerMe } from '@/data/usePartnerMe'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { KIND_HOMES } from './kind-homes'

/** The partner overview, `/partner` (module `partnerportal`).
 *
 *  What every partner kind has in common, and the only partner screen the
 *  foundation owns beyond sign-in and sign-up:
 *
 *   - the organisation and the signed-in member's role and limits;
 *   - the nudge to turn on two-step verification, which the server requires
 *     before it answers anything else;
 *   - the workshops this organisation is linked to, the invitations waiting
 *     for an answer, and the form to ask a workshop to link.
 *
 *  A kind's own dashboard is registered in `kind-homes.ts` and shown above
 *  these panels. Every action here is gated on the member's grant for the
 *  `partnerlinks` module; the server checks the same grant, so a hidden button
 *  is a courtesy and never the control. */

const LINK_TONE: Record<PartnerWorkshopLink['status'], StatusTone> = {
  active: 'done',
  pending_partner: 'attention',
  pending_workshop: 'progress',
  declined: 'neutral',
  revoked: 'neutral',
}

const LINK_LABEL: Record<PartnerWorkshopLink['status'], string> = {
  active: 'Linked',
  pending_partner: 'Waiting for your answer',
  pending_workshop: 'Waiting for the workshop',
  declined: 'Declined',
  revoked: 'Ended',
}

export function PartnerHome() {
  const { t, rtl, language } = usePreferences()
  const { state, reload } = usePartnerMe()
  const toast = useToast()
  const [links, setLinks] = useState<PartnerWorkshopLink[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [slug, setSlug] = useState('')
  const [slugError, setSlugError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loadLinks = useCallback(async () => {
    if (!partnerApi) return
    setFailed(false)
    try {
      setLinks(await partnerApi.links())
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    void loadLinks()
  }, [loadLinks])

  if (state.status !== 'ready' || !partnerApi) return null
  const api = partnerApi
  const { me } = state
  const grants = me.member.grants.partnerlinks ?? ''
  const mayRequest = grants.includes('c')
  const mayAnswer = grants.includes('e')
  const mayEnd = grants.includes('d')
  const KindHome = KIND_HOMES[me.organization.kind]
  const kind = PARTNER_KIND_LABEL[me.organization.kind]
  const role = PARTNER_ROLE_LABEL[me.member.role]
  const needsMfa = me.mfaRequired && !me.mfaEnrolled
  const orgName = rtl && me.organization.nameAr ? me.organization.nameAr : me.organization.name

  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run()
      toast.show({ title: done })
      await Promise.all([loadLinks(), reload()])
    } catch (cause) {
      toast.show({
        title: t('Error'),
        description: cause instanceof RepositoryError && cause.status !== 0 ? t(cause.message) : t('The server could not be reached.'),
        error: true,
      })
    }
  }

  async function requestLink(event: FormEvent) {
    event.preventDefault()
    const value = slug.trim().toLowerCase()
    if (!value) {
      setSlugError(t('Enter the workshop’s short name.'))
      return
    }
    setSlugError(null)
    setBusy(true)
    try {
      const created = await api.requestLink(value)
      setSlug('')
      toast.show(
        {
          title: t('Link request sent'),
          action: { label: 'Undo', onClick: () => void api.revokeLink(created.id).then(() => Promise.all([loadLinks(), reload()])) },
        },
        8000,
      )
      await Promise.all([loadLinks(), reload()])
    } catch (cause) {
      setSlugError(cause instanceof RepositoryError && cause.status !== 0 ? t(cause.message) : t('The server could not be reached.'))
    } finally {
      setBusy(false)
    }
  }

  const actions = (row: PartnerWorkshopLink) => (
    <span className="flex flex-wrap gap-2">
      {row.status === 'pending_partner' && mayAnswer ? (
        <>
          <Button size="sm" onClick={() => void act(() => api.respondToLink(row.id, 'accept'), t('Link accepted'))}>
            {t('Accept')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void act(() => api.respondToLink(row.id, 'decline'), t('Link declined'))}>
            {t('Decline')}
          </Button>
        </>
      ) : null}
      {(row.status === 'active' || row.status === 'pending_workshop') && mayEnd ? (
        <Button size="sm" variant="outline" onClick={() => void act(() => api.revokeLink(row.id), t('Link ended'))}>
          {row.status === 'active' ? t('End link') : t('Withdraw request')}
        </Button>
      ) : null}
    </span>
  )

  const columns: Column<PartnerWorkshopLink>[] = [
    { header: 'Workshop', cell: (row) => row.workshopName },
    {
      header: 'Status',
      cell: (row) => <StatusChip tone={LINK_TONE[row.status]}>{t(LINK_LABEL[row.status])}</StatusChip>,
    },
    {
      header: 'Started by',
      cell: (row) => (row.initiatedBy === 'partner' ? t('You') : t('The workshop')),
    },
    { header: 'Since', cell: (row) => formatDate(row.createdAt, language) },
    { header: 'Action', cell: (row) => actions(row) },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={orgName}
        titleEn={me.organization.name}
        subtitle={`${rtl ? kind.ar : kind.en} · ${rtl ? role.ar : role.en}`}
      />

      {needsMfa ? (
        <Alert variant="warning" title={t('Turn on two-step verification')}>
          {t('Partner accounts need it before they can open anything else.')}{' '}
          <Link to="/partner/security" className="font-semibold">
            {t('Set it up')}
          </Link>
        </Alert>
      ) : null}

      {KindHome ? (
        <Suspense fallback={null}>
          <KindHome />
        </Suspense>
      ) : null}

      <section aria-label={t('Summary')} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard label={t('Linked workshops')} labelEn="Linked workshops" value={me.linkedWorkshops.length} icon="Building2" />
        <KpiCard
          label={t('Waiting for your answer')}
          labelEn="Waiting for your answer"
          value={me.pendingLinks}
          tone={me.pendingLinks > 0 ? 'attention' : 'default'}
          icon="Bell"
        />
      </section>

      <Card padded className="flex flex-col gap-4">
        <CardHeader icon="Link" title={t('Workshops')} />
        {failed ? (
          <PartnerError onRetry={() => void loadLinks()} />
        ) : (
          <DataTable
            caption="Workshops"
            columns={columns}
            rows={links ?? []}
            rowKey={(row) => row.id}
            mobileCard={(row) => (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-heading">{row.workshopName}</span>
                  <StatusChip tone={LINK_TONE[row.status]}>{t(LINK_LABEL[row.status])}</StatusChip>
                </div>
                {actions(row)}
              </div>
            )}
            loading={links === null}
            emptyState={{
              title: 'No linked workshops yet',
              description: mayRequest
                ? 'Ask a workshop to link with you, or wait for one to invite you.'
                : 'A workshop has to invite you, or your account owner can ask one to link.',
            }}
          />
        )}

        {mayRequest ? (
          <form onSubmit={requestLink} className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end" noValidate>
            <div className="flex-1">
              <PartnerField
                label={t('Ask a workshop to link')}
                hint={t('Use the short name from the workshop’s SALIS address.')}
                error={slugError}
              >
                {(props) => <Input {...props} dir="ltr" value={slug} onChange={(e) => setSlug(e.target.value)} />}
              </PartnerField>
            </div>
            <Button type="submit" variant="primary" loading={busy}>
              {t('Send request')}
            </Button>
          </form>
        ) : null}
      </Card>
    </div>
  )
}
