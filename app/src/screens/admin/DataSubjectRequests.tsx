import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  actionFailureMessage,
  executeErasureRequest,
  getErasureRequest,
  identifyErasureRequest,
  listErasureRequests,
  logErasureRequest,
  refuseErasureRequest,
  verifyErasureIdentity,
  verifyErasureIdentityOfficial,
  type ConsentSnapshot,
  type ErasureOutcomeKind,
  type ErasurePreviewItem,
  type ErasureRequest,
  type ErasureRequestChannel,
  type ErasureRequestDetail,
  type ErasureRequestStatus,
  type LocalizedText,
} from './api'

/** Data Subject Requests (OC-03 — consent and erasure).
 *
 *  Where a workshop handles a person asking to be erased. The screen's whole
 *  job is to make the irreversible step hard to take by accident and easy to
 *  take correctly, so it is built around four things:
 *
 *  1. **The identity, before anything else.** The erase button does not exist
 *     until the identity is verified, and the verification needs a note saying
 *     how it was established. Erasing on an unverified request is how a system
 *     is talked into deleting someone else's data, and the note is the only
 *     thing anyone will have to go on afterwards.
 *
 *  2. **A preview of exactly what will happen.** Before the button, the screen
 *     shows every data class, how many rows it holds for this person, and what
 *     each one is heading for — including the records the law requires the
 *     workshop to keep, with the obligation spelled out. The act cannot be
 *     undone, so "here is what is about to happen, to whom" is the last chance
 *     to notice the wrong customer was matched.
 *
 *  3. **The official check, shown as unavailable with a reason.** Checking an
 *     identity against a government source needs access this workshop does not
 *     have. The button is rendered and disabled, carrying the server's own
 *     message — a control that silently vanishes teaches nothing, and one that
 *     pretends to work is worse.
 *
 *  4. **The consent state beside the request.** Somebody asking to be erased
 *     has usually also withdrawn consent, and the two are one conversation.
 *     Read from the existing consent log, not a second store.
 *
 *  Reads `GET /erasure-requests` and `GET /erasure-requests/:id`; writes the
 *  five actions. All are gated server-side on `admin` — `v`, `e`, and `x` for
 *  the erasure — and the screen shows the server's refusal rather than hiding
 *  controls by role.
 */

const CHANNELS: readonly ErasureRequestChannel[] = ['email', 'phone', 'in_person', 'letter', 'portal']

/** Blue is progress and success, orange is warning — the brand rule. A
 *  completed erasure is blue (it is the request working); a refusal and an
 *  unverified request are orange (someone has to act). Every badge carries an
 *  icon and a word as well as a colour. */
const STATUS_STYLE: Record<ErasureRequestStatus, { background: string; color: string; icon: string }> = {
  received: { background: 'var(--tint-neutral)', color: 'var(--text-muted)', icon: 'Inbox' },
  identity_pending: { background: 'var(--tint-orange)', color: 'var(--salis-orange)', icon: 'AlertTriangle' },
  identity_verified: { background: 'var(--tint-blue)', color: 'var(--salis-blue)', icon: 'ShieldCheck' },
  completed: { background: 'var(--tint-blue)', color: 'var(--salis-blue)', icon: 'Check' },
  refused: { background: 'var(--tint-orange)', color: 'var(--salis-orange)', icon: 'X' },
}

