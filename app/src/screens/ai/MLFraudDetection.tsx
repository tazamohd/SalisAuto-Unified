import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { aiPlatform } from '@/data/repository'
import type { FraudCheck, FraudCheckId } from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { DecisionNote, NumberSettingForm, Pill, formatHalalas } from '../compliance/shared'
import { AiPage, NoApiNote } from './ai-shared'
import { useFraudReview } from './useAi'

/** ML Fraud Detection (BLK-013 wave 2, pack AI).
 *
 *  There is no trained model in this system, so there is no fraud *score* and
 *  none is shown. What is here instead is labelled for what it is — a
 *  **rule-based review, not machine learning** — `GET /ai/fraud/review`: five
 *  named rules over recorded invoices and payments, each shown with its rule
 *  text and the records it flags.
 *
 *  Three rules need no setting (duplicate payment references, payments above an
 *  invoice's total, payments on a cancelled invoice). Two need the
 *  organization's own threshold — how large a discount, how large a cash
 *  payment deserves a second look (D-180, D-181) — and do not run until it is
 *  set; the owner (who holds `aiadmin:e`) can set each inline. What the data
 *  cannot answer is listed, with the reason. */
const CHECK_TITLE: Record<FraudCheckId, string> = {
  duplicate_payment_reference: 'Duplicate payment references',
  payments_exceed_invoice: 'Payments above the invoice total',
  payment_on_cancelled_invoice: 'Payments on cancelled invoices',
  discount_above_threshold: 'Discounts above the review threshold',
  cash_payment_above_threshold: 'Cash payments above the review threshold',
}
/** The server's rule text, transcribed so it can be translated; the server's
 *  own sentence is shown for any rule this list does not know. */
const RULE_TEXT: Record<FraudCheckId, string> = {
  duplicate_payment_reference: 'Two or more payments carry the same reference (compared ignoring case and surrounding spaces).',
  payments_exceed_invoice: 'The payments recorded against an invoice add up to more than its total.',
  payment_on_cancelled_invoice: 'A cancelled invoice has payments recorded against it.',
  discount_above_threshold: 'An invoice (other than a cancelled one) carries a discount above the configured share of its subtotal.',
  cash_payment_above_threshold: 'A single cash payment is above the configured amount.',
}
const NOT_CHECKABLE_REASON: Record<string, string> = {
  refund_above_invoice: 'No refund is recorded anywhere in this system — a payment is always positive — so there is nothing to compare.',
  void_after_close: 'An invoice records when it was issued but not when it was cancelled, so a cancellation after the period closed cannot be told apart.',
}
const NOT_CHECKABLE_TITLE: Record<string, string> = {
  refund_above_invoice: 'Refunds above the invoice',
  void_after_close: 'Cancellations after the period closed',
}
const SETTING: Partial<Record<FraudCheckId, { key: string; label: string; min: number; max: number }>> = {
  discount_above_threshold: { key: 'fraud.discountReviewBps', label: 'Review threshold (basis points of subtotal)', min: 1, max: 10000 },
  cash_payment_above_threshold: { key: 'fraud.cashPaymentReviewHalalas', label: 'Review threshold (halalas)', min: 1, max: 1_000_000_000 },
}

function FlagLine({ flag }: { flag: FraudCheck['flags'][number] }) {
  const parts: string[] = []
  for (const [key, value] of Object.entries(flag)) {
    if (value === null || value === undefined || key === 'paymentId') continue
    if (typeof value === 'number' && /Halalas$/.test(key)) parts.push(formatHalalas(value))
    else if (Array.isArray(value)) parts.push(value.join(', '))
    else parts.push(String(value))
  }
  return (
    <li className="flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-body" dir="auto">
      {parts.map((p, i) => (
        <span key={i} className={i === 0 ? 'font-mono font-semibold' : ''}>{p}</span>
      ))}
    </li>
  )
}

