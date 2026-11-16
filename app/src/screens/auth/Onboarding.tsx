// Design: project/workshop-flow/WorkshopSetup.dc.html
// Design: project/workshop-flow/WorkshopSetup.Mobile.dc.html
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/shell/AuthCard'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { BrandLogo } from '@/components/shell/BrandLogo'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The steps of workshop setup, Arabic first with the English under it
 *  (`WorkshopSetup.dc.html`). The English is the dictionary key.
 *
 *  The board draws four: business details, branch and bays, team, ready. The
 *  team step is omitted — it sends a WhatsApp invite per member, and no
 *  endpoint creates a member before the workshop itself exists. The board's
 *  working days and hours sit on the branch step, as they do here. */
const STEPS = [
  { key: 'workshop', en: 'Business details', ar: 'بيانات النشاط' },
  { key: 'branch', en: 'Branch and bays', ar: 'الفرع والمنصات' },
  { key: 'review', en: 'Ready', ar: 'جاهز' },
] as const

const CITIES = ['Riyadh', 'Jeddah', 'Dammam', 'Makkah'] as const
const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const
const DAY_EN: Record<(typeof DAYS)[number], string> = {
  Sat: 'Saturday', Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday',
}
const DAY_AR: Record<(typeof DAYS)[number], string> = {
  Sat: 'السبت', Sun: 'الأحد', Mon: 'الاثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس', Fri: 'الجمعة',
}
const MAX_BAYS = 20

/** Format checks the board states under each field. They test shape only —
 *  whether a registration exists is the registry's answer, and nothing here
 *  asks it (G-05: the Ministry check has no adapter). */
const crError = (v: string) => (v !== '' && !/^\d{10}$/.test(v) ? 'The commercial registration is 10 digits.' : null)
const vatError = (v: string) =>
  v !== '' && !/^3\d{13}3$/.test(v) ? 'The VAT number is 15 digits, starting and ending with 3.' : null

/** Why «Continue» is unavailable on a step, in the board's words; null when
 *  the step may be left. */
function blockedReason(
  step: number,
  form: { name: string; commercialRegistration: string; vatNumber: string },
  openDays: number,
): string | null {
  if (step === 0) {
    if (form.name.trim().length < 2) return 'Enter the trade name'
    if (crError(form.commercialRegistration) || !form.commercialRegistration) return 'Complete the CR number'
    if (vatError(form.vatNumber) || !form.vatNumber) return 'Complete the VAT number'
  }
  if (step === 1 && openDays === 0) return 'Pick at least one working day'
  return null
}

/** The board's vertical step list; a step is reachable once reached. */
function SetupNav({ step, onGo }: { step: number; onGo: (index: number) => void }) {
  const { t } = usePreferences()
  return (
    <nav aria-label={t('Workshop setup steps')} className="flex flex-col gap-1">
      {STEPS.map((item, index) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'future'
        return (
          <button
            key={item.key}
            type="button"
            aria-current={state === 'current' ? 'step' : undefined}
            disabled={state === 'future'}
            onClick={() => onGo(index)}
            className={cn(
              'flex min-h-[56px] items-center gap-3 rounded-lg border px-3 py-2 text-start',
              state === 'current' ? 'border-border bg-card text-heading' : 'border-transparent bg-transparent',
              state === 'future' ? 'cursor-default text-muted' : 'cursor-pointer',
            )}
          >
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-sm font-semibold',
                state === 'done' && 'bg-salis-blue text-white',
                state === 'current' && 'bg-salis-orange text-on-orange',
                state === 'future' && 'bg-chip text-muted',
              )}
            >
              {state === 'done' ? <Icon name="Check" size={16} strokeWidth={3} aria-hidden /> : index + 1}
            </span>
            <Bilingual en={item.en} ar={item.ar} size="sm" />
          </button>
        )
      })}
    </nav>
  )
}

/** First-run workshop setup (`/onboarding`).
 *
 *  This deployment has no endpoint that creates an organization, a branch or
 *  a profile from this wizard, so nothing entered here is stored — the review
 *  step says so rather than ending in «your workspace is ready». The board's
 *  «Saved automatically» and «Save & exit» are omitted for the same reason.
 *  The fields are controlled so Back never loses what was typed. The CR and
 *  VAT numbers are checked for shape only; the CR is never verified against
 *  the commercial registry (G-05). VAT is 15% for every Saudi workshop and is
 *  stated, not asked.
 *
 *  Loading and empty states do not apply (no data is read); the error state is
 *  the inline field message and the reason «Continue» is unavailable. */
