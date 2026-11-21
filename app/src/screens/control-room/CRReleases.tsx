import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import type { StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import { RELEASE_EXPAND_PCT } from '@/data/repository/apis-control-room-health'
import type {
  CrReleaseAnnouncementRow,
  CrFeatureFlagRow,
  CrReleaseRow,
  CrReleases as CrReleasesData,
  CrReleaseRuleKey,
  CrReleaseStatus,
  CrReleaseTarget,
  CrReleaseWhen,
  CrRollout,
} from '@/data/repository/rows-control-room'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCrReleases, useHealthGroupActions } from './data'
import { CrBoardTabs, CrReadState, useActor } from './HealthGroupParts'
import { CrActionRow, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrHealthText, useCrText } from './text'

type ReleasesTab = 'releases' | 'flags' | 'whats_new'
const TABS: readonly ReleasesTab[] = ['releases', 'flags', 'whats_new']
const ROLLOUTS: readonly CrRollout[] = ['gradual', 'selected', 'everyone']
const WHENS: readonly CrReleaseWhen[] = ['tonight', 'tomorrow', 'now']

const STATUS_TONE: Readonly<Record<CrReleaseStatus, StatusTone>> = {
  scheduled: 'attention',
  approved: 'progress',
  rolling_out: 'progress',
  published: 'done',
}

/** The version after the newest one: 2.14 → 2.15. */
function nextVersion(releases: readonly CrReleaseRow[]): string {
  const parts = releases
    .map((r) => r.version.split('.').map(Number))
    .filter((p) => p.length >= 2 && p.every(Number.isFinite))
    .sort((a, b) => b[0] - a[0] || b[1] - a[1])
  const top = parts[0]
  return top ? `${top[0]}.${top[1] + 1}` : ''
}

/** «الإصدارات والميزات» — releases and features (CRReleases.Web / .iOS):
 *  what goes out and when, the beta features each workshop has, and the
 *  «ما الجديد» announcements.
 *
 *  A scheduled release is approved in place; a pilot rollout is widened to
 *  half the active workshops; a feature flag takes its next step. Beside it:
 *  the last deploy, and the release rules as switches — which the new-release
 *  drawer enforces (no all-at-once rollout while gradual is required, nothing
 *  out in peak hours). Every action raises the toast with Undo. */
export function CRReleases() {
  const { t } = usePreferences()
  const releases = useCrReleases()

  if (releases.isPending || releases.isError) {
    return (
      <CrReadState
        header={<ReleasesHeader />}
        query={releases}
        loading={t('Reading releases…')}
        notServed={{
          title: t('This server does not serve releases and feature flags yet'),
          description: t('Releases, feature flags and announcements are read from the platform API. Nothing is shown here rather than an invented release.'),
        }}
        failed={t('Could not read releases')}
      />
    )
  }
  return <ReleasesBody data={releases.data} />
}

function ReleasesHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Releases and features')}
      titleEn="Releases and features"
      subtitle={t("What goes out and when, beta features per workshop, and what's new")}
      primaryAction={action}
    />
  )
}

