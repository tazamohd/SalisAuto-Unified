import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { templatesApi, type MessageTemplateInput, type MessageTemplateRow } from '@/data/repository'
import {
  MESSAGE_TEMPLATE_TRANSITIONS,
  TEMPLATE_PLACEHOLDERS,
  unknownPlaceholders,
  type MessageTemplatePurpose,
  type MessageTemplateStatus,
} from '@/data/admin-types'
import { Pill, type Tone } from '../compliance/shared'
import { AdminPage, Instant, LiveOnlyNotice, errorMessage } from './admin-shared'

const KEY = ['templates'] as const
const STATUS_TONE: Record<MessageTemplateStatus, Tone> = { draft: 'neutral', active: 'blue', archived: 'navy' }
const PURPOSES: MessageTemplatePurpose[] = ['invoice', 'estimate', 'job_card', 'appointment_reminder', 'vehicle_ready', 'general']

/** Templates — the organization's own SMS, email and print wording (BLK-013
 *  wave 2, pack AH).
 *
 *  Was MOCK_ONLY, then an honest GAP: a gallery of invented templates with
 *  invented edit dates. Templates are now records (`message_templates`, `GET
 *  /templates`), and:
 *
 *  - every `{{placeholder}}` must be one the template's purpose allows — the
 *    list is shown as insertable chips, an unknown one is flagged as you type,
 *    and the server refuses it (422) because nothing could fill it;
 *  - an email needs a subject, an SMS or print template has none;
 *  - `draft → active → archived` per the contract's transition table, which
 *    the buttons read; only a draft's text can change; and only one template
 *    can be active per purpose, channel and language (a second activation is
 *    refused with the reason).
 *
 *  Nothing sends these yet — no message path reads a template — and the screen
 *  says so rather than implying a delivery it cannot show. Writes need
 *  `admin` (owner); a manager reads. */
export function Templates() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const { can } = useSession()
  const query = useQuery({ queryKey: KEY, queryFn: () => templatesApi!.list(), enabled: templatesApi !== null })
  const [creating, setCreating] = useState(false)

  let body
  if (templatesApi === null) {
    body = <LiveOnlyNotice icon="FileCode" title={t('Templates need the live API')} source="GET /templates" />
  } else if (query.isLoading) {
    body = <Card className="p-6"><Loading label={t('Reading templates…')} /></Card>
  } else if (query.error || !query.data) {
    body = <Card className="p-6"><ErrorState title={t('Could not read templates')} description={errorMessage(query.error)} onRetry={() => void query.refetch()} /></Card>
  } else {
    const rows = query.data.rows
    body = (
      <>
        <p className="m-0 flex items-start gap-2 rounded-lg border border-border bg-inset px-4 py-3 text-[12.5px] text-muted">
          <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          {t('Templates are stored and checked here. No message is sent from them yet: nothing that sends a message reads a template today.')}
        </p>
        {creating ? <TemplateForm onDone={() => setCreating(false)} /> : null}
        {rows.length === 0 ? (
          <Card className="p-6">
            <EmptyState icon="FileCode" title={t('No templates yet')} description={t('Write the wording for invoices, reminders and notices once, with placeholders the system fills.')} />
          </Card>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {rows.map((row) => (
              <TemplateCard key={row._id} row={row} />
            ))}
          </div>
        )}
      </>
    )
  }

  const actions = templatesApi && can('admin', 'c') && !creating ? (
    <Button onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} /> {t('New template')}
    </Button>
  ) : null

  return (
    <AdminPage isMobile={isMobile} icon="FileCode" title={t('Templates')} subtitle={t('Invoice, estimate, reminder and notice wording')} actions={actions}>
      {body}
    </AdminPage>
  )
}

function purposeLabel(t: (s: string) => string, purpose: MessageTemplatePurpose): string {
  switch (purpose) {
    case 'invoice': return t('Invoice')
    case 'estimate': return t('Estimate')
    case 'job_card': return t('Job card')
    case 'appointment_reminder': return t('Appointment reminder')
    case 'vehicle_ready': return t('Vehicle ready')
    default: return t('General')
  }
}

function channelLabel(t: (s: string) => string, channel: MessageTemplateRow['channel']): string {
  return channel === 'sms' ? t('SMS') : channel === 'email' ? t('Email') : t('Print')
}

