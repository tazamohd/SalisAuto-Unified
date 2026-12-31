import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCollection } from '@/data/useCollection'
import type { MessagingState } from '@/data/repository'

/** Pieces the CRM / loyalty screens share (BLK-013 wave 2, pack AG): the
 *  Loyalty Program, Customer Loyalty, Referral Program, Marketing Automation,
 *  Appointment Reminders and Chat screens. */

/** The screen's API does not exist in this build. Said plainly rather than a
 *  fixture standing in for it. The endpoint is kept on the element
 *  (`data-endpoint`) for whoever inspects the page and never printed: an API
 *  path means nothing to the person reading the notice. */
export function ApiRequiredNotice({
  icon,
  title,
  description,
  endpoint,
}: {
  icon: string
  title: string
  description: string
  endpoint: string
}) {
  const { t } = usePreferences()
  return (
    <Card className="p-5" data-endpoint={endpoint}>
      <EmptyState icon={icon} title={t(title)} description={t(description)} />
      <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
        {t("Shown once this build is connected to the workshop's server.")}
      </p>
    </Card>
  )
}

/** A short explanatory note in the screens' one notice style. */
export function Note({ icon = 'Info', title, children }: { icon?: string; title: string; children?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3">
      <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
        <Icon name={icon} size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{t(title)}</p>
        {children ? <div className="mt-0.5 text-muted">{children}</div> : null}
      </div>
    </div>
  )
}

/** What the SMS/WhatsApp transport will do with a send, stated before anyone
 *  presses one. Unconfigured refuses; mock simulates; neither delivers. */
export function MessagingNotice({ messaging }: { messaging: MessagingState }) {
  const { t } = usePreferences()
  if (messaging.mock) {
    return (
      <Note icon="PlugZap" title="Mock messaging transport">
        {t('Every send is simulated and flagged as mock. No message reaches a phone.')}
      </Note>
    )
  }
  return (
    <Note icon="PlugZap" title="SMS and WhatsApp are not configured">
      {t('Sending refuses until a provider is deployed and these settings are set:')}{' '}
      <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">
        {messaging.requires.join(', ')}
      </span>
    </Note>
  )
}

const TONE: Record<string, readonly [string, string]> = {
  blue: ['var(--tint-blue)', 'var(--salis-blue)'],
  orange: ['var(--tint-orange)', 'var(--salis-orange)'],
  neutral: ['var(--tint-neutral)', 'var(--text-muted)'],
}

/** Blue for done, orange for needs attention, neutral for inert — the palette
 *  has no green or red to spend on status. */
const STATUS_TONE: Record<string, keyof typeof TONE> = {
  open: 'blue',
  closed: 'neutral',
  pending: 'orange',
  rewarded: 'blue',
  cancelled: 'neutral',
  queued: 'orange',
  sent_mock: 'blue',
  accepted: 'blue',
  refused_unconfigured: 'orange',
  failed: 'orange',
  no_audience: 'neutral',
  unsupported_trigger: 'orange',
  earn: 'blue',
  redeem: 'orange',
  reversal: 'neutral',
  adjust: 'neutral',
}

const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  closed: 'Closed',
  pending: 'Pending',
  rewarded: 'Rewarded',
  cancelled: 'Cancelled',
  queued: 'Queued',
  sent_mock: 'Sent (mock)',
  accepted: 'Accepted by provider',
  refused_unconfigured: 'Refused: not configured',
  failed: 'Failed',
  no_audience: 'No audience',
  unsupported_trigger: 'Unsupported trigger',
  earn: 'Earn',
  redeem: 'Redeem',
  reversal: 'Reversal',
  adjust: 'Adjustment',
}

export function StatusPill({ status }: { status: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TONE[STATUS_TONE[status] ?? 'neutral'] ?? TONE.neutral!
  return (
    <Badge background={bg} color={fg}>
      {t(STATUS_LABEL[status] ?? status)}
    </Badge>
  )
}

/** A signed points figure, always LTR so a minus sign stays in front. */
export function Points({ value, signed }: { value: number; signed?: boolean }) {
  const text = value.toLocaleString('en-US')
  return (
    <span dir="ltr" className="font-mono">
      {signed && value > 0 ? `+${text}` : text}
    </span>
  )
}

/** Picks a customer from the real `customers` collection, searched on the
 *  server. Used wherever a screen needs "which customer". */
export function CustomerPicker({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (customerId: string) => void
  label: string
}) {
  const { t } = usePreferences()
  const [query, setQuery] = useState('')
  const { data: rows = [], isLoading } = useCollection('customers', { q: query.trim() || undefined, pageSize: 50 })
  const options = rows as readonly { _id?: string; name?: string; phone?: string }[]
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('Search customers')}
        aria-label={t('Search customers')}
        inputSize="sm"
        className="sm:max-w-[220px]"
      />
      <Select value={value} onChange={(event) => onChange(event.target.value)} aria-label={t(label)} className="min-w-0 sm:flex-1">
        <option value="">{isLoading ? t('Loading…') : t(label)}</option>
        {options
          .filter((row) => row._id)
          .map((row) => (
            <option key={row._id} value={row._id}>
              {row.name ?? row._id} {row.phone ? `· ${row.phone}` : ''}
            </option>
          ))}
      </Select>
    </div>
  )
}
