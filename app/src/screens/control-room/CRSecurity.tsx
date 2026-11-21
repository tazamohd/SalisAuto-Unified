import { useState } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { securityAction } from '@/data/repository/apis-control-room'
import type { CrSecurity, CrSecurityAlertRow, CrSecurityLevel } from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useControlRoomSecurity, useStaffGroupActions } from './data'
import { CrActionRow, CrFilterCards, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrStaffText, useCrText } from './text'

type SecurityFilter = 'all' | 'high' | 'locked' | 'mfa'

const LEVEL_TONE: Record<CrSecurityLevel, NonNullable<CrActionRowProps['chip']>['tone']> = {
  /* The board's «عالٍ» chip is the solid-orange hot chip. */
  high: 'hot',
  review: 'attention',
  locked: 'neutral',
  cleanup: 'progress',
  normal: 'progress',
}

const DAY = 24 * 60 * 60_000

/** «الأمان» — platform security (CRSecurity.Web / .iOS): suspicious sign-ins,
 *  failed attempts and data exports across tenants, each with its one action
 *  (lock the account, ask the owner, revoke a key) and Undo. The four cards
 *  filter the list; beside it, the sign-in policies and the last checks.
 *
 *  A check with no date on record says so — the design's own board marks the
 *  penetration-test date as still owed, and this screen does not invent one. */
