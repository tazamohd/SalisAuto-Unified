import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import {
  IntegrationStatusBadge,
  INTEGRATION_STATUS_LABEL,
  isIntegrationUsable,
} from '@/components/ui/IntegrationStatusBadge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { MobileCard, MobileCardHeader, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  integrationCenterApi,
  RepositoryError,
  type IntegrationCenterView,
  type IntegrationEventView,
  type LocalizedText,
} from '@/data/repository'
import { CardPaymentSetup, useCardSetup } from './CardPaymentSetup'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'

const CENTER_KEY = ['integration-center'] as const

/** The Integration Center (`/system-integrations`) — V5-03 · P0-14.
 *
 *  One status model for every integration, and four words for it:
 *
 *   - **Not connected** — nothing on record. Every catalog entry starts here.
 *   - **Needs credentials** — something is on record and the integration
 *     still cannot be used: a field is missing, or the last check failed.
 *   - **Sandbox** — reachable, and talking to a test environment. Labelled,
 *     always.
 *   - **Live** — credentials complete *and* a health check that passed.
 *
 *  The screen computes none of that. The server decides a status from stored
 *  evidence (`integrationStatusFor`), and this renders what it says — which
 *  is the point of the task: the page this replaced read a seeded `status`
 *  column and showed ZATCA, Absher, Najm, Tawuniya, Mada and SADAD as
 *  "connected" in a build that had never authenticated against any of them.
 *
 *  **The list is a catalog, not a claim.** Most entries ship no adapter; they
 *  are listed so a workshop can see what is planned, their connect controls
 *  are disabled, and the server's own reason is shown beside them rather than
 *  leaving a dead button to look like a bug.
 *
 *  **No credential is ever read back.** A credential set is sent once and the
 *  server returns only the field names on record. There is no endpoint that
 *  returns a secret, so there is nothing here that could render one.
 *
 *  Live only. A fixture that answered "connected" would be exactly the claim
 *  this screen exists to delete, so with no API configured it says so.
 */

/** The catalog's groups, in the order the Center lists them. */
const CATEGORY_LABEL: Record<string, string> = {
  government: 'Government',
  automotive: 'Automotive',
  insurance: 'Insurance',
  payments: 'Payments',
  communications: 'Communications',
  accounting: 'Accounting & ERP',
  crm: 'CRM',
  callcentre: 'Call centre',
  marketing: 'Marketing',
  logistics: 'Maps & logistics',
}

const EVENT_LABEL: Record<string, string> = {
  credentials_saved: 'Credentials saved',
  credentials_cleared: 'Credentials removed',
  health_check: 'Connection check',
  sync_enabled: 'Sync turned on',
  sync_disabled: 'Sync turned off',
  sync_run: 'Sync run',
}

const OUTCOME_LABEL: Record<string, string> = {
  ok: 'Succeeded',
  refused: 'Refused',
  failed: 'Failed',
}

