import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi, isWaTemplateName } from '@/data/repository/apis-control-room'
import type { CrWaBoard, CrWaCategory, CrWaPreviewSample, CrWaStatus, CrWaTemplateDraft, CrWaTemplateRow } from '@/data/repository/rows-control-room'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useControlRoomWhatsApp, useTicketsGroupActions } from './data'
import { CrFilterCards, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast } from './parts'
import { fill, useCrText, useCrTicketsText } from './text'

type WaFilter = 'all' | CrWaStatus

const CATEGORIES: readonly CrWaCategory[] = ['utility', 'marketing', 'authentication']
const STATUS_TONE: Record<CrWaStatus, StatusTone> = { approved: 'done', pending: 'attention', rejected: 'hot' }
const TOKEN = /\{([^{}]+)\}/g

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

const numbers = (n: number) => n.toLocaleString('en-US')

/** «قوالب واتساب» — the WhatsApp message templates every workshop sends
 *  under its own name (CRWhatsApp.Web / .iOS), each with its Meta review
 *  state, and a preview of one as the customer sees it.
 *
 *  The cards filter by review state; a line's title shows it in the preview;
 *  a rejected template is edited and resubmitted from its line, a new one from
 *  «قالب جديد». The review itself is Meta's: the demo store only records the
 *  template and moves it to «بانتظار Meta», and a live build says "not
 *  served" — no template is sent to Meta from here. */