export function Onboarding() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({
    name: '',
    nameEn: '',
    commercialRegistration: '',
    vatNumber: '',
    branchName: '',
    city: 'Riyadh',
    bays: 4,
    days: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'] as string[],
    opens: '08:00',
    closes: '18:00',
    logoName: '',
  })
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }))
  const dayLabel = (d: (typeof DAYS)[number]) => (rtl ? DAY_AR[d] : DAY_EN[d])
  const toggleDay = (d: string) =>
    set('days', form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d])

  const last = step === STEPS.length - 1
  const current = STEPS[step] as (typeof STEPS)[number]
  const why = blockedReason(step, form, form.days.length)
  const next = () => {
    if (why) return
    if (last) navigate('/dashboard', { replace: true })
    else setStep((s) => s + 1)
  }
  const primary = (
    <Button variant="primary" size={isMobile ? 'lg' : 'md'} className={isMobile ? 'flex-1' : undefined} onClick={next} disabled={why !== null}>
      {t(last ? 'Get Started' : 'Continue')}
    </Button>
  )
  const whyLine = why ? (
    <span role="status" className="text-xs text-muted">
      {t(why)}
    </span>
  ) : null

  const crMsg = crError(form.commercialRegistration)
  const vatMsg = vatError(form.vatNumber)

  const body = (
    <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-6 desktop:p-8">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted">
          {t('Step')} <span dir="ltr">{step + 1}</span> {t('of')} <span dir="ltr">{STEPS.length}</span>
        </span>
        <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]">
          <Bilingual as="span" inline en={current.en} ar={current.ar} />
        </h1>
      </div>

      {current.key === 'workshop' ? (
        <div className="flex flex-col gap-4">
          <Field label={`${t('Trade name')} — ${t('Arabic')}`} htmlFor="ob-name">
            <Input id="ob-name" dir="rtl" value={form.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field label={`${t('Trade name')} — ${t('English')}`} htmlFor="ob-name-en">
            <Input id="ob-name-en" dir="ltr" value={form.nameEn} onChange={(e) => set('nameEn', e.target.value)} />
          </Field>
          <Field label={t('Commercial Registration')} htmlFor="ob-cr" hint={t('10 digits')}>
            <Input
              id="ob-cr"
              dir="ltr"
              inputMode="numeric"
              invalid={Boolean(crMsg)}
              value={form.commercialRegistration}
              onChange={(e) => set('commercialRegistration', e.target.value.replace(/\D/g, ''))}
            />
            {crMsg ? (
              <p role="alert" className="m-0 text-xs text-orange-ink">
                {t(crMsg)}
              </p>
            ) : null}
            <p className="m-0 text-xs text-muted">{t('The number is checked for its shape only, not against the commercial registry.')}</p>
          </Field>
          <Field label={t('VAT Number')} htmlFor="ob-vat" hint={t('VAT is charged at 15% on every invoice.')}>
            <Input
              id="ob-vat"
              dir="ltr"
              inputMode="numeric"
              invalid={Boolean(vatMsg)}
              value={form.vatNumber}
              onChange={(e) => set('vatNumber', e.target.value.replace(/\D/g, ''))}
            />
            {vatMsg ? (
              <p role="alert" className="m-0 text-xs text-orange-ink">
                {t(vatMsg)}
              </p>
            ) : null}
          </Field>
          <Field label={t('City')} htmlFor="ob-city">
            <select
              id="ob-city"
              value={form.city}
              onChange={(e) => set('city', e.target.value)}
              className="h-11 rounded border border-border bg-inset px-3 text-sm text-heading"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('Workshop logo')} htmlFor="ob-logo" hint={t('PNG or SVG. It appears on quotes and invoices.')}>
            <Input id="ob-logo" type="file" accept="image/png,image/svg+xml" onChange={(e) => set('logoName', e.target.files?.[0]?.name ?? '')} />
          </Field>
        </div>
      ) : null}

      {current.key === 'branch' ? (
        <div className="flex flex-col gap-5">
          <Field label={t('Branch Name')} htmlFor="ob-branch">
            <Input id="ob-branch" value={form.branchName} onChange={(e) => set('branchName', e.target.value)} />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-heading">{t('Service Bays')}</span>
            <span className="text-xs text-muted">{t('How many cars can be worked on at once.')}</span>
            <span className="flex items-center gap-3">
              <Button variant="secondary" aria-label={t('Fewer')} disabled={form.bays <= 1} onClick={() => set('bays', form.bays - 1)}>
                <Icon name="Minus" size={16} />
              </Button>
              <span dir="ltr" aria-live="polite" className="min-w-[40px] text-center font-mono text-xl font-semibold text-heading">
                {form.bays}
              </span>
              <Button variant="secondary" aria-label={t('More')} disabled={form.bays >= MAX_BAYS} onClick={() => set('bays', form.bays + 1)}>
                <Icon name="Plus" size={16} />
              </Button>
            </span>
          </div>
          <div role="group" aria-label={t('Working days')} className="flex flex-wrap gap-2">
            {DAYS.map((d) => {
              const on = form.days.includes(d)
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleDay(d)}
                  className={cn(
                    'h-11 min-w-[72px] cursor-pointer rounded-full border px-3 text-sm font-semibold',
                    on ? 'border-salis-blue bg-salis-blue text-white' : 'border-dashed border-border bg-card text-muted',
                  )}
                >
                  {dayLabel(d)}
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('Opens')} htmlFor="ob-opens">
              <Input id="ob-opens" type="time" dir="ltr" value={form.opens} onChange={(e) => set('opens', e.target.value)} />
            </Field>
            <Field label={t('Closes')} htmlFor="ob-closes">
              <Input id="ob-closes" type="time" dir="ltr" value={form.closes} onChange={(e) => set('closes', e.target.value)} />
            </Field>
          </div>
        </div>
      ) : null}

      {current.key === 'review' ? (
        <div className="flex flex-col gap-4">
          <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            {(
              [
                ['Trade name', `${form.name} ${form.nameEn}`.trim()],
                ['Commercial Registration', form.commercialRegistration],
                ['VAT Number', form.vatNumber],
                ['Branch Name', form.branchName],
                ['City', t(form.city)],
                ['Service Bays', String(form.bays)],
                ['Working days', form.days.map((d) => dayLabel(d as (typeof DAYS)[number])).join(rtl ? '، ' : ', ')],
                ['Opens', form.opens],
                ['Closes', form.closes],
                ['Workshop logo', form.logoName],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted">{t(label)}</dt>
                <dd className="m-0 font-semibold text-heading" dir="auto">
                  {value || '—'}
                </dd>
              </div>
            ))}
          </dl>
          <p className="m-0 flex gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink">
            <Icon name="Info" size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {t(
                'This deployment does not save organization, branch or profile setup yet — nothing you entered was stored. You can configure your workshop from the Settings page once it is available.',
              )}
            </span>
          </p>
        </div>
      ) : null}
    </section>
  )

  return (
    <div className="flex min-h-viewport flex-col bg-page">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 desktop:px-10">
        <BrandLogo className="h-auto w-[96px]" />
      </header>
      <main id="main-content" className="mx-auto flex w-full max-w-[1040px] flex-col gap-6 px-4 py-6 desktop:flex-row desktop:items-start desktop:px-10 desktop:py-10">
        {isMobile ? (
          <div className="flex flex-col gap-1">
            <h2 className="m-0 font-display text-lg font-bold text-heading">{t('Welcome to SALIS AUTO')}</h2>
            <p className="m-0 text-sm text-muted">{t("Let's get your workspace set up")}</p>
          </div>
        ) : (
          <div className="flex w-[240px] shrink-0 flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="m-0 font-display text-lg font-bold text-heading">{t('Welcome to SALIS AUTO')}</h2>
              <p className="m-0 text-sm text-muted">{t("Let's get your workspace set up")}</p>
            </div>
            <SetupNav step={step} onGo={setStep} />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {body}
          {isMobile ? (
            <BottomActionBar
              secondary={
                step > 0
                  ? { label: t('Back'), icon: rtl ? 'ArrowRight' : 'ArrowLeft', onClick: () => setStep((s) => s - 1) }
                  : undefined
              }
            >
              {primary}
            </BottomActionBar>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                {t('Back')}
              </Button>
              {whyLine}
              {primary}
            </div>
          )}
          {isMobile ? whyLine : null}
        </div>
      </main>
    </div>
  )
}
