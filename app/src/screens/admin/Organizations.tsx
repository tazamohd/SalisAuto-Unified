import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading, PermissionDenied } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { formatDate, DATE_TIME } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { refusalText as libRefusalText } from '@/lib/refusal-text'
/* ── V5-01: business registration and verification states ── */
import { RegistrationVerificationPanel } from './RegistrationVerification'
/* ── end V5-01 ── */
import {
  RepositoryError,
  platformApi,
  type PlatformOrganizationDetail,
  type PlatformOrganizationList,
  type PlatformOrganizationRow,
} from '@/data/repository'

const PAGE_SIZE = 25
const REASON_MIN = 3
const REASON_MAX = 500

/* Only the brand hues: active is Salis blue, suspended is action orange —
 * green/red are forbidden brand-wide (README §7). */
const STATUS_STYLE: Record<string, readonly [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  suspended: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
}

type StatusFilter = '' | 'active' | 'suspended'

/** The platform's tenant directory (BLK-013 pack Q).
 *
 *  This screen was MOCK_ONLY (BLK-004) — a literal "Al-Amri Auto Center" org
 *  tree with invented branch, employee and user counts — then an honest gap,
 *  because `branches` models one organization's sites, not many organizations,
 *  and no API served a cross-tenant view. `/platform/organizations`
 *  (`server/src/routes/platform.ts`) now does, for the platform operator only:
 *  the real tenants, their plan and pending plan change, their status, and
 *  their user and branch *counts* — never a list of another tenant's people.
 *
 *  Gating is the same as the SuperAdmin console's: a role whose data scope is
 *  not `platform` is refused before anything is asked (the matrix shows the
 *  module to `owner` and `test`; the server refuses both), and the fixture
 *  build shows an honest empty state rather than invented tenants.
 *
 *  Suspend and Activate move `LIFECYCLES.organization` through the server's
 *  action routes. Suspending requires a reason (3–500 characters), revokes the
 *  tenant's open sessions and refuses its logins until it is activated again.
 *  The operator's own organization offers no Suspend — the server refuses it
 *  (422) either way. Every read and write is audited on the server as a
 *  platform row no tenant can see. */
