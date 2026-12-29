import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { CampaignOverview, CampaignSchedule, CampaignSendChannel, CampaignWhen } from '@contract'
import {
  CAMPAIGN_AUDIENCE_GROUPS,
  CAMPAIGN_MESSAGE_MAX,
  smsParts,
  unknownCampaignBlanks,
  type CampaignAudienceGroup,
} from '@contract/rules/campaigns'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { campaignsApi } from '@/data/repository/apis-campaigns'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { repositoryMessage } from '../registry/writes'
import { CAMPAIGNS_KEY, count, panel, useGroupLabel, useSendTime } from './campaign-parts'

const field = 'flex flex-col gap-1.5 text-[13px] font-semibold text-heading'

/** One choice of a few, drawn as the board's tab strip. */
function Choice<Id extends string>({ label, value, options, onChange }: {
  label: string
  value: Id
  options: readonly { id: Id; label: string; disabled?: boolean }[]
  onChange: (id: Id) => void
}) {
  const { t } = usePreferences()
  return (
    <div role="group" aria-label={t(label)} className="flex gap-1 overflow-x-auto rounded-[10px] bg-tint-neutral p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          disabled={option.disabled}
          onClick={() => onChange(option.id)}
          className={cn(
            'h-10 flex-shrink-0 cursor-pointer whitespace-nowrap rounded-lg border-none px-3.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright disabled:cursor-not-allowed disabled:line-through',
            value === option.id ? 'bg-card text-heading' : 'bg-transparent text-muted',
          )}
        >
          {t(option.label)}
        </button>
      ))}
    </div>
  )
}

/** «Now», on the workshop's clock, in the shape a date-and-time field takes. */
function nowIn(timeZone: string | undefined): string {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short' }).format(new Date())
  return parts.replace(' ', 'T')
}