export function CRWhatsApp() {
  const { t } = usePreferences()
  const board = useControlRoomWhatsApp()

  if (board.isPending) {
    return (
      <>
        <WaHeader />
        <Card className="p-6">
          <Loading label={t('Reading the WhatsApp templates…')} />
        </Card>
      </>
    )
  }

  if (board.isError) {
    return (
      <>
        <WaHeader />
        <Card className="p-4">
          {isNotServed(board.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve WhatsApp templates yet')}
              description={t('Templates and their Meta review states are read from the platform API. Nothing is shown here rather than invented templates.')}
            />
          ) : (
            <ErrorState title={t('Could not read the WhatsApp templates')} onRetry={() => void board.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <WaBody data={board.data} />
}

function WaHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('WhatsApp templates')}
      titleEn="WhatsApp templates"
      subtitle={t('As the customer sees them · each template carries its Meta review state')}
      primaryAction={action}
    />
  )
}

/** The body with its variables filled from the sample; an unknown variable
 *  stays as written. */
function fillTemplate(body: string, sample: CrWaPreviewSample, currency: string): string {
  return body.replace(TOKEN, (whole, token: string) => {
    if (token === sample.amountToken) return `${formatHalalas(sample.amountHalalas, { bare: true })} ${currency}`
    return sample.values[token] ?? whole
  })
}

function WaBody({ data }: { data: CrWaBoard }) {
  const { t } = usePreferences()
  const words = useCrTicketsText()
  const [filter, setFilter] = useState<WaFilter>('all')
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [drawer, setDrawer] = useState<{ editing: CrWaTemplateRow | null } | null>(null)

  /* A template is a record the store invents; only the demo store takes one. */
  const canSubmit = controlRoomApi.mode === 'demo'
  const count = (status: CrWaStatus) => data.templates.filter((tpl) => tpl.status === status).length
  const cards = [
    { key: 'all' as const, label: t('Templates'), value: data.templates.length },
    { key: 'approved' as const, label: t('Meta-approved'), value: count('approved') },
    { key: 'pending' as const, label: t('Waiting on Meta'), value: count('pending'), attention: true },
    { key: 'rejected' as const, label: t('Rejected'), value: count('rejected'), attention: true },
  ]
  const rows = data.templates.filter((tpl) => filter === 'all' || tpl.status === filter)
  const preview = data.templates.find((tpl) => tpl.id === previewId) ?? data.templates.find((tpl) => tpl.status === 'approved') ?? data.templates[0] ?? null

  /* «جديد»: a template submitted within the day that has never gone out. */
  const isNew = (tpl: CrWaTemplateRow) => tpl.sentThisMonth === null && Date.now() - Date.parse(tpl.submittedAt) < 24 * 60 * 60 * 1000

  const subtitle = (tpl: CrWaTemplateRow) =>
    [
      words.waCategory(tpl.category),
      tpl.optInOnly ? t('Opted-in customers only') : null,
      ...tpl.buttons.map((b) => fill(t('«{label}» button'), { label: words.waButton(b) })),
      isNew(tpl) ? t('new') : null,
      tpl.sentThisMonth !== null ? fill(t('sent {count} times this month'), { count: numbers(tpl.sentThisMonth) }) : null,
      tpl.readRatePct !== null ? fill(t('{pct}% read'), { pct: tpl.readRatePct }) : null,
      tpl.rejectionReason ? `«${tpl.rejectionReason}»` : null,
    ]
      .filter(Boolean)
      .join(' · ')

  const newTemplate = canSubmit ? (
    <Button variant="primary" onClick={() => setDrawer({ editing: null })}>
      <Icon name="Plus" size={18} />
      {t('New template')}
    </Button>
  ) : undefined

  return (
    <>
      <WaHeader action={newTemplate ? <span className="hidden desktop:inline-flex">{newTemplate}</span> : undefined} />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('WhatsApp templates')}>
            {rows.length ? (
              rows.map((tpl) => (
                <div key={tpl.id} className="flex min-h-[60px] flex-wrap items-center gap-2.5 border-t border-border py-2">
                  <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={preview?.id === tpl.id}
                        aria-label={fill(t('Preview {title}'), { title: tpl.title })}
                        onClick={() => setPreviewId(tpl.id)}
                        className={cn(
                          'cursor-pointer rounded-sm border-none bg-transparent p-0 text-start text-sm font-semibold text-heading hover:text-link',
                          preview?.id === tpl.id && 'text-link',
                          FOCUS,
                        )}
                      >
                        {tpl.title}
                      </button>
                      <StatusChip tone={STATUS_TONE[tpl.status]}>{words.waStatus(tpl.status)}</StatusChip>
                    </span>
                    <span className="text-xs text-muted">{subtitle(tpl)}</span>
                    <span dir="ltr" className="self-start font-mono text-[11px] text-faint">
                      {tpl.name}
                    </span>
                  </span>
                  {tpl.status === 'rejected' && canSubmit ? (
                    <Button variant="primary" size="sm" onClick={() => setDrawer({ editing: tpl })}>
                      {t('Edit and resubmit')}
                    </Button>
                  ) : null}
                </div>
              ))
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          {preview ? <PreviewPanel template={preview} sample={data.sample} /> : null}

          <CrPanel title={t('Account')}>
            <CrStatRow
              label={t('Number')}
              value={data.account.verified ? fill(t('Verified · limit {count} a day'), { count: numbers(data.account.dailyLimit) }) : t('Not verified')}
            />
            <CrStatRow label={t('Number quality')} value={words.waQuality(data.account.quality)} />
            <CrStatRow
              label={t('Fallback text messages')}
              value={
                data.account.smsFallbackMinutes === null
                  ? t('Off')
                  : data.account.smsFallbackMinutes === 60
                    ? t('After an hour unread')
                    : fill(t('After {minutes} min unread'), { minutes: data.account.smsFallbackMinutes })
              }
            />
          </CrPanel>
        </div>
      </div>

      {newTemplate ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawer({ editing: null })}>
            {t('New template')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {canSubmit ? (
        <TemplateDrawer
          key={drawer?.editing?.id ?? 'new'}
          open={drawer !== null}
          editing={drawer?.editing ?? null}
          onClose={() => setDrawer(null)}
          onSubmitted={(id) => setPreviewId(id)}
        />
      ) : null}
    </>
  )
}

/** The template as the customer's phone shows it. */
function PreviewPanel({ template, sample }: { template: CrWaTemplateRow; sample: CrWaPreviewSample }) {
  const { t } = usePreferences()
  const text = useCrText()
  const words = useCrTicketsText()
  const tokens = [...new Set([...template.body.matchAll(TOKEN)].map((m) => `{${m[1]}}`))]

  return (
    <CrPanel title={fill(t('Preview · {title}'), { title: template.title })}>
      <div className="flex flex-col gap-2 rounded-lg border-t border-border bg-chip p-3">
        <div className="flex max-w-[92%] flex-col gap-1 self-start rounded-lg border border-border bg-card px-3 py-2.5">
          <span className="text-xs font-semibold text-link">{text.name({ name: sample.senderName, nameAr: sample.senderNameAr })}</span>
          <span lang="ar" dir="rtl" className="whitespace-pre-line text-sm text-body">
            {fillTemplate(template.body, sample, t('SAR'))}
          </span>
          <span dir="ltr" className="self-end font-mono text-[11px] text-muted">
            {text.clock(sample.at)}
          </span>
        </div>
        {template.buttons.length ? (
          <div className="flex max-w-[92%] flex-wrap gap-1.5 self-start">
            {template.buttons.map((b) => (
              <span key={b} className="inline-flex h-9 items-center rounded-md border border-border bg-card px-3 text-[13px] font-semibold text-link">
                {words.waButton(b)}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <p className="m-0 text-xs text-muted">
        {[tokens.length ? fill(t('Variables: {list}'), { list: tokens.join(' ') }) : null, t('Sender name = each workshop’s own name')]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </CrPanel>
  )
}

/** «قالب جديد لـ Meta», or a rejected template edited for resubmission. */
function TemplateDrawer({
  open,
  editing,
  onClose,
  onSubmitted,
}: {
  open: boolean
  editing: CrWaTemplateRow | null
  onClose: () => void
  onSubmitted: (id: string) => void
}) {
  const { t } = usePreferences()
  const words = useCrTicketsText()
  const say = useUndoToast()
  const { submitTemplate } = useTicketsGroupActions()
  const [name, setName] = useState(editing?.name ?? '')
  const [category, setCategory] = useState<CrWaCategory>(editing?.category ?? 'utility')
  const [body, setBody] = useState(editing?.body ?? '')
  const [button, setButton] = useState<CrWaTemplateDraft['button']>(editing?.buttons.includes('download_pdf') ? 'download_pdf' : 'none')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isWaTemplateName(name.trim())) {
      return setError({ field: 'name', message: t('Use lowercase English letters, digits and underscores, starting with a letter.') })
    }
    if (!body.trim()) return setError({ field: 'body', message: t('Write the message the customer receives.') })
    setError(null)
    try {
      const done = await submitTemplate.mutateAsync({ draft: { name, category, body, button }, replacesId: editing?.id })
      say(
        editing
          ? fill(t('{name} moved back to waiting on Meta'), { name: done.template.name })
          : fill(t('{name} added as waiting on Meta'), { name: done.template.name }),
        done.undo,
      )
      onSubmitted(done.template.id)
      onClose()
    } catch (cause) {
      setError(
        cause instanceof RepositoryError && cause.code === 'conflict'
          ? { field: 'name', message: t('A template with this name already exists.') }
          : { message: t('The template was not added. Try again.') },
      )
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={editing ? t('Edit and resubmit') : t('New template for Meta')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Name')}</span>
          <Input dir="ltr" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={error?.field === 'name' || undefined} maxLength={512} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Category')}</span>
        <ChipGroup label={t('Category')}>
          {CATEGORIES.map((code) => (
            <Chip key={code} label={words.waCategory(code)} selected={category === code} onToggle={() => setCategory(code)} />
          ))}
        </ChipGroup>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('The text')}</span>
          <Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} invalid={error?.field === 'body'} maxLength={1024} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Button')}</span>
        <ChipGroup label={t('Button')}>
          <Chip label={words.waButton('download_pdf')} selected={button === 'download_pdf'} onToggle={() => setButton('download_pdf')} />
          <Chip label={t('No button')} selected={button === 'none'} onToggle={() => setButton('none')} />
        </ChipGroup>

        <p className="m-0 text-xs text-muted">{t('Meta usually reviews a template within 24 hours.')}</p>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={submitTemplate.isPending} className="mt-2 w-full">
          {editing ? t('Resubmit for review') : t('Send to Meta')}
        </Button>
      </form>
    </Drawer>
  )
}