function PlaceholderChips({ purpose, onPick }: { purpose: MessageTemplatePurpose; onPick: (name: string) => void }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11.5px] text-muted">{t('Allowed placeholders — click to insert')}</span>
      <div className="flex flex-wrap gap-1.5">
        {TEMPLATE_PLACEHOLDERS[purpose].map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name)}
            className="rounded-md border border-border bg-card px-2 py-0.5 font-mono text-[11px] text-salis-blue hover:bg-salis-blue/[.08]"
            dir="ltr"
          >
            {`{{${name}}}`}
          </button>
        ))}
      </div>
    </div>
  )
}

function UnknownWarning({ purpose, text }: { purpose: MessageTemplatePurpose; text: string }) {
  const { t } = usePreferences()
  const unknown = useMemo(() => unknownPlaceholders(purpose, text), [purpose, text])
  if (unknown.length === 0) return null
  return (
    <p role="alert" className="m-0 text-[12px] font-medium text-salis-orange">
      {t('Not allowed for this purpose:')}{' '}
      <span dir="ltr" className="font-mono">{unknown.map((n) => `{{${n}}}`).join(', ')}</span>
    </p>
  )
}

function TemplateForm({ onDone }: { onDone: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [input, setInput] = useState<MessageTemplateInput>({ name: '', channel: 'sms', purpose: 'invoice', locale: 'en', subject: '', body: '' })
  const [busy, setBusy] = useState(false)
  const set = (patch: Partial<MessageTemplateInput>) => setInput((prev) => ({ ...prev, ...patch }))
  const unknown = unknownPlaceholders(input.purpose, `${input.subject ?? ''}\n${input.body}`)
  const valid = input.name.trim() !== '' && input.body.trim() !== '' && unknown.length === 0 && (input.channel !== 'email' || (input.subject ?? '').trim() !== '')

  const submit = async () => {
    if (!templatesApi || !valid) return
    setBusy(true)
    try {
      await templatesApi.create({ ...input, subject: input.channel === 'email' ? input.subject : undefined })
      await client.invalidateQueries({ queryKey: KEY })
      toast.show({ title: t('Template saved as a draft') })
      onDone()
    } catch (cause) {
      toast.show({ title: t('Could not save the template'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 text-sm font-semibold text-heading">{t('New template')}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input value={input.name} onChange={(e) => set({ name: e.target.value })} inputSize="sm" maxLength={160} placeholder={t('Template name')} aria-label={t('Template name')} />
        <Select value={input.purpose} onChange={(e) => set({ purpose: e.target.value as MessageTemplatePurpose })} aria-label={t('Purpose')}>
          {PURPOSES.map((p) => (
            <option key={p} value={p}>{purposeLabel(t, p)}</option>
          ))}
        </Select>
        <Select value={input.channel} onChange={(e) => set({ channel: e.target.value as MessageTemplateInput['channel'] })} aria-label={t('Channel')}>
          <option value="sms">{t('SMS')}</option>
          <option value="email">{t('Email')}</option>
          <option value="print">{t('Print')}</option>
        </Select>
        <Select value={input.locale} onChange={(e) => set({ locale: e.target.value as 'en' | 'ar' })} aria-label={t('Language')}>
          <option value="en">{t('English')}</option>
          <option value="ar">{t('Arabic')}</option>
        </Select>
      </div>
      {input.channel === 'email' ? (
        <Input value={input.subject ?? ''} onChange={(e) => set({ subject: e.target.value })} inputSize="sm" maxLength={300} placeholder={t('Email subject')} aria-label={t('Email subject')} />
      ) : null}
      <Textarea
        value={input.body}
        onChange={(e) => set({ body: e.target.value })}
        rows={5}
        dir={input.locale === 'ar' ? 'rtl' : 'ltr'}
        maxLength={input.channel === 'sms' ? 1000 : 20000}
        aria-label={t('Template text')}
        placeholder={t('Template text')}
      />
      <PlaceholderChips purpose={input.purpose} onPick={(name) => set({ body: `${input.body}{{${name}}}` })} />
      <UnknownWarning purpose={input.purpose} text={`${input.subject ?? ''}\n${input.body}`} />
      <div className="flex gap-2">
        <Button onClick={() => void submit()} disabled={!valid || busy}>
          {busy ? <Loading inline label={t('Saving…')} /> : t('Save draft')}
        </Button>
        <Button variant="ghost" onClick={onDone}>{t('Cancel')}</Button>
      </div>
    </Card>
  )
}

function TemplateCard({ row }: { row: MessageTemplateRow }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(row.body)
  const [subject, setSubject] = useState(row.subject ?? '')
  const [busy, setBusy] = useState(false)
  const canEdit = can('admin', 'e')
  const moves = MESSAGE_TEMPLATE_TRANSITIONS[row.status]

  const patch = async (change: Parameters<NonNullable<typeof templatesApi>['update']>[1], done: string) => {
    if (!templatesApi) return
    setBusy(true)
    try {
      await templatesApi.update(row._id, change, row._version)
      await client.invalidateQueries({ queryKey: KEY })
      toast.show({ title: done, description: row.name })
      setEditing(false)
    } catch (cause) {
      toast.show({ title: t('Could not update the template'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!templatesApi) return
    setBusy(true)
    try {
      await templatesApi.remove(row._id)
      await client.invalidateQueries({ queryKey: KEY })
      toast.show({ title: t('Template deleted'), description: row.name })
    } catch (cause) {
      toast.show({ title: t('Could not delete the template'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(false)
    }
  }

  const moveLabel = (to: MessageTemplateStatus) =>
    to === 'active' ? t('Activate') : to === 'archived' ? t('Archive') : row.status === 'active' ? t('Back to draft') : t('Revive as draft')

  return (
    <Card className="flex flex-col gap-3 p-4" data-template={row.code}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 text-[14px] font-semibold text-heading">{row.name}</h3>
          <p className="m-0 font-mono text-[11px] text-muted" dir="ltr" translate="no">{row.code}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Pill tone="navy">{purposeLabel(t, row.purpose)}</Pill>
          <Pill tone="bright">{channelLabel(t, row.channel)}</Pill>
          <Pill tone="neutral">{row.locale === 'ar' ? t('Arabic') : t('English')}</Pill>
          <Pill tone={STATUS_TONE[row.status]}>{t(row.status)}</Pill>
        </div>
      </div>
      {editing ? (
        <div className="flex flex-col gap-2">
          {row.channel === 'email' ? (
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} inputSize="sm" aria-label={t('Email subject')} />
          ) : null}
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} dir={row.locale === 'ar' ? 'rtl' : 'ltr'} aria-label={t('Template text')} />
          <PlaceholderChips purpose={row.purpose} onPick={(name) => setBody((prev) => `${prev}{{${name}}}`)} />
          <UnknownWarning purpose={row.purpose} text={`${subject}\n${body}`} />
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => void patch(row.channel === 'email' ? { body, subject } : { body }, t('Template saved'))}>
              {t('Save')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>{t('Cancel')}</Button>
          </div>
        </div>
      ) : (
        <>
          {row.subject ? <p className="m-0 text-[13px] font-medium text-heading">{row.subject}</p> : null}
          <p className="m-0 whitespace-pre-wrap rounded-lg bg-inset px-3 py-2 text-[12.5px] text-body" dir={row.locale === 'ar' ? 'rtl' : 'ltr'}>
            {row.body}
          </p>
          {row.placeholders.length > 0 ? (
            <p className="m-0 flex flex-wrap gap-1 text-[11px] text-muted">
              {row.placeholders.map((p) => (
                <code key={p} dir="ltr" className="rounded bg-inset px-1.5 font-mono">{p}</code>
              ))}
            </p>
          ) : null}
        </>
      )}
      <p className="m-0 flex flex-wrap gap-x-3 text-[11.5px] text-muted">
        {row.activatedAt ? <span>{t('Activated')} <Instant value={row.activatedAt} /></span> : null}
        {row.updatedAt ? <span>{t('Last changed')} <Instant value={row.updatedAt} /></span> : null}
      </p>
      {canEdit && !editing ? (
        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-2">
          {row.status === 'draft' ? (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)} disabled={busy}>
              <Icon name="Pencil" size={14} /> {t('Edit')}
            </Button>
          ) : null}
          {moves.map((to) => (
            <Button key={to} size="sm" variant={to === 'active' ? 'primary' : 'ghost'} disabled={busy} onClick={() => void patch({ status: to }, moveLabel(to))}>
              {moveLabel(to)}
            </Button>
          ))}
          {can('admin', 'd') && row.status !== 'active' ? (
            <Button size="sm" variant="ghost" onClick={() => void remove()} disabled={busy}>
              <Icon name="Trash2" size={14} /> {t('Delete')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}
