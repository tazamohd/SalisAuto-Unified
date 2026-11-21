// Design: project/partner-portals/PartnerJoin.Web.dc.html
import { useState } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { StatusChip } from '@/components/ui/StatusChip'
import { SuccessState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { OnboardingCard, ChecklistRow, FieldBlock, StepMeter } from './parts'
import { fill, usePartnerOnboardingText, PARTNER_KINDS, PORTAL_HOME, type PartnerKind } from './text-onboarding'

/** Four-step partner registration: kind, establishment data (with the
 *  commercial-registration fetch), documents, received confirmation. The send
 *  CTA stays disabled until every document is up, exactly as the board gates
 *  it. Client-side step state only — SALIS review happens after submission. */
export function PartnerJoin() {
  const { t } = usePreferences()
  const { kindTitle, kindBlurb, extraFields, documents } = usePartnerOnboardingText()
  const toast = useToast()

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [kind, setKind] = useState<PartnerKind>('insurer')
  const [fetched, setFetched] = useState(false)
  const [uploaded, setUploaded] = useState<ReadonlySet<number>>(new Set())

  const docs = documents(kind)
  const allUp = docs.every((_, index) => uploaded.has(index))
  const stepLabel = fill(t('Step {current} of {total}'), { current: Math.min(step, 3), total: 3 })

  function pickKind(next: PartnerKind) {
    setKind(next)
    /* A different kind asks for different documents, so what was uploaded for
     * the old kind no longer counts. */
    setUploaded(new Set())
  }

  function markUploaded(index: number) {
    setUploaded((previous) => new Set(previous).add(index))
  }

  function fetchRegistration() {
    setFetched(true)
    toast.show({ title: t('Establishment details fetched from the commercial registration') })
  }

  return (
    <OnboardingCard wide>
      {step <= 3 ? <StepMeter label={stepLabel} step={step === 4 ? 3 : step} /> : null}

      {step === 1 ? (
        <div className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-[22px] font-bold leading-8 text-heading">
            {t('Register your establishment on SALIS')}
          </h1>
          <span className="text-sm text-muted">{t('One account works with every workshop on the platform')}</span>
          <div role="radiogroup" aria-label={t('Establishment kind')} className="flex flex-col gap-2">
            {PARTNER_KINDS.map((item) => {
              const selected = item === kind
              return (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => pickKind(item)}
                  className={cn(
                    'flex min-h-13 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-start font-ui',
                    selected
                      ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink'
                      : 'border border-border bg-card text-body',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-5 w-5 flex-shrink-0 rounded-full',
                      selected ? 'border-[6px] border-salis-blue bg-card' : 'border-2 border-border-strong',
                    )}
                  />
                  <span className="flex flex-col items-start gap-0.5">
                    <span className="text-[15px] font-semibold">{kindTitle(item)}</span>
                    <span className="text-xs text-muted">{kindBlurb(item)}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <Button type="button" size="lg" className="w-full" onClick={() => setStep(2)}>
            {t('Next')}
          </Button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-[22px] font-bold leading-8 text-heading">{t('Establishment details')}</h1>
          <span className="flex items-end gap-2">
            <span className="flex-1">
              <FieldBlock id="join-cr" label={t('Commercial registration')}>
                <Input id="join-cr" size="lg" inputMode="numeric" defaultValue="1010445566" dir="ltr" />
              </FieldBlock>
            </span>
            {!fetched ? (
              <Button type="button" variant="secondary" size="lg" onClick={fetchRegistration}>
                {t('Fetch details')}
              </Button>
            ) : null}
          </span>
          {fetched ? (
            <span className="rounded-lg bg-blue-tint px-3.5 py-2.5 text-[13px] text-blue-ink">
              <span aria-hidden="true">✓ </span>
              {t('Name, address and VAT number from the Ministry of Commerce and ZATCA')}
            </span>
          ) : null}
          {extraFields(kind).map((field) => (
            <FieldBlock key={field.id} id={field.id} label={field.label}>
              <Input id={field.id} size="lg" defaultValue={field.value} dir={field.code ? 'ltr' : undefined} />
            </FieldBlock>
          ))}
          <FieldBlock id="join-mobile" label={t('Primary user · mobile')}>
            <Input id="join-mobile" size="lg" type="tel" inputMode="numeric" defaultValue="0551 220 778" dir="ltr" />
          </FieldBlock>
          <span className="flex gap-2">
            <Button type="button" variant="secondary" size="lg" onClick={() => setStep(1)}>
              {t('Back')}
            </Button>
            <Button type="button" size="lg" className="flex-1" onClick={() => setStep(3)}>
              {t('Next · documents')}
            </Button>
          </span>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-[22px] font-bold leading-8 text-heading">{t('Documents')}</h1>
          <span className="flex flex-col">
            {docs.map((doc, index) => {
              const isUp = uploaded.has(index)
              return (
                <span key={doc} className="flex min-h-14 items-center gap-2.5 border-t border-border">
                  <span className="flex flex-1 items-center gap-2">
                    <span className="text-sm font-semibold text-heading">{doc}</span>
                    <StatusChip tone={isUp ? 'progress' : 'attention'}>{isUp ? t('Attached') : t('Required')}</StatusChip>
                  </span>
                  {!isUp ? (
                    <Button
                      type="button"
                      size="sm"
                      className="h-10 bg-salis-blue text-white"
                      aria-label={fill(t('Upload {doc}'), { doc })}
                      onClick={() => markUploaded(index)}
                    >
                      {t('Upload')}
                    </Button>
                  ) : null}
                </span>
              )
            })}
          </span>
          <span className="text-xs text-muted">
            {t('We read each document automatically and match it to the registration · you send the request after everything is uploaded')}
          </span>
          <span className="flex gap-2">
            <Button type="button" variant="secondary" size="lg" onClick={() => setStep(2)}>
              {t('Back')}
            </Button>
            <Button type="button" size="lg" className="flex-1" disabled={!allUp} onClick={() => setStep(4)}>
              {t('Send for review')}
            </Button>
          </span>
        </div>
      ) : null}

      {step === 4 ? (
        <SuccessState className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display text-[22px] font-bold leading-8 text-heading">{t('We received your request')}</h1>
          <span className="text-sm leading-7 text-body">
            {t(
              'The SALIS team reviews the documents within 4 working hours and the decision reaches you on WhatsApp and email. After activation you invite your team and link the workshops you work with, or accept workshop invitations.',
            )}
          </span>
          <span className="flex flex-col">
            <ChecklistRow done>{t('Establishment registration')}</ChecklistRow>
            <ChecklistRow>{t('SALIS review')}</ChecklistRow>
            <ChecklistRow>{t('Invite your team')}</ChecklistRow>
            <ChecklistRow>{t('Link workshops')}</ChecklistRow>
          </span>
          <Link
            to={PORTAL_HOME[kind]}
            className="inline-flex h-13 items-center justify-center rounded-md bg-salis-orange px-6 text-[15px] font-semibold text-on-orange no-underline hover:brightness-[.96] hover:no-underline"
          >
            {t('Preview the portal')}
          </Link>
        </SuccessState>
      ) : null}
    </OnboardingCard>
  )
}
