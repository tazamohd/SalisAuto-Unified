import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  actionFailureMessage,
  getRetentionOverview,
  putRetentionPolicy,
  runRetentionNow,
  type LocalizedText,
  type RetentionAction,
  type RetentionClassView,
  type RetentionOverview,
  type RetentionRun,
  type RetentionSkipReason,
} from './api'

/** Data Retention (V5-04, checklist P0-16).
 *
 *  What this screen is for: an administrator sets how long each class of data
 *  this workshop holds is kept, sees which policies the nightly job will act
 *  on, and sees what the last run actually did.
 *
 *  Three things it is careful to show rather than imply, because each one is a
 *  place a retention screen can mislead someone into losing data:
 *
 *  1. **No period is suggested.** Every period field starts empty and the
 *     counsel notice sits above the whole list. The wording comes from the API
 *     (`counselNotice`) rather than from a literal here, so the product's
 *     position on retention periods has one source. This screen will not put a
 *     number in front of an administrator that they might read as advice.
 *
 *  2. **A policy that will not act says so.** Three independent switches have
 *     to agree — a period, the enable toggle, and a recorded confirmation from
 *     counsel — and the server computes `active` from all three. The row shows
 *     "Will not run" with the missing piece named, so an administrator who
 *     thinks retention is on can see that it is not.
 *
 *  3. **An exempt class is shown, not hidden.** The classes the law requires
 *     the workshop to keep are listed with the reason, and with no controls at
 *     all. Hiding them would leave an administrator wondering whether invoices
 *     were being quietly erased; showing them with a reason answers the
 *     question before it is asked.
 *
 *  Reads `GET /retention/policies`; writes `PUT /retention/policies/:dataClass`
 *  and `POST /retention/runs`. All three are gated on `admin` server-side —
 *  `v` to read, `e` to change or run — so a manager loads this screen and gets
 *  the server's own 403 message if they try to save. The buttons are not
 *  hidden by role: the server is the one source of truth for who may change a
 *  retention policy, and a control that vanishes teaches nothing.
 */

/** Blue is success/active/progress and orange is warning — the brand rule, so
 *  "this policy is live" is blue and "this will not run" is orange. Both carry
 *  an icon and a word as well as a colour. */
const ACTIVE_BADGE = { background: 'var(--tint-blue)', color: 'var(--salis-blue)' } as const
const IDLE_BADGE = { background: 'var(--tint-orange)', color: 'var(--salis-orange)' } as const
const EXEMPT_BADGE = { background: 'var(--tint-neutral)', color: 'var(--text-muted)' } as const

/** The draft an administrator is editing, before it is saved. Keyed by class,
 *  so two rows can be part-edited without one losing the other's input. */
interface Draft {
  months: string
  action: RetentionAction
  enabled: boolean
  counselConfirmed: boolean
  counselNote: string
}

function draftOf(entry: RetentionClassView): Draft {
  return {
    months: entry.policy?.retentionMonths != null ? String(entry.policy.retentionMonths) : '',
    action: entry.policy?.action ?? entry.suggestedAction ?? 'anonymise',
    enabled: entry.policy?.enabled ?? false,
    counselConfirmed: entry.policy?.counselConfirmedAt != null,
    counselNote: entry.policy?.counselNote ?? '',
  }
}

