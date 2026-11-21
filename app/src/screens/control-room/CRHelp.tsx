import { useState, type FormEvent, type ReactNode } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type {
  CrArticleStatus,
  CrHelp,
  CrHelpArticleRow,
  CrHelpGapRow,
  CrHelpSection,
  CrHelpSettingKey,
} from '@/data/repository/rows-control-room'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useControlRoomHelp, useStaffGroupActions } from './data'
import { CrActionRow, CrFilterCards, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrStaffText, useCrText } from './text'

type HelpFilter = 'all' | 'draft' | 'gap' | 'old'

const STATUS_TONE: Record<CrArticleStatus, NonNullable<CrActionRowProps['chip']>['tone']> = {
  published: 'done',
  draft: 'neutral',
  outdated: 'attention',
}

/** The sections the new-article drawer offers: the design's four chips. */
const DRAWER_SECTIONS: readonly CrHelpSection[] = ['invoicing', 'quotes', 'cards', 'identity']

const SETTINGS: readonly CrHelpSettingKey[] = ['suggest_before_ticket', 'bilingual', 'enterprise_only']

/** «مركز المساعدة» — the help centre the workshops read for themselves
 *  (CRHelp.Web / .iOS). Articles and the recurring questions no article
 *  answers yet, filtered by the four cards; a draft is published, an outdated
 *  article is given to the reviewer, a question becomes a draft built from the
 *  team's last reply — each with Undo. Beside it, what the articles saved and
 *  how the help centre shows them; «مقال جديد» opens the drawer. */