function ReleasesBody({ data }: { data: CrReleasesData }) {
  const { t } = usePreferences()
  const text = useCrText()
  const words = useCrHealthText()
  const say = useUndoToast()
  const actor = useActor()
  const { actOnRelease, setReleaseRule } = useHealthGroupActions()
  const [tab, setTab] = useState<ReleasesTab>('releases')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [preview, setPreview] = useState<CrReleaseAnnouncementRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  /* Only the demo store takes a new release; the live server has no release
   * route, so the action is not offered there. */
  const canCreate = controlRoomApi.mode === 'demo'
  /* A new version resets the drawer, so it opens on the next number. */
  const suggested = nextVersion(data.releases)
  const owner =(r: CrReleaseRow) => {
    const member = data.staff.find((s) => s.id === r.ownerId)
    return member ? text.firstName(member) : r.ownerName ?? ''
  }

  const act = async (target: CrReleaseTarget, title: string, outcome: () => string) => {
    setBusy(target.id)
    try {
      const done = await actOnRelease.mutateAsync({ target, actor })
      say(`${title} · ${outcome()}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const flip = async (key: CrReleaseRuleKey, on: boolean) => {
    try {
      const done = await setReleaseRule.mutateAsync({ rule: key, on })
      say(`${words.rule(key).title} · ${on ? t('On') : t('Off')}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const releaseRow = (r: CrReleaseRow): CrActionRowProps => {
    const title = `${r.version} · ${text.name({ name: r.title, nameAr: r.titleAr })}`
    const chip = { label: words.releaseStatus(r.status), tone: STATUS_TONE[r.status] }
    if (r.status === 'scheduled' || r.status === 'approved') {
      const result = t('Deploy approved')
      return {
        title,
        subtitle: [
          r.scheduledAt ? words.when(r.scheduledAt) : null,
          owner(r),
          r.testsPassPct !== null ? fill(t('Tests {pct}'), { pct: words.pct(r.testsPassPct) }) : t('Tests not run yet'),
        ]
          .filter(Boolean)
          .join(' · '),
        chip,
        action:
          r.status === 'scheduled'
            ? { label: t('Approve'), busy: busy === r.id, onClick: () => void act({ kind: 'approve_release', id: r.id }, title, () => result) }
            : undefined,
        outcome: r.status === 'approved' ? result : undefined,
      }
    }
    if (r.status === 'published') {
      return {
        title,
        subtitle: [
          r.publishedAt ? fill(t('Published {date}'), { date: words.when(r.publishedAt) }) : null,
          r.rollout === 'gradual' ? t('10% then 50% then 100%') : words.rollout(r.rollout),
        ]
          .filter(Boolean)
          .join(' · '),
        value: r.reachPct !== null ? words.pct(r.reachPct) : undefined,
        chip,
      }
    }
    const widened = (r.reachPct ?? 0) >= RELEASE_EXPAND_PCT
    const reach =
      r.reachTenants !== null
        ? fill(widened ? t('Out to {count} workshops') : t('Out to {count} pilot workshops'), { count: words.num(r.reachTenants) })
        : r.reachPct !== null
          ? fill(t('Out to {pct} of workshops'), { pct: words.pct(r.reachPct) })
          : words.rollout(r.rollout)
    const errors = r.errorsSinceRelease === null ? null : r.errorsSinceRelease === 0 ? t('No errors') : fill(t('{count} errors'), { count: r.errorsSinceRelease })
    return {
      title,
      subtitle: [reach, errors].filter(Boolean).join(' · '),
      value: r.reachTenants !== null ? words.num(r.reachTenants) : r.reachPct !== null ? words.pct(r.reachPct) : undefined,
      chip,
      action: widened
        ? undefined
        : {
            label: fill(t('Widen to {pct}'), { pct: words.pct(RELEASE_EXPAND_PCT) }),
            busy: busy === r.id,
            onClick: () =>
              void act({ kind: 'expand_release', id: r.id }, title, () =>
                fill(t('Widened to {pct} of workshops'), { pct: words.pct(RELEASE_EXPAND_PCT) }),
              ),
          },
      outcome: widened && r.reachTenants !== null ? fill(t('Widened to {count} workshops'), { count: words.num(r.reachTenants) }) : undefined,
    }
  }

  const flagResult = (kind: 'add_tenants' | 'enable', tenants: number) =>
    kind === 'add_tenants'
      ? fill(t('{count} workshops added'), { count: tenants })
      : fill(t('Turned on for {count} workshops'), { count: tenants })

  const flagRow = (f: CrFeatureFlagRow): CrActionRowProps => {
    const title = words.feature(f.feature)
    /* A flag with both a count and a note reads as one phrase, the way the
     * board writes it — «6 ورش بأجهزة قراءة», never «6 ورشة · ورش بأجهزة قراءة». */
    const subtitle =
      f.plans && f.plans.length
        ? [fill(t('Workshops on {plans}'), { plans: f.plans.map(text.plan).join(' · ') }), f.note ? words.bi(f.note) : null].filter(Boolean).join(' · ')
        : f.tenants !== null
          ? f.note
            ? `${f.tenants} ${words.bi(f.note)}`
            : fill(t('{count} workshops'), { count: f.tenants })
          : f.note
            ? words.bi(f.note)
            : ''
    const tone: StatusTone = f.state === 'on' ? 'done' : f.state === 'pilot' ? 'progress' : 'neutral'
    const next = f.next
    return {
      title,
      subtitle,
      chip: { label: words.flagState(f.state), tone },
      action: next
        ? {
            /* The board's button names no count — «إضافة ورش»; the count
             * belongs to the outcome («أُضيفت 10 ورش»). */
            label: next.kind === 'add_tenants' ? t('Add workshops') : t('Turn on'),
            busy: busy === f.id,
            onClick: () => void act({ kind: 'advance_flag', id: f.id }, title, () => flagResult(next.kind, next.tenants)),
          }
        : undefined,
      outcome: f.done ? flagResult(f.done.kind, f.done.tenants) : undefined,
    }
  }

  const announcementRow = (a: CrReleaseAnnouncementRow): CrActionRowProps => ({
    title: words.bi(a),
    subtitle:
      a.status === 'scheduled'
        ? [a.scheduledAt ? words.when(a.scheduledAt) : null, a.channels.map(words.announceChannel).join(' + ')].filter(Boolean).join(' · ')
        : [t('Draft'), a.blockedBy ? words.bi(a.blockedBy) : null].filter(Boolean).join(' · '),
    chip: a.status === 'scheduled' ? { label: t('Scheduled'), tone: 'progress' } : { label: t('Draft'), tone: 'neutral' },
    action: a.status === 'draft' ? { label: t('Preview'), onClick: () => setPreview(a) } : undefined,
  })

  const rows: (CrActionRowProps & { id: string })[] =
    tab === 'releases'
      ? data.releases.map((r) => ({ id: r.id, ...releaseRow(r) }))
      : tab === 'flags'
        ? data.flags.map((f) => ({ id: f.id, ...flagRow(f) }))
        : data.announcements.map((a) => ({ id: a.id, ...announcementRow(a) }))

  const tabLabel = (id: ReleasesTab) => {
    switch (id) {
      case 'releases':
        return t('Releases')
      case 'flags':
        return t('Feature flags')
      case 'whats_new':
        return t("What's new")
    }
  }

  const newRelease = canCreate ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Rocket" size={18} />
      {t('New release')}
    </Button>
  ) : undefined

  return (
    <>
      <ReleasesHeader action={newRelease ? <span className="hidden desktop:inline-flex">{newRelease}</span> : undefined} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <CrBoardTabs
          className="flex-[999_1_560px]"
          label={t('View')}
          tabs={TABS.map((id) => ({ id, label: tabLabel(id) }))}
          value={tab}
          onChange={setTab}
        >
          <CrPanel title={tabLabel(tab)}>
            {rows.length ? (
              rows.map(({ id, ...row }) => <CrActionRow key={id} {...row} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </CrBoardTabs>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Deploys')}>
            <CrStatRow label={t('Last deploy')} value={data.deploy.lastDeployAt ? words.ago(data.deploy.lastDeployAt) : t('None yet')} />
            {data.deploy.errorRateAfterPct !== null ? (
              <CrStatRow label={t('Error rate after it')} value={words.pct(data.deploy.errorRateAfterPct)} mono />
            ) : null}
            <CrStatRow label={t('Rollback')} value={fill(t('One tap · within {minutes} minutes'), { minutes: data.deploy.rollbackMinutes })} />
          </CrPanel>

          <CrPanel title={t('Rules')}>
            {data.rules.map((rule) => {
              const copy = words.rule(rule.key)
              return (
                <div key={rule.key} className="flex min-h-[52px] items-center justify-between gap-3 border-t border-border py-1.5">
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-semibold text-heading">{copy.title}</span>
                    {copy.caption ? <span className="text-xs text-muted">{copy.caption}</span> : null}
                  </span>
                  <Toggle on={rule.on} onToggle={() => void flip(rule.key, !rule.on)} label={copy.title} />
                </div>
              )
            })}
          </CrPanel>
        </div>
      </div>

      {newRelease ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('New release')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {canCreate ? (
        <NewReleaseDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} suggested={suggested} key={suggested} />
      ) : null}

      <Drawer open={preview !== null} onClose={() => setPreview(null)} title={preview ? words.bi(preview) : undefined} width="w-full desktop:w-[440px]">
        {preview ? (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-sm text-body">{words.bi(preview.body)}</p>
            <p className="m-0 text-xs text-muted">{preview.channels.map(words.announceChannel).join(' + ')}</p>
            {preview.blockedBy ? <p className="m-0 text-xs font-semibold text-orange-ink">{words.bi(preview.blockedBy)}</p> : null}
          </div>
        ) : null}
      </Drawer>
    </>
  )
}

/** «إصدار جديد» — version, what changed, the rollout and when. The store
 *  refuses what the rules forbid, and the drawer says which field. */
function NewReleaseDrawer({ open, onClose, suggested }: { open: boolean; onClose: () => void; suggested: string }) {
  const { t } = usePreferences()
  const words = useCrHealthText()
  const say = useUndoToast()
  const actor = useActor()
  const { createRelease } = useHealthGroupActions()
  const [version, setVersion] = useState(suggested)
  const [notes, setNotes] = useState('')
  const [rollout, setRollout] = useState<CrRollout>('gradual')
  const [when, setWhen] = useState<CrReleaseWhen>('tonight')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)

  const reason = (field: string | undefined): string => {
    switch (field) {
      case 'version':
        return t('Give a new version number, such as 2.15.')
      case 'notes':
        return t('Say what changed.')
      case 'rollout':
        return t('Gradual rollout is required: start with 10% or chosen workshops.')
      case 'when':
        return t('No release goes out in peak hours, 4 pm – 9 pm. Schedule it for tonight.')
      default:
        return t('The release was not scheduled. Try again.')
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!notes.trim()) return setError({ field: 'notes', message: reason('notes') })
    setError(null)
    try {
      const created = await createRelease.mutateAsync({ draft: { version, notes, rollout, when }, actor })
      say(
        [
          when === 'now'
            ? fill(t('{version} is going out'), { version: created.release.version })
            : fill(t('{version} scheduled'), { version: created.release.version }),
          words.releaseWhen(when),
          words.rollout(rollout),
        ].join(' · '),
        created.undo,
      )
      setNotes('')
      setError(null)
      onClose()
    } catch (cause) {
      const field = cause instanceof RepositoryError ? cause.field : undefined
      setError({ field, message: reason(field) })
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('New release')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Version')}</span>
          <Input value={version} onChange={(e) => setVersion(e.target.value)} dir="ltr" inputMode="decimal" maxLength={12} aria-invalid={error?.field === 'version' || undefined} />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('What changed')}</span>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} aria-invalid={error?.field === 'notes' || undefined} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Rollout')}</span>
        <ChipGroup label={t('Rollout')}>
          {ROLLOUTS.map((code) => (
            <Chip key={code} label={words.rollout(code)} selected={rollout === code} onToggle={() => setRollout(code)} />
          ))}
        </ChipGroup>

        {/* Not the app-wide 'When' («الوقت»): the board's field is «الموعد». */}
        <span className="text-[13px] font-semibold text-heading">{t('When it goes out')}</span>
        <ChipGroup label={t('When it goes out')}>
          {WHENS.map((code) => (
            <Chip key={code} label={words.releaseWhen(code)} selected={when === code} onToggle={() => setWhen(code)} />
          ))}
        </ChipGroup>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={createRelease.isPending} className="mt-2 w-full">
          {t('Schedule')}
        </Button>
      </form>
    </Drawer>
  )
}