export function DataRetention() {
  const { t, rtl } = usePreferences()
  const toast = useToast()

  const [overview, setOverview] = useState<RetentionOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [running, setRunning] = useState(false)

  /** Renders whichever language the reader is in. The API sends both so the
   *  screen never keeps its own copy of a legal caveat's wording. */
  const say = useCallback((text: LocalizedText) => (rtl ? text.ar : text.en), [rtl])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const next = await getRetentionOverview()
      setOverview(next)
      setDrafts(Object.fromEntries(next.classes.map((entry) => [entry.dataClass, draftOf(entry)])))
    } catch (cause) {
      setError(actionFailureMessage(cause, 'The retention policies could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const save = useCallback(
    async (entry: RetentionClassView) => {
      const draft = drafts[entry.dataClass]
      if (!draft) return
      setSaving(entry.dataClass)
      try {
        await putRetentionPolicy(entry.dataClass, {
          retentionMonths: draft.months.trim() === '' ? null : Number(draft.months),
          action: draft.action,
          enabled: draft.enabled,
          counselConfirmed: draft.counselConfirmed,
          counselNote: draft.counselNote.trim() === '' ? null : draft.counselNote.trim(),
        })
        toast.show({ title: t('Retention policy saved') })
        await load()
      } catch (cause) {
        toast.show({ title: t('The policy could not be saved.'), description: actionFailureMessage(cause, t('The policy could not be saved.')), error: true })
      } finally {
        setSaving(null)
      }
    },
    [drafts, load, t, toast],
  )

  const runNow = useCallback(async () => {
    setRunning(true)
    try {
      await runRetentionNow()
      toast.show({ title: t('Retention run finished') })
      await load()
    } catch (cause) {
      toast.show({ title: t('The retention run could not be started.'), description: actionFailureMessage(cause, t('The retention run could not be started.')), error: true })
    } finally {
      setRunning(false)
    }
  }, [load, t, toast])

  const activeCount = useMemo(
    () => overview?.classes.filter((entry) => entry.active).length ?? 0,
    [overview],
  )

  if (loading) return <Loading />
  if (error) return <ErrorState title={t('Data retention')} description={error} onRetry={load} />
  if (!overview) return <ErrorState title={t('Data retention')} description={t('No retention information was returned.')} onRetry={load} />

  const erasable = overview.classes.filter((entry) => !entry.exempt)
  const exempt = overview.classes.filter((entry) => entry.exempt)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          icon="ShieldCheck"
          title={t('Data Retention')}
          subtitle={t('How long each kind of data this workshop holds is kept, and what the last run did.')}
        />
        <Button variant="outline" onClick={runNow} disabled={running}>
          <Icon name="Play" size={15} />
          {running ? t('Running...') : t('Run retention now')}
        </Button>
      </div>

      <CounselNotice text={say(overview.counselNotice)} />

      <SummaryLine activeCount={activeCount} total={erasable.length} lastRun={overview.lastRun} say={say} />

      <section className="flex flex-col gap-3">
        <h2 className="m-0 text-sm font-semibold text-heading">{t('Policies you can set')}</h2>
        {erasable.length === 0 ? (
          <Card className="p-4">
            <EmptyState
              icon="Database"
              title={t('No data classes to configure')}
              description={t('Every data class this workshop holds is one the law requires it to keep.')}
            />
          </Card>
        ) : (
          erasable.map((entry) => (
            <PolicyCard
              key={entry.dataClass}
              entry={entry}
              draft={drafts[entry.dataClass] ?? draftOf(entry)}
              saving={saving === entry.dataClass}
              say={say}
              onChange={(patch) =>
                setDrafts((previous) => ({
                  ...previous,
                  [entry.dataClass]: { ...(previous[entry.dataClass] ?? draftOf(entry)), ...patch },
                }))
              }
              onSave={() => void save(entry)}
            />
          ))
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="m-0 text-sm font-semibold text-heading">{t('Records the law requires you to keep')}</h2>
        <p className="m-0 text-[12.5px] text-muted">
          {t('These are listed so you can see they are never erased. No retention policy can be set for them.')}
        </p>
        {exempt.map((entry) => (
          <ExemptCard key={entry.dataClass} entry={entry} say={say} />
        ))}
      </section>

      {overview.lastRun ? <LastRunCard run={overview.lastRun} classes={overview.classes} say={say} /> : null}
    </div>
  )
}

/** The counsel notice. Orange, because it is a caution, and it sits above the
 *  whole list rather than beside one field: it applies to every period on the
 *  screen. */
function CounselNotice({ text }: { text: string }) {
  const { t } = usePreferences()
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-salis-orange bg-tint-orange px-4 py-3"
    >
      <Icon name="AlertTriangle" size={18} className="mt-0.5 flex-shrink-0 text-salis-orange" />
      <div className="min-w-0 text-[13px]">
        <p className="m-0 font-semibold text-heading">{t('Confirm retention periods with counsel')}</p>
        <p className="m-0 mt-0.5 text-body">{text}</p>
      </div>
    </div>
  )
}

/** How many policies are live, and when the job last ran. Both facts, because
 *  "retention is configured" and "retention has actually run" are different
 *  things and an administrator needs both. */
function SummaryLine({
  activeCount,
  total,
  lastRun,
  say,
}: {
  activeCount: number
  total: number
  lastRun: RetentionRun | null
  say: (text: LocalizedText) => string
}) {
  const { t, language } = usePreferences()
  void say
  return (
    <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
      <div>
        <p className="m-0 text-[12px] text-muted">{t('Policies that will run')}</p>
        <p className="m-0 text-[15px] font-semibold text-heading">
          <span dir="ltr">{activeCount}</span>
          {' / '}
          <span dir="ltr">{total}</span>
        </p>
      </div>
      <div>
        <p className="m-0 text-[12px] text-muted">{t('Last run')}</p>
        {lastRun ? (
          <p className="m-0 text-[13px] text-heading">
            <span dir="ltr">{formatDate(lastRun.startedAt, language, DATE_TIME)}</span>
            {' · '}
            {lastRun.trigger === 'manual' ? t('started by hand') : t('scheduled')}
          </p>
        ) : (
          /* "Never run" is a fact worth stating plainly: it is the difference
           * between a policy that is configured and one that has taken
           * effect. */
          <p className="m-0 text-[13px] text-heading">{t('Has not run yet')}</p>
        )}
      </div>
      {lastRun ? (
        <div>
          <p className="m-0 text-[12px] text-muted">{t('Rows handled on the last run')}</p>
          <p className="m-0 text-[13px] text-heading">
            <span dir="ltr">{lastRun.rowsAnonymised}</span> {t('anonymised')}
            {' · '}
            <span dir="ltr">{lastRun.rowsArchived}</span> {t('archived')}
          </p>
        </div>
      ) : null}
    </Card>
  )
}

/** Why a policy will not run, named. A disabled-looking row with no
 *  explanation is how someone concludes retention is on when it is not. */
function inactiveReason(entry: RetentionClassView, t: (source: string) => string): string | null {
  if (entry.active) return null
  if (!entry.policy) return t('No policy set yet.')
  if (entry.policy.retentionMonths === null) return t('No retention period has been set.')
  if (!entry.policy.enabled) return t('The policy is switched off.')
  if (entry.policy.counselConfirmedAt === null) return t('Counsel has not confirmed this period yet.')
  return null
}

function PolicyCard({
  entry,
  draft,
  saving,
  say,
  onChange,
  onSave,
}: {
  entry: RetentionClassView
  draft: Draft
  saving: boolean
  say: (text: LocalizedText) => string
  onChange: (patch: Partial<Draft>) => void
  onSave: () => void
}) {
  const { t, language } = usePreferences()
  const reason = inactiveReason(entry, t)
  const monthsFieldId = `retention-months-${entry.dataClass}`
  const actionFieldId = `retention-action-${entry.dataClass}`
  const noteFieldId = `retention-note-${entry.dataClass}`

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 text-[14px] font-semibold text-heading">{say(entry.label)}</p>
          <p className="m-0 mt-0.5 text-[12.5px] text-muted">{say(entry.description)}</p>
        </div>
        {entry.active ? (
          <Badge {...ACTIVE_BADGE}>
            <Icon name="Check" size={12} className="me-1" />
            {t('Will run')}
          </Badge>
        ) : (
          <Badge {...IDLE_BADGE}>
            <Icon name="AlertTriangle" size={12} className="me-1" />
            {t('Will not run')}
          </Badge>
        )}
      </div>

      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-2">
        <div>
          <dt className="text-muted">{t('Counted from')}</dt>
          <dd className="m-0 text-body">{say(entry.countedFrom)}</dd>
        </div>
        <div>
          <dt className="text-muted">{t('Tables covered')}</dt>
          <dd className="m-0 font-mono text-body" dir="ltr">
            {entry.tables.join(', ')}
          </dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={monthsFieldId} className="text-[12px] text-muted">
            {t('Keep for (months)')}
          </label>
          <Input
            id={monthsFieldId}
            inputSize="sm"
            type="number"
            min={1}
            max={600}
            className="w-32"
            dir="ltr"
            /* No placeholder number: a suggested period would read as advice.
             * The placeholder says what to do, not what to type. */
            placeholder={t('Not set')}
            value={draft.months}
            onChange={(event) => onChange({ months: event.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={actionFieldId} className="text-[12px] text-muted">
            {t('What happens when due')}
          </label>
          <Select
            id={actionFieldId}
            className="w-44"
            value={draft.action}
            onChange={(event) => onChange({ action: event.target.value as RetentionAction })}
          >
            <option value="anonymise">{t('Anonymise in place')}</option>
            <option value="archive">{t('Archive, then anonymise')}</option>
          </Select>
        </div>
        <Toggle
          on={draft.enabled}
          onToggle={() => onChange({ enabled: !draft.enabled })}
          label={t('Policy switched on')}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Toggle
          on={draft.counselConfirmed}
          onToggle={() => onChange({ counselConfirmed: !draft.counselConfirmed })}
          label={t('Counsel has confirmed this period')}
        />
        <label htmlFor={noteFieldId} className="mt-1 text-[12px] text-muted">
          {t('What counsel confirmed (required when confirming)')}
        </label>
        <Textarea
          id={noteFieldId}
          rows={2}
          value={draft.counselNote}
          placeholder={t('Reference the advice this period comes from.')}
          onChange={(event) => onChange({ counselNote: event.target.value })}
        />
        {entry.policy?.counselConfirmedAt ? (
          <p className="m-0 text-[12px] text-muted">
            {t('Confirmed')}{' '}
            <span dir="ltr">{formatDate(entry.policy.counselConfirmedAt, language)}</span>
            {entry.policy.counselConfirmedByName ? ` · ${entry.policy.counselConfirmedByName}` : ''}
          </p>
        ) : null}
      </div>

      {reason ? (
        <p className="m-0 flex items-start gap-1.5 text-[12px] text-salis-orange">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0" />
          {reason}
        </p>
      ) : null}

      <div className="flex justify-end">
        <Button variant="primary" onClick={onSave} disabled={saving}>
          {saving ? t('Saving...') : t('Save policy')}
        </Button>
      </div>
    </Card>
  )
}

/** An exempt class: the reason, and deliberately no controls. */
function ExemptCard({
  entry,
  say,
}: {
  entry: RetentionClassView
  say: (text: LocalizedText) => string
}) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 text-[14px] font-semibold text-heading">{say(entry.label)}</p>
          <p className="m-0 mt-0.5 text-[12.5px] text-muted">{say(entry.description)}</p>
        </div>
        <Badge {...EXEMPT_BADGE}>
          <Icon name="Lock" size={12} className="me-1" />
          {t('Always kept')}
        </Badge>
      </div>
      {entry.exemptReason ? (
        <p className="m-0 flex items-start gap-1.5 text-[12.5px] text-body">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {say(entry.exemptReason)}
        </p>
      ) : null}
      <p className="m-0 font-mono text-[12px] text-muted" dir="ltr">
        {entry.tables.join(', ')}
      </p>
    </Card>
  )
}

/** Every skip reason has wording. A run that said "0 rows" with no reason is
 *  indistinguishable from a job that is quietly broken. */
function skipWording(reason: RetentionSkipReason, t: (source: string) => string): string {
  switch (reason) {
    case 'exempt':
      return t('Always kept — the law requires this record')
    case 'no_policy':
      return t('No policy set')
    case 'disabled':
      return t('Policy switched off')
    case 'no_period':
      return t('No period set')
    case 'counsel_not_confirmed':
      return t('Waiting for counsel’s confirmation')
    case 'nothing_due':
      return t('Nothing was old enough')
    case 'failed':
      return t('This class could not be processed')
  }
}

function LastRunCard({
  run,
  classes,
  say,
}: {
  run: RetentionRun
  classes: RetentionClassView[]
  say: (text: LocalizedText) => string
}) {
  const { t, language } = usePreferences()
  const labelFor = (dataClass: string) => {
    const entry = classes.find((candidate) => candidate.dataClass === dataClass)
    return entry ? say(entry.label) : dataClass
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-sm font-semibold text-heading">{t('What the last run did')}</h2>
      <Card className="flex flex-col gap-2 p-4">
        <p className="m-0 text-[12.5px] text-muted">
          <span dir="ltr">{formatDate(run.startedAt, language, DATE_TIME)}</span>
          {' · '}
          {run.trigger === 'manual' ? t('started by hand') : t('scheduled')}
          {run.classesFailed > 0 ? (
            <>
              {' · '}
              <span className="text-salis-orange">
                <span dir="ltr">{run.classesFailed}</span> {t('could not be processed')}
              </span>
            </>
          ) : null}
        </p>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {run.items.map((item) => (
            <li
              key={item.dataClass}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-1.5 text-[12.5px] last:border-b-0 last:pb-0"
            >
              <span className="text-heading">{labelFor(item.dataClass)}</span>
              <span className="text-muted">
                {item.skipReason ? (
                  skipWording(item.skipReason, t)
                ) : (
                  <>
                    <span dir="ltr">{item.rowsAffected}</span>{' '}
                    {item.action === 'archive' ? t('archived') : t('anonymised')}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