export function CampaignComposer({ overview }: { overview: CampaignOverview | undefined }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const sendTime = useSendTime(overview?.timeZone)
  const labelOf = useGroupLabel(overview?.make)
  const [picked, setPicked] = useState<readonly CampaignAudienceGroup[]>(['service_due'])
  const [chosen, setChosen] = useState<CampaignSendChannel | null>(null)
  const [when, setWhen] = useState<CampaignWhen['kind']>('sunday')
  const [at, setAt] = useState('')
  const [named, setNamed] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [done, setDone] = useState<string | null>(null)

  const channels = overview?.channels ?? []
  /* A channel that is not set up is never the one left chosen. */
  const channel = chosen ?? channels[0] ?? 'whatsapp'
  const make = overview?.make ?? undefined
  const offered = CAMPAIGN_AUDIENCE_GROUPS.filter((group) => group !== 'make' || make)
  const groups = offered.filter((group) => picked.includes(group))
  const name = named ?? groups.map(labelOf).join(rtl ? '، ' : ', ')

  const audience = { groups, ...(groups.includes('make') ? { make } : {}) }
  const counted = useQuery({
    queryKey: ['campaigns', 'audience', audience],
    queryFn: () => campaignsApi!.audience(audience),
    enabled: campaignsApi !== null && groups.length > 0,
  })
  const matched = groups.length === 0 ? 0 : counted.data?.matched
  const agreed = groups.length === 0 ? 0 : counted.data?.agreed[channel]

  const save = useMutation({
    mutationFn: (campaign: CampaignSchedule) => campaignsApi!.schedule(campaign),
    onSuccess: (saved, campaign) => {
      setDone(
        `${t('Campaign scheduled for')} ${count(saved.agreed)} ${t('customers')} · ${
          campaign.when.kind === 'now' ? t('sending starts within a minute') : sendTime(saved.scheduledAt)
        }`,
      )
      /* Emptied, so a second press cannot schedule the same thing again. */
      setMessage('')
      setNamed(null)
      void queryClient.invalidateQueries({ queryKey: CAMPAIGNS_KEY })
    },
    onError: (error) =>
      toast.show({ title: t('The campaign was not scheduled'), description: repositoryMessage(error, t, rtl), error: true }),
  })

  const [unknown] = unknownCampaignBlanks(message)
  let reason: string | null = null
  if (campaignsApi === null) reason = t('Campaigns are sent by the workshop’s server, which this build is not connected to.')
  else if (channels.length === 0) reason = overview ? t('Messages are not set up for this workshop, so no campaign can be sent yet.') : ''
  else if (groups.length === 0) reason = t('Choose who the campaign is for.')
  else if (counted.isError) reason = t('Could not count the customers. Try again.')
  else if (agreed === undefined) reason = t('Counting customers…')
  else if (agreed === 0) reason = t('None of these customers has agreed to offers on this channel, so nothing can be sent.')
  else if (!message.trim()) reason = t('Write the message first.')
  else if (unknown !== undefined) reason = `${t('A campaign cannot fill in this blank:')} {{${unknown}}}`
  else if (!name.trim()) reason = t('Give the campaign a name.')
  else if (when === 'at' && !at) reason = t('Choose a date and a time.')
  const blocked = reason !== null || save.isPending

  const submit = () => {
    if (blocked) return
    setDone(null)
    save.mutate({
      name: name.trim().slice(0, 200),
      channel,
      audience,
      message: message.trim(),
      when: when === 'at' ? { kind: 'at', at } : { kind: when },
    })
  }

  const templates = overview?.templates.filter((template) => template.channel === channel) ?? []
  const pieces = channel === 'sms' ? smsParts(message.trim()) : 1

  return (
    <section className={panel} aria-labelledby="campaigns-new">
      <h2 id="campaigns-new" className="m-0 text-[16px] font-bold text-heading">{t('New campaign')}</h2>
      {done ? (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-border bg-tint-blue px-4 py-3.5 text-[14px] font-semibold text-blue-ink">
          <Icon name="Check" size={16} className="mt-0.5 flex-shrink-0" />
          <span>{done}</span>
        </div>
      ) : null}

      <span className="text-[13px] font-semibold text-heading">{t('Audience')}</span>
      <div role="group" aria-label={t('Audience')} className="flex flex-wrap gap-2">
        {offered.map((group) => {
          const on = picked.includes(group)
          const size = overview?.audiences.find((item) => item.group === group)?.count
          return (
            <button
              key={group}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(on ? picked.filter((item) => item !== group) : [...picked, group])}
              className={cn(
                'h-10 flex-shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright',
                on ? 'border-sidebar bg-sidebar text-white' : 'border-border bg-card text-body',
              )}
            >
              {labelOf(group)}
              {size === undefined ? null : <> · <span dir="ltr">{count(size)}</span></>}
            </button>
          )
        })}
      </div>
      <dl className="m-0 flex flex-wrap gap-4 rounded-lg bg-page p-3">
        <Total label={t('Matching')} value={matched} />
        <Total label={t('Agreed to offers')} value={agreed} strong />
      </dl>
      <span className="text-[12px] text-muted">
        {t('Only customers who agreed to marketing offers are written to (Personal Data Protection Law).')}
      </span>

      <div className="flex flex-wrap gap-3">
        <Choice
          label="Channel"
          value={channel}
          onChange={setChosen}
          options={[
            { id: 'whatsapp', label: 'WhatsApp', disabled: overview !== undefined && !channels.includes('whatsapp') },
            { id: 'sms', label: 'SMS', disabled: overview !== undefined && !channels.includes('sms') },
          ]}
        />
        <Choice
          label="When"
          value={when}
          onChange={setWhen}
          options={[
            { id: 'now', label: 'Now' },
            { id: 'sunday', label: 'Sunday 9 AM' },
            { id: 'at', label: 'Custom' },
          ]}
        />
      </div>
      {when === 'at' ? (
        <label className={cn(field, 'max-w-[280px]')}>
          {t('Date and time at the workshop')}
          <Input type="datetime-local" value={at} min={nowIn(overview?.timeZone)} onChange={(event) => setAt(event.target.value)} />
        </label>
      ) : null}

      <label className={field}>
        {t('Campaign name')}
        <Input value={name} maxLength={200} dir="auto" onChange={(event) => setNamed(event.target.value)} />
      </label>
      {templates.length > 0 ? (
        <label className={field}>
          {t('Start from a template')}
          <Select
            value=""
            onChange={(event) => {
              const template = templates.find((item) => item.id === event.target.value)
              if (template) setMessage(template.body.slice(0, CAMPAIGN_MESSAGE_MAX))
            }}
          >
            <option value="">{t('Choose a template')}</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>{template.name}</option>
            ))}
          </Select>
        </label>
      ) : null}
      <label className={field}>
        {t('Message')}
        <Textarea value={message} maxLength={CAMPAIGN_MESSAGE_MAX} rows={4} dir="auto" onChange={(event) => setMessage(event.target.value)} />
      </label>
      <span className="text-[12px] text-muted">
        {t('These blanks are filled in for each customer:')} <bdi dir="ltr" className="font-mono">{'{{customer.name}} {{org.name}}'}</bdi>
      </span>
      <div className="flex flex-wrap justify-between gap-2 text-[13px]">
        <Link to="/templates" className="font-semibold text-link">{t('Message templates')}</Link>
        {agreed ? (
          <span className="text-muted">
            {t(channel === 'sms' ? 'About' : 'Up to')} <span dir="ltr" className="font-mono">{count(agreed * pieces)}</span>{' '}
            {t(channel === 'sms' ? 'SMS messages' : 'WhatsApp messages')}
          </span>
        ) : null}
      </div>
      {reason ? <Reason alarm={agreed === 0 && groups.length > 0}>{reason}</Reason> : null}
      <Button
        size="lg"
        aria-disabled={blocked}
        loading={save.isPending}
        className={cn(
          'self-start max-md:w-full',
          reason !== null && 'cursor-not-allowed !border !border-border !bg-tint-neutral !text-muted',
        )}
        onClick={submit}
      >
        {t('Schedule campaign')}
      </Button>
    </section>
  )
}

function Total({ label, value, strong }: { label: string; value: number | undefined; strong?: boolean }) {
  return (
    <div className="flex flex-col">
      <dt className={cn('text-[12px]', strong ? 'text-blue-ink' : 'text-muted')}>{label}</dt>
      <dd dir="ltr" className={cn('m-0 font-mono text-[20px] font-semibold rtl:text-right', strong ? 'text-link' : 'text-heading')}>
        {value === undefined ? '—' : count(value)}
      </dd>
    </div>
  )
}

function Reason({ alarm, children }: { alarm: boolean; children: ReactNode }) {
  return (
    <p role="status" className={cn('m-0 flex items-start gap-2 text-[13px]', alarm ? 'font-semibold text-orange-ink' : 'text-muted')}>
      <Icon name={alarm ? 'AlertTriangle' : 'Info'} size={16} className="mt-0.5 flex-shrink-0" />
      <span>{children}</span>
    </p>
  )
}