export function DataSubjectRequests() {
  const { t, rtl } = usePreferences()
  const toast = useToast()

  const [requests, setRequests] = useState<ErasureRequest[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<ErasureRequestDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const say = useCallback((text: LocalizedText) => (rtl ? text.ar : text.en), [rtl])

  const loadQueue = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRequests(await listErasureRequests())
    } catch (cause) {
      setError(actionFailureMessage(cause, 'The erasure requests could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadDetail = useCallback(async (id: string) => {
    try {
      setDetail(await getErasureRequest(id))
    } catch (cause) {
      toast.show({
        title: t('The request could not be opened.'),
        description: actionFailureMessage(cause, t('The request could not be opened.')),
        error: true,
      })
    }
  }, [t, toast])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  useEffect(() => {
    if (selected) void loadDetail(selected)
    else setDetail(null)
  }, [selected, loadDetail])

  /** Every write goes through here, so each one refreshes both the queue and
   *  the open request. A screen that showed a stale status after an erasure
   *  would invite someone to press the button twice. */
  const run = useCallback(
    async (action: () => Promise<unknown>, success: string) => {
      setBusy(true)
      try {
        await action()
        toast.show({ title: success })
        await loadQueue()
        if (selected) await loadDetail(selected)
      } catch (cause) {
        toast.show({
          title: t('That could not be done.'),
          description: actionFailureMessage(cause, t('That could not be done.')),
          error: true,
        })
      } finally {
        setBusy(false)
      }
    },
    [loadDetail, loadQueue, selected, t, toast],
  )

  if (loading) return <Loading />
  if (error) {
    return <ErrorState title={t('Data subject requests')} description={error} onRetry={loadQueue} />
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon="UserMinus"
        title={t('Data Subject Requests')}
        subtitle={t('Requests from people asking the workshop to erase their personal data.')}
      />

      <LogRequestForm
        busy={busy}
        onSubmit={(input) => run(() => logErasureRequest(input), t('Request logged'))}
      />

      {requests.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="Inbox"
            title={t('No erasure requests')}
            description={t('Requests you log appear here with their status and what was done about them.')}
          />
        </Card>
      ) : (
        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-sm font-semibold text-heading">{t('The queue')}</h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {requests.map((item) => (
              <li key={item._id}>
                <QueueRow
                  request={item}
                  open={selected === item._id}
                  onToggle={() => setSelected(selected === item._id ? null : item._id)}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {selected && detail ? (
        <RequestDetail
          detail={detail}
          busy={busy}
          say={say}
          onIdentify={(customerId) =>
            run(() => identifyErasureRequest(selected, customerId), t('Request matched to a customer'))
          }
          onVerify={(note) =>
            run(() => verifyErasureIdentity(selected, note), t('Identity recorded as verified'))
          }
          onVerifyOfficial={() =>
            run(() => verifyErasureIdentityOfficial(selected), t('Identity recorded as verified'))
          }
          onExecute={() => run(() => executeErasureRequest(selected), t('The erasure has been carried out'))}
          onRefuse={(reason) => run(() => refuseErasureRequest(selected, reason), t('Request refused'))}
        />
      ) : null}
    </div>
  )
}

function statusWording(status: ErasureRequestStatus, t: (source: string) => string): string {
  switch (status) {
    case 'received':
      return t('Received')
    case 'identity_pending':
      return t('Identity not verified')
    case 'identity_verified':
      return t('Identity verified')
    case 'completed':
      return t('Erasure carried out')
    case 'refused':
      return t('Refused')
  }
}

function QueueRow({
  request,
  open,
  onToggle,
}: {
  request: ErasureRequest
  open: boolean
  onToggle: () => void
}) {
  const { t, language } = usePreferences()
  const style = STATUS_STYLE[request.status]
  return (
    <Card className="p-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={t('Open this request')}
        className="flex w-full flex-wrap items-center justify-between gap-2 bg-transparent p-4 text-start"
      >
        <div className="min-w-0">
          <p className="m-0 text-[14px] font-semibold text-heading">{request.requesterName}</p>
          <p className="m-0 mt-0.5 text-[12.5px] text-muted">
            {request.requesterContact}
            {' · '}
            <span dir="ltr">{formatDate(request.receivedAt, language)}</span>
          </p>
        </div>
        <Badge background={style.background} color={style.color}>
          <Icon name={style.icon} size={12} className="me-1" />
          {statusWording(request.status, t)}
        </Badge>
      </button>
    </Card>
  )
}

function LogRequestForm({
  busy,
  onSubmit,
}: {
  busy: boolean
  onSubmit: (input: {
    requesterName: string
    requesterContact: string
    channel: ErasureRequestChannel
    customerId?: string | null
    requestNote?: string | null
  }) => void
}) {
  const { t } = usePreferences()
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [channel, setChannel] = useState<ErasureRequestChannel>('email')
  const [customerId, setCustomerId] = useState('')
  const [note, setNote] = useState('')

  const ready = name.trim() !== '' && contact.trim() !== ''

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 text-sm font-semibold text-heading">{t('Log a request')}</h2>
      <p className="m-0 text-[12.5px] text-muted">
        {t('Record the name and contact exactly as the person gave them. Matching them to a customer record is a separate step.')}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="dsr-name" className="text-[12px] text-muted">
            {t('Name as given')}
          </label>
          <Input
            id="dsr-name"
            inputSize="sm"
            className="w-56"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="dsr-contact" className="text-[12px] text-muted">
            {t('Email or phone as given')}
          </label>
          <Input
            id="dsr-contact"
            inputSize="sm"
            className="w-56"
            dir="ltr"
            value={contact}
            onChange={(event) => setContact(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="dsr-channel" className="text-[12px] text-muted">
            {t('How it arrived')}
          </label>
          <Select
            id="dsr-channel"
            className="w-40"
            value={channel}
            onChange={(event) => setChannel(event.target.value as ErasureRequestChannel)}
          >
            {CHANNELS.map((option) => (
              <option key={option} value={option}>
                {channelWording(option, t)}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="dsr-customer" className="text-[12px] text-muted">
            {t('Customer record (optional)')}
          </label>
          <Input
            id="dsr-customer"
            inputSize="sm"
            className="w-64"
            dir="ltr"
            placeholder={t('Leave blank to match later')}
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="dsr-note" className="text-[12px] text-muted">
          {t('What they asked for, in their words')}
        </label>
        <Textarea
          id="dsr-note"
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <Button
          variant="primary"
          disabled={busy || !ready}
          onClick={() => {
            onSubmit({
              requesterName: name.trim(),
              requesterContact: contact.trim(),
              channel,
              customerId: customerId.trim() === '' ? null : customerId.trim(),
              requestNote: note.trim() === '' ? null : note.trim(),
            })
            setName('')
            setContact('')
            setCustomerId('')
            setNote('')
          }}
        >
          {busy ? t('Saving...') : t('Log the request')}
        </Button>
      </div>
    </Card>
  )
}

function channelWording(channel: ErasureRequestChannel, t: (source: string) => string): string {
  switch (channel) {
    case 'email':
      return t('By email')
    case 'phone':
      return t('By phone')
    case 'in_person':
      return t('In person')
    case 'letter':
      return t('By letter')
    case 'portal':
      return t('Through the app')
  }
}

function outcomeWording(outcome: ErasureOutcomeKind, t: (source: string) => string): string {
  switch (outcome) {
    case 'erased':
      return t('Erased')
    case 'nothing_held':
      return t('Nothing held')
    case 'already_erased':
      return t('Already erased')
    case 'retained_by_law':
      return t('Kept — the law requires it')
    case 'not_linkable':
      return t('Cannot be linked to one person')
    case 'failed':
      return t('Could not be processed')
  }
}

function RequestDetail({
  detail,
  busy,
  say,
  onIdentify,
  onVerify,
  onVerifyOfficial,
  onExecute,
  onRefuse,
}: {
  detail: ErasureRequestDetail
  busy: boolean
  say: (text: LocalizedText) => string
  onIdentify: (customerId: string) => void
  onVerify: (note: string) => void
  onVerifyOfficial: () => void
  onExecute: () => void
  onRefuse: (reason: string) => void
}) {
  const { t } = usePreferences()
  const { request, preview, consent, officialIdentityCheck } = detail
  const [customerId, setCustomerId] = useState('')
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')

  const finished = request.status === 'completed' || request.status === 'refused'

  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-sm font-semibold text-heading">{t('Handling this request')}</h2>

      <Card className="flex flex-col gap-2 p-4">
        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-2">
          <div>
            <dt className="text-muted">{t('Asked by')}</dt>
            <dd className="m-0 text-body">
              {request.requesterName} · <span dir="ltr">{request.requesterContact}</span>
            </dd>
          </div>
          <div>
            <dt className="text-muted">{t('Matched customer record')}</dt>
            <dd className="m-0 text-body">
              {request.customerId ? (
                request.customerName ?? t('Erased — the name has been anonymised')
              ) : (
                <span className="text-salis-orange">{t('Not matched yet')}</span>
              )}
            </dd>
          </div>
        </dl>
        {request.requestNote ? (
          <p className="m-0 text-[12.5px] text-body">{request.requestNote}</p>
        ) : null}
        {request.identityVerificationNote ? (
          <p className="m-0 flex items-start gap-1.5 text-[12px] text-muted">
            <Icon name="ShieldCheck" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            {request.identityVerificationNote}
          </p>
        ) : null}
        {request.refusalReason ? (
          <p className="m-0 flex items-start gap-1.5 text-[12.5px] text-salis-orange">
            <Icon name="X" size={13} className="mt-0.5 flex-shrink-0" />
            {request.refusalReason}
          </p>
        ) : null}
      </Card>

      {!finished ? (
        <>
          {!request.customerId ? (
            <Card className="flex flex-col gap-2 p-4">
              <h3 className="m-0 text-[13px] font-semibold text-heading">
                {t('Step 1 — match the request to a customer record')}
              </h3>
              <p className="m-0 text-[12.5px] text-muted">
                {t('Nothing can be previewed or erased until the request names a record. The name the person gave is not matched automatically: a married name or a company account would match the wrong person.')}
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <Input
                  inputSize="sm"
                  className="w-64"
                  dir="ltr"
                  aria-label={t('Customer record identifier')}
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                />
                <Button
                  variant="outline"
                  disabled={busy || customerId.trim() === ''}
                  onClick={() => onIdentify(customerId.trim())}
                >
                  {t('Match')}
                </Button>
              </div>
            </Card>
          ) : null}

          {request.customerId && !request.identityVerifiedAt ? (
            <Card className="flex flex-col gap-2 p-4">
              <h3 className="m-0 text-[13px] font-semibold text-heading">
                {t('Step 2 — verify who is asking')}
              </h3>
              <div
                role="note"
                className="flex items-start gap-3 rounded-lg border border-salis-orange bg-tint-orange px-4 py-3"
              >
                <Icon name="AlertTriangle" size={18} className="mt-0.5 flex-shrink-0 text-salis-orange" />
                <p className="m-0 text-[13px] text-body">
                  {t('Check a document and say what you saw. Erasing on an unverified request deletes a real person’s data on somebody else’s word, and it cannot be undone.')}
                </p>
              </div>
              <label htmlFor="dsr-verify-note" className="text-[12px] text-muted">
                {t('How you established the identity')}
              </label>
              <Textarea
                id="dsr-verify-note"
                rows={2}
                value={note}
                placeholder={t('Which document you saw, and how it matched the record.')}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="flex flex-col items-end gap-1">
                  <Button variant="subtle" disabled onClick={onVerifyOfficial}>
                    <Icon name="Landmark" size={14} />
                    {t('Check against a government source')}
                  </Button>
                  {/* Rendered and disabled with the server's own reason: a
                      control that silently vanishes teaches nothing, and one
                      that pretends to work is worse. */}
                  {!officialIdentityCheck.available ? (
                    <p className="m-0 max-w-sm text-end text-[11.5px] text-muted">
                      {say(officialIdentityCheck.message)}
                    </p>
                  ) : null}
                </div>
                <Button variant="primary" disabled={busy || note.trim() === ''} onClick={() => onVerify(note.trim())}>
                  {t('Record my own check')}
                </Button>
              </div>
            </Card>
          ) : null}

          {preview ? (
            <PreviewCard
              preview={preview}
              say={say}
              canErase={request.identityVerifiedAt !== null}
              busy={busy}
              onExecute={onExecute}
            />
          ) : null}

          <Card className="flex flex-col gap-2 p-4">
            <h3 className="m-0 text-[13px] font-semibold text-heading">{t('Or refuse the request')}</h3>
            <label htmlFor="dsr-refuse" className="text-[12px] text-muted">
              {t('Why it is refused')}
            </label>
            <Textarea
              id="dsr-refuse"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <div className="flex justify-end">
              <Button variant="outline" disabled={busy || reason.trim() === ''} onClick={() => onRefuse(reason.trim())}>
                {t('Refuse')}
              </Button>
            </div>
          </Card>
        </>
      ) : null}

      {request.items.length > 0 ? (
        <Card className="flex flex-col gap-2 p-4">
          <h3 className="m-0 text-[13px] font-semibold text-heading">{t('What was done, class by class')}</h3>
          <p className="m-0 text-[12.5px] text-muted">
            {t('This is the answer the person is owed. Every kind of data is listed, including the ones nothing happened to.')}
          </p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {request.items.map((item) => (
              <li key={item.dataClass} className="border-b border-border pb-1.5 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <span className="font-mono text-heading" dir="ltr">
                    {item.dataClass}
                  </span>
                  <span className={item.outcome === 'erased' ? 'text-salis-blue' : 'text-muted'}>
                    {outcomeWording(item.outcome, t)}
                    {item.rowsAffected > 0 ? (
                      <>
                        {' · '}
                        <span dir="ltr">{item.rowsAffected}</span>
                      </>
                    ) : null}
                  </span>
                </div>
                {item.reason ? <p className="m-0 mt-0.5 text-[12px] text-muted">{item.reason}</p> : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {consent ? <ConsentCard consent={consent} /> : null}
    </section>
  )
}

function PreviewCard({
  preview,
  say,
  canErase,
  busy,
  onExecute,
}: {
  preview: ErasurePreviewItem[]
  say: (text: LocalizedText) => string
  canErase: boolean
  busy: boolean
  onExecute: () => void
}) {
  const { t } = usePreferences()
  const totalRows = preview.reduce((total, item) => total + item.rowsFound, 0)

  return (
    <Card className="flex flex-col gap-2 p-4">
      <h3 className="m-0 text-[13px] font-semibold text-heading">
        {t('Step 3 — what the erasure will do')}
      </h3>
      <p className="m-0 text-[12.5px] text-muted">
        {t('Read this before erasing. It cannot be undone, and this is the last chance to notice the wrong record was matched.')}
      </p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {preview.map((item) => (
          <li key={item.dataClass} className="border-b border-border pb-1.5 last:border-b-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <span className="text-heading">{say(item.label)}</span>
              {item.exempt ? (
                <Badge background="var(--tint-neutral)" color="var(--text-muted)">
                  <Icon name="Lock" size={12} className="me-1" />
                  {t('Kept — the law requires it')}
                </Badge>
              ) : (
                <span className="text-body">
                  {outcomeWording(item.projectedOutcome, t)}
                  {item.rowsFound > 0 ? (
                    <>
                      {' · '}
                      <span dir="ltr">{item.rowsFound}</span> {t('rows')}
                    </>
                  ) : null}
                </span>
              )}
            </div>
            {item.reason ? <p className="m-0 mt-0.5 text-[12px] text-muted">{say(item.reason)}</p> : null}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[12.5px] text-muted">
          <span dir="ltr">{totalRows}</span> {t('rows will be anonymised')}
        </p>
        <Button variant="primary" disabled={busy || !canErase} onClick={onExecute}>
          <Icon name="UserMinus" size={15} />
          {busy ? t('Erasing...') : t('Carry out the erasure')}
        </Button>
      </div>
      {!canErase ? (
        <p className="m-0 flex items-start gap-1.5 text-[12px] text-salis-orange">
          <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0" />
          {t('Verify the identity first. Nothing can be erased until then.')}
        </p>
      ) : null}
    </Card>
  )
}

function ConsentCard({ consent }: { consent: ConsentSnapshot }) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-2 p-4">
      <h3 className="m-0 text-[13px] font-semibold text-heading">
        {t('What this person has consented to')}
      </h3>
      <p className="m-0 text-[12.5px] text-muted">
        {t('From the consent log, which records every decision they have made. Someone asking to be erased has often already withdrawn consent.')}
      </p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[12.5px]">
        {consent.marketing.map((entry) => (
          <li key={entry.channel} className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-heading">{entry.channel}</span>
            <span className="text-muted">
              {entry.decision === 'granted' ? (
                <span className="text-salis-blue">{t('Consent given')}</span>
              ) : entry.decision === 'withdrawn' ? (
                <span className="text-salis-orange">{t('Consent withdrawn')}</span>
              ) : (
                /* No decision is not a withdrawal. Marketing treats only a
                   grant as permission, and the screen says which it is. */
                t('No decision on record')
              )}
              {entry.policyVersion ? ` · ${entry.policyVersion}` : ''}
            </span>
          </li>
        ))}
      </ul>
      <p className="m-0 text-[12px] text-muted">
        <span dir="ltr">{consent.notificationPreferencesSet}</span>{' '}
        {t('notification preferences set, of which')}{' '}
        <span dir="ltr">{consent.notificationPreferencesOff}</span> {t('are switched off')}
      </p>
    </Card>
  )
}
