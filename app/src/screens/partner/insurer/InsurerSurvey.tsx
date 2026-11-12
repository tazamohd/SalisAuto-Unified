import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { InsurerLineVerdict, InsurerSurveyDetail, InsurerSurveySlot } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { PartnerField } from '@/components/partner/PartnerField'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { insurerApi } from '@/data/repository/apis-partner-insurer'
import { partnerApi } from '@/data/repository/apis-partner'
import { RepositoryError } from '@/data/repository/types'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { SurveyStatusChip } from './InsurerSurveys'
import { LoadGate, ProtectedImage, sarToHalalas, useAct, useErrorText, useInsurerGrants, useInsurerLoad } from './shared'

/** One survey, `/partner/insurer/survey?id=…` (INSSurvey, capture side).
 *
 *  Built for a phone in a car park: the eight required photographs as large
 *  tap targets that open the camera, a verdict on each estimate line, and one
 *  send button that stays disabled until nothing is missing. The server holds
 *  the same rule and refuses an incomplete report.
 *
 *  A manager (or owner) uses the same screen to schedule the visit and choose
 *  the surveyor. */

const SLOT_LABEL: Record<InsurerSurveySlot, string> = {
  front: 'Front',
  rear: 'Rear',
  right: 'Right side',
  left: 'Left side',
  odometer: 'Odometer',
  vin: 'Chassis number',
  damage_close_1: 'Damage, close-up 1',
  damage_close_2: 'Damage, close-up 2',
}

const SLOTS = Object.keys(SLOT_LABEL) as InsurerSurveySlot[]

const VERDICT_LABEL: Record<InsurerLineVerdict, string> = {
  accept: 'Accept',
  alternative: 'Alternative part',
  reduce: 'Reduce',
  reject: 'Reject',
}

export function InsurerSurvey() {
  const { t } = usePreferences()
  const id = useSearchParams()[0].get('id') ?? ''
  if (!id) {
    return (
      <PartnerEmpty
        icon="ClipboardCheck"
        title={t('Choose a survey')}
        description={t('Open a survey from the survey list to see it here.')}
        action={{ label: t('Go to surveys'), to: '/partner/insurer/surveys' }}
      />
    )
  }
  return <SurveyLoader id={id} />
}

function SurveyLoader({ id }: { id: string }) {
  const loader = useInsurerLoad((api) => api.survey(id), id)
  return (
    <div className="flex flex-col gap-6">
      <BackLink to="/partner/insurer/surveys" label="Surveys" />
      <LoadGate loader={loader}>
        {(detail) => <SurveyBody detail={detail} reload={loader.reload} />}
      </LoadGate>
    </div>
  )
}

interface LineDraft {
  verdict: InsurerLineVerdict
  amount: string
}

