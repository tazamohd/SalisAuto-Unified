import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import { crmChannelsApi, type CallDirection, type CallLogRow, type CallOutcome } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiGap, CustomerPicker, Stamp, errorText, useRefresh } from '@/screens/crm/channels-ui'
import { OUTCOME_LABEL, DIRECTION_LABEL, Duration, startOfToday } from './call-ui'

/** Agent Console (BLK-013 wave 2, pack AG).
 *
 *  There is no telephony integration: no queue, no ringing call, no automatic
 *  capture. What this console does is what an agent actually does — record
 *  the call they just handled (who, which direction, the outcome, how long
 *  it took if they timed it, what was said) and, when the caller needs a call
 *  back, open a follow-up CRM task in the same save. Today's figures are the
 *  server's count of the calls agents logged since local midnight
 *  (`GET /callcenter/calls/summary`), never a queue metric nothing measures. */
export function CallCenter() {
  const { t } = usePreferences()
  const { role } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const refresh = useRefresh('callcenter')
  const [since] = useState(startOfToday)
  const [customerId, setCustomerId] = useState('')
  const [callerName, setCallerName] = useState('')
  const [phone, setPhone] = useState('')
  const [direction, setDirection] = useState<CallDirection>('inbound')
  const [outcome, setOutcome] = useState<CallOutcome>('resolved')
  const [subject, setSubject] = useState('')
  const [notes, setNotes] = useState('')
  const [minutes, setMinutes] = useState('')
  const [followUp, setFollowUp] = useState('')
  const [saving, setSaving] = useState(false)

  const summary = useQuery({
    queryKey: ['callcenter', 'summary', since],
    queryFn: () => crmChannelsApi!.callSummary({ since }),
    enabled: crmChannelsApi !== null,
  })
  const recent = useQuery({
    queryKey: ['callcenter', 'recent', since],
    queryFn: () => crmChannelsApi!.calls({ since }),
    enabled: crmChannelsApi !== null,
  })
  const mayLog = can('callcenter', 'c', role)
  const mayFollowUp = can('crm', 'c', role)

  const header = (
    <FeatureHeader
      icon="Headphones"
      title="Agent Console"
      subtitle="Calls are logged by the agent — there is no phone-system integration"
      actions={
        <>
          <Button variant="outline" onClick={() => navigate('/appointment-calendar')}>
            <Icon name="CalendarPlus" size={15} />
            {t('Book Appointment')}
          </Button>
          <Button variant="outline" onClick={() => navigate('/call-center/logs')}>
            <Icon name="List" size={15} />
            {t('Call Logs')}
          </Button>
        </>
      }
    />
  )

  if (crmChannelsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-5 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="PhoneOff"
          title="Agent Console"
          endpoint="POST /callcenter/calls"
          detail="Calls are logged to the server by the agent. This build has no API configured, so no call is shown and none can be logged."
        />
      </div>
    )
  }

  const minutesValid = minutes.trim() === '' || /^\d+(\.\d)?$/.test(minutes.trim())
  const valid = subject.trim() !== '' && (customerId !== '' || callerName.trim() !== '') && minutesValid

  async function save() {
    if (!valid) return
    setSaving(true)
    try {
      const row = await crmChannelsApi!.logCall({
        ...(customerId ? { customerId } : { callerName: callerName.trim() }),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        direction,
        outcome,
        subject: subject.trim(),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(minutes.trim() ? { durationSeconds: Math.round(Number(minutes.trim()) * 60) } : {}),
        ...(followUp ? { followUpDate: followUp } : {}),
      })
      await refresh()
      setCustomerId('')
      setCallerName('')
      setPhone('')
      setSubject('')
      setNotes('')
      setMinutes('')
      setFollowUp('')
      toast.show({ title: t('Call logged'), description: row.code })
    } catch (cause) {
      toast.show({ title: t('The call was not logged'), description: errorText(cause), error: true })
    } finally {
      setSaving(false)
    }
  }

  const s = summary.data
  const stats: Stat[] = s
    ? [
        { label: 'Calls Logged Today', value: s.total, caption: `${s.inbound} ${t('inbound')} · ${s.outbound} ${t('outbound')}`, highlight: true },
        {
          label: 'Average Duration',
          value: s.averageDurationSeconds === null ? '—' : `${Math.floor(s.averageDurationSeconds / 60)}:${String(s.averageDurationSeconds % 60).padStart(2, '0')}`,
          caption: `${s.timedCalls} ${t('calls with a recorded duration')}`,
          tone: 'info',
        },
        { label: 'Follow-ups Open', value: s.followUpsOpen, caption: 'Call-back tasks not done', tone: 'warning' },
        { label: 'Resolved', value: s.byOutcome.find((o) => o.outcome === 'resolved')?.calls ?? 0, caption: 'On the call' },
      ]
    : []

  const columns: Column<CallLogRow>[] = [
    { header: 'When', cell: (c) => <Stamp value={c.calledAt} /> },
    { header: 'Caller', cell: (c) => <span className="font-medium text-heading">{c.customerName ?? c.callerName}</span> },
    { header: 'Direction', cell: (c) => t(DIRECTION_LABEL[c.direction]) },
    { header: 'Outcome', cell: (c) => t(OUTCOME_LABEL[c.outcome]) },
    { header: 'Subject', cell: (c) => c.subject },
    { header: 'Duration', cell: (c) => <Duration seconds={c.durationSeconds} />, className: 'text-end' },
  ]

  return (
    <div className="flex animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      {header}
      {summary.isLoading ? <Loading label={t('Loading today’s calls...')} /> : summary.isError ? (
        <ErrorState description={errorText(summary.error)} onRetry={() => void summary.refetch()} />
      ) : (
        <StatRow stats={stats} />
      )}

      {mayLog ? (
        <Card className="p-5">
          <h2 className="mb-3 mt-0 text-sm font-bold text-heading">{t('Log a call')}</h2>
          <form
            className="grid gap-4 md:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
          >
            <CustomerPicker id="call-customer" label="Customer (if known)" value={customerId} onChange={(id) => setCustomerId(id)} />
            <div className="grid gap-3">
              {customerId ? null : (
                <label className="grid gap-1.5">
                  <span className="text-[12px] font-medium text-muted">{t('Caller name')}</span>
                  <Input id="call-caller" value={callerName} onChange={(event) => setCallerName(event.target.value)} aria-label={t('Caller name')} />
                </label>
              )}
              <label className="grid gap-1.5">
                <span className="text-[12px] font-medium text-muted">{t('Phone')}</span>
                <Input id="call-phone" dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} aria-label={t('Phone')} />
              </label>
            </div>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-medium text-muted">{t('Direction')}</span>
              <Select id="call-direction" value={direction} onChange={(event) => setDirection(event.target.value as CallDirection)} aria-label={t('Direction')}>
                <option value="inbound">{t('Inbound')}</option>
                <option value="outbound">{t('Outbound')}</option>
              </Select>
            </label>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-medium text-muted">{t('Outcome')}</span>
              <Select id="call-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value as CallOutcome)} aria-label={t('Outcome')}>
                {(Object.keys(OUTCOME_LABEL) as CallOutcome[]).map((o) => (
                  <option key={o} value={o}>{t(OUTCOME_LABEL[o])}</option>
                ))}
              </Select>
            </label>
            <label className="grid gap-1.5 md:col-span-2">
              <span className="text-[12px] font-medium text-muted">{t('Subject')}</span>
              <Input id="call-subject" value={subject} onChange={(event) => setSubject(event.target.value)} aria-label={t('Subject')} />
            </label>
            <label className="grid gap-1.5 md:col-span-2">
              <span className="text-[12px] font-medium text-muted">{t('Notes')}</span>
              <Textarea id="call-notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} aria-label={t('Notes')} />
            </label>
            <label className="grid gap-1.5">
              <span className="text-[12px] font-medium text-muted">{t('Duration in minutes (if timed)')}</span>
              <Input id="call-minutes" dir="ltr" inputMode="decimal" value={minutes} onChange={(event) => setMinutes(event.target.value)} aria-label={t('Duration in minutes (if timed)')} />
            </label>
            {mayFollowUp ? (
              <label className="grid gap-1.5">
                <span className="text-[12px] font-medium text-muted">{t('Call back on (opens a task)')}</span>
                <Input id="call-follow-up" type="date" dir="ltr" value={followUp} onChange={(event) => setFollowUp(event.target.value)} aria-label={t('Call back on (opens a task)')} />
              </label>
            ) : null}
            <div className="flex justify-end md:col-span-2">
              <Button type="submit" disabled={!valid || saving}>
                <Icon name="PhoneCall" size={15} />
                {saving ? t('Saving...') : t('Log call')}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <p className="m-0 text-[13px] text-muted">{t('Your role reads the call log; call-centre agents record calls.')}</p>
      )}

      <h2 className="m-0 text-sm font-bold text-heading">{t('Logged today')}</h2>
      {recent.isError ? (
        <ErrorState description={errorText(recent.error)} onRetry={() => void recent.refetch()} />
      ) : (
        <DataTable
          caption="Calls logged today"
          columns={columns}
          rows={recent.data?.rows ?? []}
          loading={recent.isLoading}
          rowKey={(c) => c.id}
          empty={<p className="m-0 p-4 text-center text-[13px] text-muted">{t('No call has been logged today.')}</p>}
        />
      )}
      <p className="m-0 text-[12.5px] text-muted">
        {t('Queue length, waiting time, abandoned calls and recordings need a phone system, which is not connected, so none is shown.')}
      </p>
    </div>
  )
}