export function CRHelp() {
  const { t } = usePreferences()
  const help = useControlRoomHelp()

  if (help.isPending) {
    return (
      <>
        <HelpHeader />
        <Card className="p-6">
          <Loading label={t('Reading the help centre…')} />
        </Card>
      </>
    )
  }

  if (help.isError) {
    return (
      <>
        <HelpHeader />
        <Card className="p-4">
          {isNotServed(help.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the help centre yet')}
              description={t('Articles, unanswered questions and their figures are read from the platform API. Nothing is shown here rather than invented articles.')}
            />
          ) : (
            <ErrorState title={t('Could not read the help centre')} onRetry={() => void help.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <HelpBody data={help.data} />
}

function HelpHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Help centre')}
      titleEn="Help centre"
      subtitle={t('Articles the workshops read for themselves · every article means fewer tickets')}
      primaryAction={action}
    />
  )
}

function HelpBody({ data }: { data: CrHelp }) {
  const { t, rtl } = usePreferences()
  const text = useCrText()
  const words = useCrStaffText()
  const say = useUndoToast()
  const actions = useStaffGroupActions()
  const [filter, setFilter] = useState<HelpFilter>('all')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  /* Drafts published from this page, so the line shows its outcome in place
   * until Undo makes it a draft again. */
  const [published, setPublished] = useState<ReadonlySet<string>>(() => new Set())

  /* Only the demo store takes a new article today; the live server has no
   * help-centre route, so the action is not offered there. */
  const canWrite = controlRoomApi.mode === 'demo'
  const failed = () => say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
  const reviewer = data.staff.find((s) => s.role === 'review') ?? null
  const reviewerName = reviewer ? text.firstName(reviewer) : ''
  const staffName = (id: string | null) => {
    const member = data.staff.find((s) => s.id === id)
    return member ? text.firstName(member) : ''
  }

  const articles = data.articles
  const openGaps = data.gaps.filter((g) => !g.draftArticleId)
  const cards = [
    { key: 'all' as const, label: t('Articles'), value: articles.length },
    { key: 'draft' as const, label: t('Drafts'), value: articles.filter((a) => a.status === 'draft').length },
    { key: 'gap' as const, label: t('Questions without an article'), value: openGaps.length, attention: true },
    { key: 'old' as const, label: t('Need an update'), value: articles.filter((a) => a.status === 'outdated').length, attention: true },
  ]

  const run = async (id: string, title: string, outcome: string, write: () => Promise<{ undo: () => Promise<void> }>, after?: () => void) => {
    setBusy(id)
    try {
      const done = await write()
      after?.()
      say(`${title} · ${outcome}`, done.undo)
    } catch {
      failed()
    } finally {
      setBusy(null)
    }
  }

  const articleRow = (a: CrHelpArticleRow) => {
    const title = rtl ? a.title : (a.titleEn ?? a.title)
    const detail: (string | null)[] = [words.helpSection(a.section)]
    let action: CrActionRowProps['action']
    let outcome: string | undefined
    if (a.status === 'published') {
      detail.push(fill(t('{count} reads this week'), { count: a.readsThisWeek.toLocaleString('en-US') }))
      if (a.ticketsAvoided) detail.push(fill(t('saved {count} tickets'), { count: a.ticketsAvoided }))
      if (published.has(a.id)) outcome = t('Published for the workshops')
    } else if (a.status === 'draft') {
      if (a.fromGapId) detail.push(t('Drafted from earlier team replies'))
      if (a.videoSeconds) detail.push(fill(t('with a {seconds}-second video'), { seconds: a.videoSeconds }))
      if (a.englishPending) detail.push(t('English version still to write'))
      if (a.assigneeId) detail.push(fill(t('review: {name}'), { name: staffName(a.assigneeId) }))
      const result = t('Published for the workshops')
      action = {
        label: t('Publish'),
        busy: busy === a.id,
        onClick: () =>
          void run(a.id, title, result, () => actions.publishArticle.mutateAsync(a.id), () =>
            setPublished((current) => new Set(current).add(a.id)),
          ),
      }
    } else {
      if (a.staleReason) detail.push(words.staleReason(a.staleReason))
      const result = fill(t('Assigned to {name}'), { name: reviewerName })
      if (reviewer && a.assigneeId === reviewer.id) outcome = result
      else if (a.assigneeId) detail.push(fill(t('update: {name}'), { name: staffName(a.assigneeId) }))
      if (reviewer) {
        action = {
          label: t('Assign the update'),
          busy: busy === a.id,
          onClick: () => void run(a.id, title, result, () => actions.assignUpdate.mutateAsync(a.id)),
        }
      }
    }
    return (
      <CrActionRow
        key={a.id}
        title={title}
        chip={{ label: words.articleStatus(a.status), tone: STATUS_TONE[a.status] }}
        subtitle={detail.filter(Boolean).join(' · ')}
        value={a.helpfulPct !== null ? `${a.helpfulPct}%` : undefined}
        outcome={outcome}
        action={action}
      />
    )
  }

  /* The most-asked open question carries the solid chip and names the gap;
   * the rest stay tinted, as the design draws them. */
  const maxAsked = Math.max(0, ...data.gaps.map((g) => g.askedThisMonth))

  const gapRow = (g: CrHelpGapRow) => {
    const title = `«${g.question}»`
    const result = t('Draft created from earlier replies')
    const top = g.askedThisMonth === maxAsked
    return (
      <CrActionRow
        key={g.id}
        title={title}
        chip={{ label: t('Gap'), tone: top ? 'hot' : 'attention' }}
        subtitle={[fill(t('Asked {count} times this month'), { count: g.askedThisMonth }), top ? t('No article yet') : null]
          .filter(Boolean)
          .join(' · ')}
        value={String(g.askedThisMonth)}
        outcome={g.draftArticleId ? result : undefined}
        action={{
          label: t('Write a draft'),
          busy: busy === g.id,
          onClick: () => void run(g.id, title, result, () => actions.draftFromGap.mutateAsync(g.id)),
        }}
      />
    )
  }

  /* «الكل» lists every article and every recurring question, as the design
   * does; the other cards narrow to what they count. A question that was just
   * drafted stays under «فجوة» with its outcome until Undo. */
  const rows =
    filter === 'all'
      ? [...articles.filter((a) => !a.fromGapId).map(articleRow), ...data.gaps.map(gapRow), ...articles.filter((a) => a.fromGapId).map(articleRow)]
      : filter === 'draft'
        ? articles.filter((a) => a.status === 'draft').map(articleRow)
        : filter === 'gap'
          ? data.gaps.map(gapRow)
          : articles.filter((a) => a.status === 'outdated').map(articleRow)

  const draftAll = async () => {
    try {
      const done = await actions.draftAllGaps.mutateAsync()
      say(fill(t('{count} drafts created · awaiting review'), { count: done.count }), done.undo)
    } catch {
      failed()
    }
  }

  const flip = async (key: CrHelpSettingKey, on: boolean, label: string) => {
    try {
      const done = await actions.setHelpSetting.mutateAsync({ key, on })
      say(`${label} · ${on ? t('On') : t('Off')}`, done.undo)
    } catch {
      failed()
    }
  }

  /* The section read most this week, from the articles themselves. */
  const reads = new Map<CrHelpSection, number>()
  for (const a of articles) reads.set(a.section, (reads.get(a.section) ?? 0) + a.readsThisWeek)
  const mostRead = [...reads.entries()].sort((x, y) => y[1] - x[1])[0]

  const newArticle = canWrite ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Plus" size={18} />
      {t('New article')}
    </Button>
  ) : undefined

  return (
    <>
      <HelpHeader action={newArticle ? <span className="hidden desktop:inline-flex">{newArticle}</span> : undefined} />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {(openGaps.length > 0 || actions.draftAllGaps.isSuccess) && !suggestionDismissed ? (
            <AiSuggestionCard
              action={openGaps.length > 0 ? { label: fill(t('Create {count} drafts'), { count: openGaps.length }), onClick: () => void draftAll() } : undefined}
              onDismiss={() => setSuggestionDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {openGaps.length > 0
                    ? fill(t("{count} recurring questions have no article. Create drafts from the team's replies to them, then review them."), {
                        count: openGaps.length,
                      })
                    : t('Every recurring question has a draft now.')}
                </span>
                {openGaps.length === 0 ? (
                  <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                    <Icon name="Check" size={16} />
                    {t('Done')}
                  </span>
                ) : null}
              </span>
            </AiSuggestionCard>
          ) : null}

          <CrPanel title={t('Help centre')}>
            {rows.length ? rows : <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('The impact')}>
            <CrStatRow label={t('Tickets avoided this month')} value={data.impact.ticketsAvoidedThisMonth.toLocaleString('en-US')} mono />
            <CrStatRow label={t('Most-read section')} value={mostRead ? words.helpSection(mostRead[0]) : t('No reads yet')} />
            <CrStatRow label={t('Reader satisfaction')} value={`${data.impact.readerSatisfactionPct}%`} mono />
          </CrPanel>

          <CrPanel title={t('Presentation')}>
            {SETTINGS.map((key) => {
              const { label, caption } = words.helpSetting(key)
              const on = data.settings[key]
              return (
                <div key={key} className="flex min-h-14 items-center gap-2.5 border-t border-border">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-semibold text-heading">{label}</span>
                    {caption ? <span className="text-xs text-muted">{caption}</span> : null}
                  </span>
                  <Toggle on={on} label={label} onToggle={() => void flip(key, !on, label)} />
                </div>
              )
            })}
          </CrPanel>
        </div>
      </div>

      {newArticle ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('New article')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {canWrite ? <NewArticleDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} reviewerName={reviewerName} /> : null}
    </>
  )
}

/** «مقال جديد» — title, section, text, and whether an English version is
 *  wanted beside it. Saved as a draft for the reviewer. */
function NewArticleDrawer({ open, onClose, reviewerName }: { open: boolean; onClose: () => void; reviewerName: string }) {
  const { t } = usePreferences()
  const words = useCrStaffText()
  const say = useUndoToast()
  const { createArticle } = useStaffGroupActions()
  /* The drawer opens with the top recurring question drafted, as the design
   * prepares it; saving or clearing starts the next one empty. */
  const [title, setTitle] = useState(() => t('How do I cancel an invoice after it was sent to ZATCA?'))
  const [section, setSection] = useState<CrHelpSection>('invoicing')
  const [body, setBody] = useState(() => t('A submitted invoice is not deleted. Issue a credit note from the invoice screen…'))
  const [english, setEnglish] = useState(true)
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)

  const reset = () => {
    setTitle('')
    setSection('invoicing')
    setBody('')
    setEnglish(true)
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!title.trim()) return setError({ field: 'title', message: t('Write the article title.') })
    if (!body.trim()) return setError({ field: 'body', message: t('Write the article text.') })
    setError(null)
    try {
      const saved = await createArticle.mutateAsync({ title, section, body, english })
      say(reviewerName ? fill(t('Draft saved · awaiting review by {name}'), { name: reviewerName }) : t('Draft saved'), saved.undo)
      reset()
      onClose()
    } catch (cause) {
      setError({
        field: cause instanceof RepositoryError ? cause.field : undefined,
        message: t('The draft was not saved. Try again.'),
      })
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('New article')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Title')}</span>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={error?.field === 'title' || undefined} maxLength={160} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Section')}</span>
        <ChipGroup label={t('Section')}>
          {DRAWER_SECTIONS.map((code) => (
            <Chip key={code} label={words.helpSection(code)} selected={section === code} onToggle={() => setSection(code)} />
          ))}
        </ChipGroup>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Content')}</span>
          <Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} aria-invalid={error?.field === 'body' || undefined} maxLength={8000} />
        </label>

        <div className="flex min-h-[52px] items-center gap-2.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold text-heading">{t('Create the English version')}</span>
            <span className="text-xs text-muted">{t('Added to the draft for the team to write')}</span>
          </span>
          <Toggle on={english} label={t('Create the English version')} onToggle={() => setEnglish((v) => !v)} />
        </div>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={createArticle.isPending} className="mt-2 w-full">
          {t('Save as a draft')}
        </Button>
      </form>
    </Drawer>
  )
}