function SurveyBody({ detail, reload }: { detail: InsurerSurveyDetail; reload: () => Promise<void> }) {
  const { t, language } = usePreferences()
  const act = useAct()
  const grants = useInsurerGrants()
  const api = insurerApi
  const { survey } = detail
  const open = survey.status === 'requested' || survey.status === 'scheduled'
  const mineToDo = open && survey.surveyorMemberId !== null && (survey.surveyorMemberId === grants.memberId || grants.has('e'))
  const [drafts, setDrafts] = useState<Record<string, LineDraft>>({})
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState<InsurerSurveySlot | null>(null)
  const inputs = useRef<Partial<Record<InsurerSurveySlot, HTMLInputElement | null>>>({})

  if (!api) return null
  const have = new Map(survey.shots.map((s) => [s.slot, s.id]))
  const missing = detail.missingSlots.length

  async function upload(slot: InsurerSurveySlot, file: File | undefined) {
    if (!file || !api) return
    setUploading(slot)
    const ok = await act(() => api.uploadSurveyPhoto(survey.id, slot, file), t('Photograph saved'))
    setUploading(null)
    if (ok) await reload()
  }

  const draftOf = (lineId: string): LineDraft => drafts[lineId] ?? { verdict: 'accept', amount: '' }

  async function send() {
    if (!api) return
    const lines: { lineId: string; verdict: InsurerLineVerdict; approvedHalalas?: number }[] = []
    for (const line of detail.lines) {
      const d = draftOf(line.id)
      if (d.verdict === 'alternative' || d.verdict === 'reduce') {
        const paid = sarToHalalas(d.amount)
        if (paid === null || paid > line.amountHalalas) {
          setError(t('Enter an amount no higher than the workshop’s price for every line you reduce.'))
          return
        }
        lines.push({ lineId: line.id, verdict: d.verdict, approvedHalalas: paid })
      } else {
        lines.push({ lineId: line.id, verdict: d.verdict })
      }
    }
    setError(null)
    setBusy(true)
    const ok = await act(
      () => api.submitSurvey(survey.id, { lines, ...(note.trim() ? { note: note.trim() } : {}) }),
      t('Survey report sent'),
    )
    setBusy(false)
    if (ok) await reload()
  }

  return (
    <>
      <PageHeader
        title={detail.claimRef}
        titleEn={`${detail.workshopName} · ${detail.caseNumber}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <SurveyStatusChip status={survey.status} />
            <span dir="ltr">{detail.vehicleLabel}</span>
          </span>
        }
      />

      {survey.status === 'submitted' ? (
        <Alert variant="info" title={t('Report sent')}>
          {survey.submittedAt ? formatDate(survey.submittedAt, language, DATE_TIME) : null}
        </Alert>
      ) : null}
      {survey.status === 'cancelled' ? <Alert variant="info" title={t('This survey was cancelled')}>{t('No report is needed.')}</Alert> : null}

      {open && grants.has('e') ? <Schedule detail={detail} reload={reload} /> : null}

      <Card padded className="flex flex-col gap-4">
        <CardHeader icon="Camera" title={t('Photographs')} />
        <p className="m-0 text-sm text-muted">
          {missing === 0 ? t('All photographs are in.') : `${missing} ${t('photographs still needed')}`}
        </p>
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
          {SLOTS.map((slot) => {
            const photoId = have.get(slot)
            return (
              <li key={slot} className="flex flex-col gap-1.5">
                {photoId ? (
                  <ProtectedImage path={api.surveyPhotoPath(survey.id, photoId)} alt={t(SLOT_LABEL[slot])} className="aspect-[4/3] w-full rounded-md" />
                ) : (
                  <span className="flex aspect-[4/3] w-full items-center justify-center rounded-md border border-dashed border-border-strong bg-inset text-muted">
                    <Icon name="Camera" size={28} />
                  </span>
                )}
                <span className="text-xs font-semibold text-heading">{t(SLOT_LABEL[slot])}</span>
                {mineToDo ? (
                  <>
                    <input
                      ref={(el) => {
                        inputs.current[slot] = el
                      }}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="sr-only"
                      tabIndex={-1}
                      aria-label={`${t('Choose a photograph for')} ${t(SLOT_LABEL[slot])}`}
                      onChange={(e) => {
                        void upload(slot, e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                    <Button
                      size="sm"
                      variant={photoId ? 'outline' : 'secondary'}
                      loading={uploading === slot}
                      onClick={() => inputs.current[slot]?.click()}
                    >
                      {photoId ? t('Retake') : t('Take photo')}
                    </Button>
                  </>
                ) : null}
              </li>
            )
          })}
        </ul>
      </Card>

      <Card padded className="flex flex-col gap-4">
        <CardHeader icon="ListChecks" title={t('Your assessment')} />
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {detail.lines.map((line) => {
            const d = draftOf(line.id)
            const sent = line.surveyDecision
            return (
              <li key={line.id} className="flex flex-col gap-2 border-b border-border pb-3 last:border-b-0">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-semibold text-heading">{line.description}</span>
                  <Money halalas={line.amountHalalas} className="text-sm" />
                </div>
                {mineToDo ? (
                  <div className="flex flex-wrap gap-2">
                    <Select
                      size="sm"
                      aria-label={`${t('Verdict for')} ${line.description}`}
                      value={d.verdict}
                      onChange={(e) => setDrafts((c) => ({ ...c, [line.id]: { ...d, verdict: e.target.value as InsurerLineVerdict } }))}
                    >
                      {(Object.keys(VERDICT_LABEL) as InsurerLineVerdict[]).map((v) => (
                        <option key={v} value={v}>
                          {t(VERDICT_LABEL[v])}
                        </option>
                      ))}
                    </Select>
                    {d.verdict === 'alternative' || d.verdict === 'reduce' ? (
                      <Input
                        size="sm"
                        dir="ltr"
                        inputMode="decimal"
                        aria-label={`${t('Amount to pay for')} ${line.description}`}
                        value={d.amount}
                        onChange={(e) => setDrafts((c) => ({ ...c, [line.id]: { ...d, amount: e.target.value } }))}
                      />
                    ) : null}
                  </div>
                ) : sent ? (
                  <span className="text-sm text-body">
                    {t(VERDICT_LABEL[sent.verdict])} · <Money halalas={sent.approvedHalalas} />
                  </span>
                ) : null}
              </li>
            )
          })}
        </ul>
        {mineToDo ? (
          <>
            <PartnerField label={t('Note to the reviewer')}>
              {({ invalid: _invalid, ...props }) => (
                <Textarea {...props} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              )}
            </PartnerField>
            {error ? (
              <p role="alert" className="m-0 text-[13px] font-medium text-orange-ink">
                {error}
              </p>
            ) : null}
            <Button variant="primary" disabled={missing > 0} loading={busy} onClick={() => void send()}>
              {t('Send the report')}
            </Button>
            {missing > 0 ? <p className="m-0 text-xs text-muted">{t('Take every photograph before you send the report.')}</p> : null}
          </>
        ) : survey.note ? (
          <p className="m-0 text-sm text-body">{survey.note}</p>
        ) : null}
      </Card>
    </>
  )
}

/** Book the visit and name the surveyor. The team list is the foundation's
 *  own read; if the member may not read it, the visit can still be booked for
 *  oneself. */
function Schedule({ detail, reload }: { detail: InsurerSurveyDetail; reload: () => Promise<void> }) {
  const { t, language } = usePreferences()
  const errorText = useErrorText()
  const act = useAct()
  const grants = useInsurerGrants()
  const [when, setWhen] = useState('')
  const [surveyor, setSurveyor] = useState('')
  const [team, setTeam] = useState<{ id: string; name: string }[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    void partnerApi
      ?.team()
      .then(({ members }) => {
        if (!live) return
        setTeam(
          members
            .filter((m) => m.status === 'active' && (m.role === 'ins_surveyor' || m.role === 'ins_manager' || m.role === 'partner_owner'))
            .map((m) => ({ id: m.id, name: m.name })),
        )
      })
      .catch((cause: unknown) => {
        // A role without the team grant books the visit for itself; any other failure is shown.
        if (live && !(cause instanceof RepositoryError && cause.code === 'forbidden')) setError(errorText(cause))
      })
    return () => {
      live = false
    }
  }, [])

  async function book() {
    if (!insurerApi) return
    const date = new Date(when)
    if (!when || Number.isNaN(date.getTime())) {
      setError(t('Choose the date and time of the visit.'))
      return
    }
    const who = surveyor || detail.survey.surveyorMemberId || grants.memberId
    if (!who) {
      setError(t('Choose who will carry out the survey.'))
      return
    }
    setError(null)
    setBusy(true)
    const ok = await act(
      () => insurerApi!.scheduleSurvey(detail.survey.id, { scheduledFor: date.toISOString(), surveyorMemberId: who }),
      t('Visit scheduled'),
    )
    setBusy(false)
    if (ok) await reload()
  }

  return (
    <Card padded className="flex flex-col gap-4">
      <CardHeader icon="CalendarClock" title={t('Schedule the visit')} />
      {detail.survey.scheduledFor ? (
        <p className="m-0 text-sm text-muted">
          {t('Booked for')} {formatDate(detail.survey.scheduledFor, language, DATE_TIME)}
          {detail.survey.surveyorName ? ` · ${detail.survey.surveyorName}` : ''}
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <PartnerField label={t('Date and time')} error={error}>
          {(props) => <Input {...props} type="datetime-local" dir="ltr" value={when} onChange={(e) => setWhen(e.target.value)} />}
        </PartnerField>
        <PartnerField label={t('Surveyor')}>
          {({ invalid: _invalid, ...props }) => (
            <Select {...props} value={surveyor} onChange={(e) => setSurveyor(e.target.value)}>
              <option value="">{t('Me')}</option>
              {team
                .filter((m) => m.id !== grants.memberId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </Select>
          )}
        </PartnerField>
      </div>
      <div>
        <Button variant="primary" loading={busy} onClick={() => void book()}>
          {t('Schedule')}
        </Button>
      </div>
    </Card>
  )
}