export function CRSecurity() {
  const { t } = usePreferences()
  const security = useControlRoomSecurity()

  if (security.isPending) {
    return (
      <>
        <SecurityHeader />
        <Card className="p-6">
          <Loading label={t('Reading security…')} />
        </Card>
      </>
    )
  }

  if (security.isError) {
    return (
      <>
        <SecurityHeader />
        <Card className="p-4">
          {isNotServed(security.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve platform security yet')}
              description={t('Security alerts, sign-in policies and the last checks are read from the platform API. Nothing is shown here rather than invented alerts.')}
            />
          ) : (
            <ErrorState title={t('Could not read security')} onRetry={() => void security.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <SecurityBody data={security.data} />
}

function SecurityHeader() {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Security')}
      titleEn="Security"
      subtitle={t('Suspicious sign-ins, failed attempts and data exports · with account locks when needed')}
    />
  )
}

function SecurityBody({ data }: { data: CrSecurity }) {
  const { t, language } = usePreferences()
  const text = useCrText()
  const words = useCrStaffText()
  const say = useUndoToast()
  const { resolveAlert, sendMfa, setSecurityPolicy } = useStaffGroupActions()
  const [filter, setFilter] = useState<SecurityFilter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const failed = () => say(t('That did not go through. Nothing was changed.'), undefined, { error: true })

  const locked = (a: CrSecurityAlertRow) => a.level === 'locked' || a.resolution === 'locked_and_notified'
  const cards = [
    { key: 'all' as const, label: t('Alerts today'), value: data.alerts.length },
    { key: 'high' as const, label: t('High'), value: data.alerts.filter((a) => a.level === 'high').length, attention: true },
    { key: 'locked' as const, label: t('Locked accounts'), value: data.alerts.filter(locked).length },
    { key: 'mfa' as const, label: t('Without two-step verification'), value: data.ownersWithoutMfa, attention: true },
  ]

  const ago = (iso: string) => {
    const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
    return minutes < 60 ? fill(t('{minutes} min ago'), { minutes }) : text.clock(iso)
  }

  const describe = (a: CrSecurityAlertRow): { title: string; detail: (string | null)[] } => {
    const tenant = text.name({ name: a.tenantName, nameAr: a.tenantNameAr })
    const holder = a.subject === 'staff' ? null : `${words.accountHolder(a.subject)} · ${tenant}`
    switch (a.kind) {
      case 'unusual_country':
        return {
          title: t('Sign-in from an unusual country'),
          detail: [holder, ago(a.at), a.count ? fill(t('after {count} attempts'), { count: a.count }) : null],
        }
      case 'bulk_export':
        return {
          title: fill(t('Export of {count} customers'), { count: (a.count ?? 0).toLocaleString('en-US') }),
          detail: [tenant, words.accountHolder(a.subject), a.outsideHours ? t('Outside working hours') : null],
        }
      case 'failed_logins':
        return {
          title: fill(t('{count} failed sign-in attempts'), { count: a.count ?? 0 }),
          detail: [holder, a.minutes ? fill(t('Locked for {minutes} min automatically'), { minutes: a.minutes }) : null],
        }
      case 'stale_api_key':
        return {
          title: t('Old integration key'),
          detail: [tenant, a.count ? fill(t('Not used for {days} days'), { days: a.count }) : null],
        }
      case 'support_access': {
        const member = data.staff.find((s) => s.id === a.staffId)
        return {
          title: fill(t('Support access · {name}'), { name: member ? text.firstName(member) : words.accountHolder('staff') }),
          detail: [tenant, t('With consent'), a.minutes ? fill(t('{minutes} min'), { minutes: a.minutes }) : null],
        }
      }
    }
  }

  const act = async (alert: CrSecurityAlertRow, title: string, outcome: string) => {
    setBusy(alert.id)
    try {
      const done = await resolveAlert.mutateAsync(alert.id)
      say(`${title} · ${outcome}`, done.undo)
    } catch {
      failed()
    } finally {
      setBusy(null)
    }
  }

  const visible = data.alerts.filter((a) =>
    filter === 'all' ? true : filter === 'high' ? a.level === 'high' : filter === 'locked' ? locked(a) : false,
  )

  const sendActivation = async () => {
    try {
      const done = await sendMfa.mutateAsync()
      say(fill(t('Activation sent to {count} owners'), { count: data.ownersWithoutMfa }), done.undo)
    } catch {
      failed()
    }
  }

  const flip = async (key: (typeof data.policies)[number]['key'], on: boolean, label: string) => {
    try {
      const done = await setSecurityPolicy.mutateAsync({ key, on })
      say(`${label} · ${on ? t('On') : t('Off')}`, done.undo)
    } catch {
      failed()
    }
  }

  const day = (iso: string) => formatDate(iso, language, { day: 'numeric', month: 'long' })
  const mfaSent = data.mfaInviteSentAt !== null
  const checks = data.lastChecks
  const certificateDays = checks.certificatesExpireAt
    ? Math.max(0, Math.ceil((Date.parse(checks.certificatesExpireAt) - Date.now()) / DAY))
    : null
  const backupLine = checks.backupAt
    ? [
        new Date(checks.backupAt).toDateString() === new Date().toDateString()
          ? fill(t('Today {time}'), { time: text.clock(checks.backupAt) })
          : `${day(checks.backupAt)} ${text.clock(checks.backupAt)}`,
        checks.restoreTested ? t('Restore tested') : t('Restore not tested'),
      ].join(' · ')
    : t('No date on record')

  return (
    <>
      <SecurityHeader />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {data.ownersWithoutMfa > 0 && !suggestionDismissed ? (
            <AiSuggestionCard
              action={mfaSent ? undefined : { label: fill(t('Send {count}'), { count: data.ownersWithoutMfa }), onClick: () => void sendActivation() }}
              onDismiss={() => setSuggestionDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {fill(t('{count} owners have no two-step verification. Send them the activation in one step.'), { count: data.ownersWithoutMfa })}
                </span>
                {mfaSent ? (
                  <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                    <Icon name="Check" size={16} />
                    {t('Done')}
                  </span>
                ) : null}
              </span>
            </AiSuggestionCard>
          ) : null}

          <CrPanel title={t('Security')}>
            {visible.length ? (
              visible.map((a) => {
                const { title, detail } = describe(a)
                const action = securityAction(a.kind)
                return (
                  <CrActionRow
                    key={a.id}
                    title={title}
                    subtitle={detail.filter(Boolean).join(' · ')}
                    chip={{ label: words.securityLevel(a.level), tone: LEVEL_TONE[a.level] }}
                    value={a.kind === 'bulk_export' && a.count ? a.count.toLocaleString('en-US') : undefined}
                    outcome={a.resolution ? words.securityResolution(a.resolution) : undefined}
                    action={
                      action
                        ? {
                            label: words.securityActionLabel(action),
                            busy: busy === a.id,
                            onClick: () => void act(a, title, words.securityResolution(action)),
                          }
                        : undefined
                    }
                  />
                )
              })
            ) : filter === 'mfa' ? (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">
                {mfaSent && data.mfaInviteSentAt
                  ? fill(t('{count} owners have not turned on two-step verification. The activation was sent at {time}.'), {
                      count: data.ownersWithoutMfa,
                      time: text.clock(data.mfaInviteSentAt),
                    })
                  : fill(t('{count} owners have not turned on two-step verification. The suggestion above sends them the activation.'), {
                      count: data.ownersWithoutMfa,
                    })}
              </p>
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Policies')}>
            {data.policies.map((p) => {
              const { label, caption } = words.securityPolicy(p, p.effectiveFrom ? day(p.effectiveFrom) : null)
              return (
                <div key={p.key} className="flex min-h-14 items-center gap-2.5 border-t border-border">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-semibold text-heading">{label}</span>
                    {caption ? <span className="text-xs text-muted">{caption}</span> : null}
                  </span>
                  <Toggle on={p.on} label={label} onToggle={() => void flip(p.key, !p.on, label)} />
                </div>
              )
            })}
          </CrPanel>

          <CrPanel title={t('Last checks')}>
            <CrStatRow
              label={t('Penetration test')}
              value={checks.penTestAt ? day(checks.penTestAt) : <span className="text-orange-ink">{t('No date on record')}</span>}
            />
            <CrStatRow label={t('Backup')} value={backupLine} />
            <CrStatRow
              label={t('Certificates')}
              value={certificateDays === null ? t('No date on record') : fill(t('Expire in {days} days'), { days: certificateDays })}
            />
          </CrPanel>
        </div>
      </div>
    </>
  )
}