export function Organizations() {
  const { t, language, rtl } = usePreferences()
  const { roleMeta, can, user } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()

  const isPlatform = roleMeta.scope === 'platform'
  const canChange = isPlatform && can('superadmin', 'e')
  const enabled = isPlatform && platformApi !== null

  const [q, setQ] = useState('')
  const [status, setStatus] = useState<StatusFilter>('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [suspending, setSuspending] = useState<PlatformOrganizationRow | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const list = useQuery<PlatformOrganizationList>({
    queryKey: ['platform', 'organizations', 'list', q.trim(), status, page],
    queryFn: () =>
      platformApi!.listOrganizations({
        q: q.trim() || undefined,
        status: status || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    enabled,
  })
  const detail = useQuery<PlatformOrganizationDetail>({
    queryKey: ['platform', 'organizations', 'detail', openId],
    queryFn: () => platformApi!.getOrganization(openId!),
    enabled: enabled && openId !== null,
  })

  const nameOf = (row: { name: string; nameAr: string | null }) =>
    language === 'ar' && row.nameAr ? row.nameAr : row.name

  /** The known refusals, in the user's language; anything else goes through
   *  `refusalText` (lib/refusal-text.ts), never the raw English sentence. */
  const refusalText = (cause: unknown, to: 'active' | 'suspended'): string => {
    if (cause instanceof RepositoryError) {
      if (cause.code === 'conflict') {
        return to === 'suspended' ? t('The organization is already suspended.') : t('The organization is already active.')
      }
      if (cause.code === 'version_conflict') return t('This organization changed since you loaded it. Reload and try again.')
      if (cause.code === 'rule_violated' && cause.field === 'id') {
        return t("The platform operator's own organization cannot be suspended.")
      }
      if (cause.code === 'forbidden') return t('Platform administration is limited to the platform operator.')
    }
    return libRefusalText(cause, t, rtl)
  }

  const settle = async () => {
    await client.invalidateQueries({ queryKey: ['platform'] })
  }

  const confirmSuspend = async () => {
    if (!platformApi || !suspending) return
    const text = reason.trim()
    if (text.length < REASON_MIN || text.length > REASON_MAX) return
    setBusy(true)
    try {
      await platformApi.suspendOrganization(suspending.id, { reason: text, version: suspending.version })
      toast.show({ title: t('Organization suspended'), description: nameOf(suspending) })
      setSuspending(null)
      setReason('')
      await settle()
    } catch (cause) {
      toast.show({ title: t('Could not suspend the organization'), description: refusalText(cause, 'suspended'), error: true })
    } finally {
      setBusy(false)
    }
  }

  const activate = async (row: PlatformOrganizationRow) => {
    if (!platformApi) return
    setBusy(true)
    try {
      await platformApi.activateOrganization(row.id, { version: row.version })
      toast.show({ title: t('Organization activated'), description: nameOf(row) })
      await settle()
    } catch (cause) {
      toast.show({ title: t('Could not activate the organization'), description: refusalText(cause, 'active'), error: true })
    } finally {
      setBusy(false)
    }
  }

  const statusBadge = (value: string) => {
    const [bg, fg] = STATUS_STYLE[value] ?? STATUS_STYLE.active
    return (
      <Badge background={bg} color={fg}>
        {value === 'suspended' ? t('Suspended') : t('Active')}
      </Badge>
    )
  }

  const actionFor = (row: PlatformOrganizationRow): ReactNode => {
    if (!canChange) return null
    if (row.status === 'suspended') {
      return (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          aria-label={`${t('Activate organization')}: ${nameOf(row)}`}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation()
            void activate(row)
          }}
        >
          {t('Activate')}
        </Button>
      )
    }
    /* A courtesy: the server refuses the operator's own tenant with 422
     * whatever the screen offers. */
    if (row.id === user?.orgId) return null
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        aria-label={`${t('Suspend organization')}: ${nameOf(row)}`}
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          setReason('')
          setSuspending(row)
        }}
      >
        {t('Suspend')}
      </Button>
    )
  }

  const pendingChip = (row: PlatformOrganizationRow) =>
    row.subscription.pendingRequest ? (
      <span className="ms-1.5 inline-flex items-center rounded-full bg-tint-orange px-2 py-0.5 text-[11px] font-medium text-salis-orange-ink">
        {t('Pending plan change')}:{' '}
        <span className="ms-1 font-mono" dir="ltr" translate="no">
          {row.subscription.pendingRequest.toPlan}
        </span>
      </span>
    ) : null

  const columns: Column<PlatformOrganizationRow>[] = [
    {
      header: 'Name',
      cell: (row) => (
        <span className="flex flex-col">
          <span className="font-semibold text-heading">{nameOf(row)}</span>
          <span className="font-mono text-[11px] text-muted" dir="ltr" translate="no">
            {row.slug}
          </span>
        </span>
      ),
    },
    {
      header: 'Subscription',
      cell: (row) => (
        <span className="inline-flex flex-wrap items-center">
          <span className="font-mono" dir="ltr" translate="no">
            {row.plan}
          </span>
          {pendingChip(row)}
        </span>
      ),
    },
    { header: 'Status', cell: (row) => statusBadge(row.status) },
    {
      header: 'Users',
      cell: (row) => (
        <span dir="ltr" className="font-mono">
          {row.users.active}/{row.users.total}
        </span>
      ),
    },
    { header: 'Branches', cell: (row) => <span className="font-mono">{row.branches}</span> },
    { header: 'Created', cell: (row) => formatDate(row.createdAt, language) },
    { header: 'Actions', cell: (row) => actionFor(row) },
  ]

  const header = isMobile ? (
    <MobilePageHeader icon="Building2" title={t('Organizations')} />
  ) : (
    <div className="flex items-center gap-3">
      <span className="flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
        <Icon name="Building2" size={24} />
      </span>
      <h1 className="font-display text-2xl font-black text-heading">{t('Organizations')}</h1>
    </div>
  )
  const shell = (body: ReactNode) => (
    <div
      className={
        isMobile
          ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
          : 'flex max-w-[1240px] animate-fade-up flex-col gap-4 motion-reduce:animate-none'
      }
    >
      {header}
      {body}
    </div>
  )
  const refused = (
    <Card className="p-4">
      <PermissionDenied description={t('Platform administration is limited to the platform operator.')} />
    </Card>
  )

  if (!isPlatform) return shell(refused)

  if (platformApi === null) {
    return shell(
      <Card className="p-4">
        <EmptyState
          icon="Building2"
          title={t('Platform administration needs the live API')}
          description={t(
            'Tenants, their status and platform activity are read from the server. Nothing is shown here rather than invented tenants.',
          )}
        />
      </Card>,
    )
  }

  if (list.error instanceof RepositoryError && list.error.code === 'forbidden') return shell(refused)

  const reasonLength = reason.trim().length
  const reasonValid = reasonLength >= REASON_MIN && reasonLength <= REASON_MAX
  const data = list.data

  const opened = detail.data
  const drawerBody = (() => {
    if (detail.isLoading) return <Loading label={t('Reading the organization…')} />
    if (detail.error || !opened) {
      return (
        <ErrorState
          title={t('Could not read the organization')}
          description={detail.error?.message}
          onRetry={() => void detail.refetch()}
        />
      )
    }
    const org = opened.organization
    return (
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-heading">{nameOf(org)}</span>
          {statusBadge(org.status)}
        </div>
        {org.statusReason ? (
          <p className="text-xs text-muted">
            {t('Reason')}: {org.statusReason}
          </p>
        ) : null}
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
          <dt className="text-muted">{t('CR Number')}</dt>
          <dd className="font-mono text-heading" dir="ltr">{org.crNumber ?? '—'}</dd>
          <dt className="text-muted">{t('VAT Number')}</dt>
          <dd className="font-mono text-heading" dir="ltr">{org.vatNumber ?? '—'}</dd>
          <dt className="text-muted">{t('Plan')}</dt>
          <dd className="font-mono text-heading" dir="ltr" translate="no">{org.plan}</dd>
          <dt className="text-muted">{t('Users')}</dt>
          <dd className="font-mono text-heading" dir="ltr">{org.users.active}/{org.users.total}</dd>
          <dt className="text-muted">{t('Branches')}</dt>
          <dd className="font-mono text-heading">{org.branches}</dd>
          <dt className="text-muted">{t('Created')}</dt>
          <dd className="text-heading">{formatDate(org.createdAt, language)}</dd>
        </dl>

        <section>
          <h3 className="mb-2 text-xs font-bold text-heading">{t('Subscription Requests')}</h3>
          {opened.subscriptionRequests.length === 0 ? (
            <p className="text-xs text-muted">{t('No subscription requests filed yet.')}</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {opened.subscriptionRequests.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 text-xs">
                  <span dir="ltr" className="font-mono">
                    {r.fromPlan} → {r.toPlan}
                  </span>
                  <span className="text-muted">{t(r.status)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* V5-01: the tenant's legal identity and its six verification
            states, decided one at a time by a person. */}
        <RegistrationVerificationPanel orgId={org.id} canDecide={canChange} />

        <section>
          <h3 className="mb-2 text-xs font-bold text-heading">{t('Platform activity')}</h3>
          {opened.platformActivity.length === 0 ? (
            <p className="text-xs text-muted">{t('No status changes yet.')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {opened.platformActivity.map((a) => (
                <li key={a.id} className="text-xs">
                  <p className="text-body">
                    <span className="font-semibold text-heading">{a.actorName ?? t('Unknown')}</span>{' '}
                    {a.to === 'suspended' ? t('suspended it') : t('activated it')}
                  </p>
                  {a.reason ? <p className="text-muted">{a.reason}</p> : null}
                  <p className="text-muted">{formatDate(a.at, language, DATE_TIME)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    )
  })()

  return shell(
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 md:flex-nowrap">
        <Search
          value={q}
          onChange={(value) => {
            setQ(value)
            setPage(1)
          }}
          placeholder={t('Search organizations')}
          className="min-w-[200px] flex-1"
        />
        <Select
          value={status}
          aria-label={t('Status')}
          onChange={(event) => {
            setStatus(event.target.value as StatusFilter)
            setPage(1)
          }}
        >
          <option value="">{t('All')}</option>
          <option value="active">{t('Active')}</option>
          <option value="suspended">{t('Suspended')}</option>
        </Select>
      </Card>

      {list.error ? (
        <Card className="p-6">
          <ErrorState
            title={t('Could not read the organizations')}
            description={libRefusalText(list.error, t, rtl)}
            onRetry={() => void list.refetch()}
          />
        </Card>
      ) : list.isLoading || !data ? (
        <Card className="p-6">
          <Loading label={t('Reading the organizations…')} />
        </Card>
      ) : (
        <DataTable
          caption="Organizations"
          columns={columns}
          rows={data.rows}
          rowKey={(row) => row.id}
          onRowClick={(row) => setOpenId(row.id)}
          empty={
            <EmptyState
              icon="Building2"
              title={t('No organizations yet')}
              description={t('No organization matches the current filters.')}
            />
          }
          mobileCard={(row) => (
            <>
              <MobileCardHeader title={nameOf(row)} trailing={statusBadge(row.status)} />
              <MobileCardRow label="Subscription" value={<span className="font-mono" dir="ltr">{row.plan}</span>} />
              <MobileCardRow label="Users" value={<span dir="ltr">{row.users.active}/{row.users.total}</span>} />
              <MobileCardRow label="Branches" value={String(row.branches)} />
              {actionFor(row) ? <div className="pt-1">{actionFor(row)}</div> : null}
            </>
          )}
          pagination={
            data.page.total > PAGE_SIZE
              ? { page: data.page.page, pageSize: data.page.pageSize, total: data.page.total, onPageChange: setPage }
              : undefined
          }
        />
      )}

      <Drawer
        open={openId !== null}
        onClose={() => setOpenId(null)}
        title={t('Organization')}
        width="w-96"
      >
        {openId !== null ? drawerBody : null}
      </Drawer>

      <Modal
        open={suspending !== null}
        onClose={() => {
          if (!busy) setSuspending(null)
        }}
        title="Suspend organization"
        icon="Pause"
        destructive
        description={t('Every user of this organization is signed out and cannot sign in until it is activated again.')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setSuspending(null)} disabled={busy}>
              {t('Cancel')}
            </Button>
            <Button onClick={() => void confirmSuspend()} disabled={!reasonValid || busy}>
              {busy ? <Loading inline label={t('Suspending…')} /> : t('Suspend')}
            </Button>
          </>
        }
      >
        {suspending ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-heading">{nameOf(suspending)}</p>
            <label htmlFor="suspend-reason" className="text-xs font-medium text-muted">
              {t('Reason')}
            </label>
            <Textarea
              id="suspend-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t('Why is this organization being suspended?')}
              aria-label={t('Reason')}
              rows={3}
              maxLength={REASON_MAX}
            />
            <p className="text-[11px] text-muted">{t('At least 3 characters. Recorded in the platform audit trail.')}</p>
          </div>
        ) : null}
      </Modal>
    </>,
  )
}