export function MLFraudDetection() {
  const { t } = usePreferences()
  const { can } = useSession()
  const review = useFraudReview()
  const mayConfigure = can('aiadmin', 'e')

  if (!aiPlatform) {
    return (
      <AiPage icon="ShieldAlert" title="ML Fraud Detection" subtitle={t('Rule-based review of recorded transactions — not machine learning')}>
        <NoApiNote endpoint="ai/fraud/review" />
      </AiPage>
    )
  }

  const data = review.data
  const stats: Stat[] | null = data
    ? [
        { label: 'Rules', value: data.checks.length, caption: 'Rule-based, not ML', highlight: true },
        { label: 'Running', value: data.checks.filter((c) => c.configured).length, caption: 'Configured and checked', tone: 'info' },
        { label: 'Flagged', value: data.checks.reduce((n, c) => n + c.flags.length, 0), caption: 'Records to review', tone: 'warning' },
        { label: 'Not Checkable', value: data.notCheckable.length, caption: 'Nothing recorded to check', tone: 'info' },
      ]
    : null

  return (
    <AiPage icon="ShieldAlert" title="ML Fraud Detection" subtitle={t('Rule-based review of recorded transactions — not machine learning')}>
      <div role="note" className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="ListChecks" size={16} />
        </span>
        <div>
          <p className="font-semibold text-heading">{t('Rule-based, not machine learning')}</p>
          <p className="mt-0.5 text-muted">
            {t('No model has been trained on this workshop’s data, so no fraud score is shown. Each check below is a written rule over recorded invoices and payments; the rule is shown with what it flags.')}
          </p>
        </div>
      </div>

      {review.isLoading ? (
        <Card className="p-4"><Loading /></Card>
      ) : review.isError ? (
        <Card className="p-4"><ErrorState description={review.error?.message} onRetry={() => void review.refetch()} /></Card>
      ) : data ? (
        <>
          {stats ? <StatRow stats={stats} /> : null}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {data.checks.map((check) => {
              const setting = SETTING[check.id]
              return (
                <Card key={check.id} className="flex flex-col gap-3 p-4" data-testid={`fraud-check-${check.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-heading">{t(CHECK_TITLE[check.id])}</h2>
                    {!check.configured ? (
                      <Pill tone="neutral">{t('Not running')}</Pill>
                    ) : check.flags.length > 0 ? (
                      <Pill tone="orange">{`${check.flags.length} ${t('flagged')}`}</Pill>
                    ) : (
                      <Pill tone="blue">{t('Nothing flagged')}</Pill>
                    )}
                  </div>
                  <p className="text-[12.5px] text-muted">
                    <span className="font-semibold text-body">{t('Rule:')}</span> {RULE_TEXT[check.id] ? t(RULE_TEXT[check.id]) : check.rule}
                  </p>
                  {!check.configured && check.decision ? (
                    <DecisionNote decision={check.decision}>
                      {t('This check needs the organization’s own threshold and does not run until it is set.')}
                    </DecisionNote>
                  ) : null}
                  {check.configured && check.thresholdBps != null ? (
                    <p className="text-[12.5px] text-muted">{`${t('Threshold:')} ${(check.thresholdBps / 100).toFixed(2)}%`}</p>
                  ) : null}
                  {check.configured && check.thresholdHalalas != null ? (
                    <p className="text-[12.5px] text-muted">{`${t('Threshold:')} ${formatHalalas(check.thresholdHalalas)}`}</p>
                  ) : null}
                  {setting && mayConfigure ? (
                    <NumberSettingForm
                      settingKey={setting.key}
                      label={setting.label}
                      current={check.thresholdBps ?? check.thresholdHalalas ?? null}
                      min={setting.min}
                      max={setting.max}
                      refresh={[['ai', 'fraud-review']]}
                    />
                  ) : null}
                  {check.configured ? (
                    check.flags.length === 0 ? (
                      <EmptyState icon="ShieldCheck" title={t('Nothing flagged')} description={t('No recorded transaction matches this rule.')} />
                    ) : (
                      <ul className="flex flex-col gap-1.5">
                        {check.flags.map((flag, i) => (
                          <FlagLine key={i} flag={flag} />
                        ))}
                      </ul>
                    )
                  ) : null}
                </Card>
              )
            })}
          </div>
          <Card className="flex flex-col gap-2 p-4">
            <h2 className="text-[15px] font-semibold text-heading">{t('What cannot be checked')}</h2>
            <ul className="flex flex-col gap-1.5">
              {data.notCheckable.map((n) => (
                <li key={n.id} className="text-[13px]">
                  <span className="font-semibold text-heading">{t(NOT_CHECKABLE_TITLE[n.id] ?? n.id)}</span>
                  <span className="text-muted"> — {NOT_CHECKABLE_REASON[n.id] ? t(NOT_CHECKABLE_REASON[n.id]!) : n.reason}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
    </AiPage>
  )
}