export function SystemIntegrations() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [openKey, setOpenKey] = useState<string | null>(null)
  /** Per provider, so typing into one integration's form cannot carry a value
   *  into another's. */
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({})

  const header = isMobile ? (
    <MobilePageHeader icon="PlugZap" title={t('Integration Center')} subtitle={t('One status for every integration')} />
  ) : (
    <PageHeader icon="PlugZap" title={t('Integration Center')} subtitle={t('One status for every integration')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const center = useQuery({
    queryKey: CENTER_KEY,
    queryFn: () => integrationCenterApi!.list(),
    enabled: integrationCenterApi !== null,
  })

  const cardSetup = useCardSetup()
  /** The card gateway's keys and check are the owner's alone; it has no sync. */
  const isCard = (row: IntegrationCenterView) => row.providerKey === 'card_gateway'
  const readOnly = (row: IntegrationCenterView) => isCard(row) && !cardSetup.data?.canManage

  const trail = useQuery({
    queryKey: ['integration-center', 'events', openKey],
    queryFn: () => integrationCenterApi!.events(openKey as string),
    enabled: integrationCenterApi !== null && openKey !== null,
  })

  /** The server's reason, in the reader's language. Both halves always come
   *  together, so there is nothing to fall back to. */
  const say = (message: LocalizedText | null | undefined) => (message ? (rtl ? message.ar : message.en) : '')

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: CENTER_KEY })
    void queryClient.invalidateQueries({ queryKey: ['integration-center', 'events'] })
  }

  /** Every write answers with the row and the event it recorded, so the
   *  result is reported from the server's own words rather than guessed. */
  const report = (outcome: string, detail: LocalizedText) => {
    refresh()
    toast.show({
      title: t(OUTCOME_LABEL[outcome] ?? 'Recorded'),
      description: say(detail),
      error: outcome !== 'ok',
    })
  }

  const fail = (error: unknown) => {
    refresh()
    const message =
      error instanceof RepositoryError
        ? (rtl ? error.messages?.ar : error.messages?.en) ?? error.message
        : error instanceof Error
          ? error.message
          : t('The action could not be completed.')
    toast.show({ title: t('Not done'), description: message, error: true })
  }

  const check = useMutation({
    mutationFn: (key: string) => integrationCenterApi!.healthCheck(key),
    onSuccess: (result) => report(result.event.outcome, result.event.detail),
    onError: fail,
  })

  const sync = useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      integrationCenterApi!.setSync(key, enabled),
    onSuccess: (result) => report(result.event.outcome, result.event.detail),
    onError: fail,
  })

  const runSync = useMutation({
    mutationFn: (key: string) => integrationCenterApi!.runSync(key),
    onSuccess: (result) => report(result.event.outcome, result.event.detail),
    onError: fail,
  })

  const saveCredentials = useMutation({
    mutationFn: ({ key, values }: { key: string; values: Record<string, string> }) =>
      integrationCenterApi!.saveCredentials(key, values),
    onSuccess: (result) => {
      setDrafts((current) => ({ ...current, [result.integration.providerKey]: {} }))
      report(result.event.outcome, result.event.detail)
    },
    onError: fail,
  })

  const clearCredentials = useMutation({
    mutationFn: (key: string) => integrationCenterApi!.clearCredentials(key),
    onSuccess: (result) => report(result.event.outcome, result.event.detail),
    onError: fail,
  })

  if (integrationCenterApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="PlugZap"
          title="The Integration Center needs the live API"
          description="Whether an integration is connected is decided by the server from stored credentials and a health check. A fixture answer here would be the false “connected” this screen exists to remove."
          endpoint="integration-center"
        />
      </div>
    )
  }

  if (center.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the integrations…')} />
        </Card>
      </div>
    )
  }

  if (center.isError || !center.data) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState
            title={t('Could not read the integrations')}
            description={center.error?.message}
            onRetry={() => void center.refetch()}
          />
        </Card>
      </div>
    )
  }

  const rows = center.data.integrations
  const counts = center.data.byStatus
  const grouped = groupByCategory(rows)
  const name = (row: IntegrationCenterView) => (rtl ? row.nameAr : row.nameEn)

  /* Blue for the two states that work, orange for the two that do not, so the
   * tiles read the same way as the pills beside them. */
  const kpis = [
    {
      label: t(INTEGRATION_STATUS_LABEL.live as string),
      value: String(counts.live),
      icon: 'BadgeCheck',
      bg: 'var(--tint-blue)',
      fg: 'var(--salis-blue)',
    },
    {
      label: t(INTEGRATION_STATUS_LABEL.sandbox as string),
      value: String(counts.sandbox),
      icon: 'FlaskConical',
      bg: 'var(--tint-blue)',
      fg: 'var(--salis-blue)',
    },
    {
      label: t(INTEGRATION_STATUS_LABEL.needs_credentials as string),
      value: String(counts.needs_credentials),
      icon: 'KeyRound',
      bg: 'var(--tint-orange)',
      fg: 'var(--salis-orange-ink)',
    },
    {
      label: t(INTEGRATION_STATUS_LABEL.not_connected as string),
      value: String(counts.not_connected),
      icon: 'Plug',
      bg: 'var(--tint-orange)',
      fg: 'var(--salis-orange-ink)',
    },
  ]

  /** What an integration's controls do, and when they are off. A disabled
   *  control always carries the server's reason beside it. */
  const controls = (row: IntegrationCenterView) => {
    /* The shared rule rather than a second copy of it: the two states in
     *  which an integration can actually be used (`IntegrationStatusBadge`).
     *  A screen that compares against `live` on its own is how two screens
     *  come to disagree about the same row. */
    const connected = isIntegrationUsable(row.status)
    const busy =
      (check.isPending && check.variables === row.providerKey) ||
      (runSync.isPending && runSync.variables === row.providerKey)
    return (
      <div className="flex flex-wrap items-center gap-2">
        {readOnly(row) ? null : (
          <Button
            variant="outline"
            onClick={() => check.mutate(row.providerKey)}
            disabled={!row.hasAdapter || busy}
            aria-label={t('Check this connection')}
          >
            <Icon name="RefreshCw" size={14} aria-hidden />
            {t('Check connection')}
          </Button>
        )}
        {isCard(row) ? null : (
          <>
        <Button
          variant="outline"
          onClick={() => runSync.mutate(row.providerKey)}
          disabled={!row.hasAdapter || !connected || busy}
          aria-label={t('Run a sync now')}
        >
          <Icon name="Play" size={14} aria-hidden />
          {t('Sync now')}
        </Button>
        <span className="flex items-center gap-2 text-xs text-muted">
          <Toggle
            on={row.syncEnabled}
            onToggle={() => sync.mutate({ key: row.providerKey, enabled: !row.syncEnabled })}
            label={t('Turn sync on or off')}
            disabled={!row.hasAdapter || (!connected && !row.syncEnabled)}
          />
          {t('Sync')}
        </span>
          </>
        )}
        <Button
          variant="ghost"
          onClick={() => setOpenKey(openKey === row.providerKey ? null : row.providerKey)}
          aria-label={t('Show this integration’s history')}
        >
          <Icon name="History" size={14} aria-hidden />
          {t('History')}
        </Button>
      </div>
    )
  }

  /** The credential form, for the entries whose credentials are the
   *  workshop's own to set. Field names come from the server; this screen
   *  invents none, because a field no adapter reads is a secret collected for
   *  nothing. */
  const credentials = (row: IntegrationCenterView) => {
    if (row.scope !== 'tenant' || row.credentialKeys.length === 0 || readOnly(row)) return null
    const draft = drafts[row.providerKey] ?? {}
    /* Saving replaces the whole set, as a PUT should, so a save needs every
     * field: sending three of four would silently drop the fourth. */
    const complete = row.credentialKeys.every((field) => (draft[field] ?? '').length > 0)
    return (
      <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
        {row.credentialKeys.map((field) => (
          <label key={field} className="flex flex-col gap-1 text-xs text-muted">
            {/* The field's own name, as the provider issues it — a code
                identifier, shown verbatim and left untranslated. */}
            <span dir="ltr" translate="no" className="font-mono text-body">
              {field}
            </span>
            <Input
              value={draft[field] ?? ''}
              type="password"
              onChange={(event) =>
                setDrafts((current) => ({
                  ...current,
                  [row.providerKey]: { ...(current[row.providerKey] ?? {}), [field]: event.target.value },
                }))
              }
              placeholder={
                row.missingCredentialKeys.includes(field) ? t('Not on record') : t('On record — type to replace')
              }
            />
          </label>
        ))}
        <p className="flex items-start gap-1.5 text-[11px] text-muted">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
          <span>
            {t(
              'Saving replaces the whole set, so every field is needed. Credentials are sealed on the server and are never shown again.',
            )}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => saveCredentials.mutate({ key: row.providerKey, values: draft })}
            disabled={!complete || saveCredentials.isPending}
            aria-label={t('Save these credentials')}
          >
            <Icon name="Save" size={14} aria-hidden />
            {t('Save credentials')}
          </Button>
          <Button
            variant="outline"
            onClick={() => clearCredentials.mutate(row.providerKey)}
            disabled={!row.credentialsPresent || clearCredentials.isPending}
            aria-label={t('Remove the stored credentials')}
          >
            <Icon name="Trash2" size={14} aria-hidden />
            {t('Remove credentials')}
          </Button>
        </div>
      </div>
    )
  }

  /** The evidence behind a status, in one line: what the last check
   *  concluded, and when.
   *
   *  A health line is printed only for an entry this build can actually
   *  reach. A row left behind by a restore may still carry a successful check
   *  from a build that had an adapter, and printing it beside "Not connected"
   *  would read as a working integration that is not there. "No connection
   *  check has been run" is the wrong answer for an entry no check could ever
   *  run, too — the server's own reason is printed beside it. */
  const evidence = (row: IntegrationCenterView) => (
    <div className="flex flex-col gap-1 text-xs text-muted">
      {!row.hasAdapter ? null : row.health ? (
        <span className="flex items-start gap-1.5">
          <Icon
            name={row.health.ok ? 'CircleCheck' : 'TriangleAlert'}
            size={12}
            className={row.health.ok ? 'mt-0.5 flex-shrink-0 text-salis-blue' : 'mt-0.5 flex-shrink-0 text-salis-orange-ink'}
            aria-hidden
          />
          <span>{say(row.health.detail)}</span>
        </span>
      ) : (
        <span className="flex items-start gap-1.5">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
          <span>{t('No connection check has been run for this integration yet.')}</span>
        </span>
      )}
      {row.unavailableReason ? (
        <span className="flex items-start gap-1.5">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" aria-hidden />
          <span>{say(row.unavailableReason)}</span>
        </span>
      ) : null}
      {row.missingCredentialKeys.length > 0 ? (
        <span className="flex items-start gap-1.5">
          <Icon name="KeyRound" size={12} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" aria-hidden />
          <span>
            {t('Still needed')}:{' '}
            <span dir="ltr" translate="no" className="font-mono">
              {row.missingCredentialKeys.join(', ')}
            </span>
          </span>
        </span>
      ) : null}
    </div>
  )

  const history = (row: IntegrationCenterView) => {
    if (openKey !== row.providerKey) return null
    if (trail.isLoading) return <Loading label={t('Reading the history…')} />
    const events = trail.data?.events ?? []
    if (events.length === 0) {
      return <EmptyState icon="History" title={t('Nothing has happened to this integration yet')} />
    }
    return (
      <ul className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
        {events.map((event: IntegrationEventView) => (
          <li key={event.id} className="flex flex-col gap-0.5 text-xs">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-heading">{t(EVENT_LABEL[event.kind] ?? event.kind)}</span>
              <Badge
                background={event.outcome === 'ok' ? 'var(--tint-blue)' : 'var(--tint-orange)'}
                color={event.outcome === 'ok' ? 'var(--salis-blue)' : 'var(--salis-orange-ink)'}
              >
                {t(OUTCOME_LABEL[event.outcome] ?? event.outcome)}
              </Badge>
              <span className="text-muted" dir="ltr" translate="no">
                {new Date(event.occurredAt).toISOString().slice(0, 16).replace('T', ' ')}
              </span>
            </span>
            <span className="text-muted">{say(event.detail)}</span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className={shell}>
      {header}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiCard
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            icon={kpi.icon}
            bg={kpi.bg}
            fg={kpi.fg}
            mono
          />
        ))}
      </div>

      {/* The honest headline: a long catalog, and the few entries this build
          can actually talk to. */}
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" aria-hidden />
        <span>
          {t(
            'This is a catalog of integrations, not a list of what is available today. An integration this build ships no adapter for is listed and cannot be connected.',
          )}{' '}
          {t('Adapters in this build')}: {center.data.withAdapter} / {rows.length}
        </span>
      </p>

      {grouped.map(([category, items]) => (
        <Card key={category} className={isMobile ? 'p-4' : 'p-5'}>
          <h2 className="mb-3 text-sm font-semibold text-heading">{t(CATEGORY_LABEL[category] ?? category)}</h2>
          <div className="flex flex-col gap-3">
            {items.map((row) =>
              isMobile ? (
                <MobileCard key={row.providerKey}>
                  <MobileCardHeader
                    leading={
                      <div className="flex items-center gap-2">
                        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
                          <Icon name={row.icon} size={14} />
                        </span>
                        <p className="text-[13px] font-semibold text-heading">{name(row)}</p>
                      </div>
                    }
                    trailing={<IntegrationStatusBadge status={row.status} />}
                  />
                  {/* Not a MobileCardRow: that cuts a sentence short. */}
                  <div className="text-[13px] text-body">{evidence(row)}</div>
                  {controls(row)}
                  {credentials(row)}
                  {isCard(row) ? <CardPaymentSetup setup={cardSetup} /> : null}
                  {history(row)}
                </MobileCard>
              ) : (
                <div key={row.providerKey} data-provider={row.providerKey} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex rounded-lg bg-tint-blue p-2 text-salis-blue" aria-hidden>
                        <Icon name={row.icon} size={16} />
                      </span>
                      <div className="flex flex-col gap-1">
                        <p className="text-sm font-semibold text-heading">{name(row)}</p>
                        {evidence(row)}
                      </div>
                    </div>
                    <IntegrationStatusBadge status={row.status} />
                  </div>
                  <div className="mt-3">{controls(row)}</div>
                  {credentials(row)}
                  {isCard(row) ? <CardPaymentSetup setup={cardSetup} /> : null}
                  {history(row)}
                </div>
              ),
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}

/** Groups the rows by category, in the order the server sent them — so a
 *  category the catalog gains appears without a change here. */
function groupByCategory(rows: IntegrationCenterView[]): [string, IntegrationCenterView[]][] {
  const groups = new Map<string, IntegrationCenterView[]>()
  for (const row of rows) {
    const list = groups.get(row.category)
    if (list) list.push(row)
    else groups.set(row.category, [row])
  }
  return [...groups.entries()]
}
