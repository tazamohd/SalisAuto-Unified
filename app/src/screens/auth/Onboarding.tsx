import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Field } from '@/components/shell/AuthCard'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

/** The five steps of workshop setup, Arabic first with the English under it
 *  (`WorkshopSetup.dc.html`). The English is the dictionary key. */
const STEPS = [
  { key: 'workshop', en: 'Workshop', ar: 'الورشة', icon: 'Building2' },
  { key: 'branch', en: 'Branch and bays', ar: 'الفرع والمنصات', icon: 'MapPin' },
  { key: 'hours', en: 'Working days and hours', ar: 'أيام وساعات العمل', icon: 'Clock' },
  { key: 'review', en: 'Review', ar: 'المراجعة', icon: 'CheckCircle' },
] as const

const CITIES = ['Riyadh', 'Jeddah', 'Dammam', 'Makkah'] as const
const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const
const DAY_EN: Record<(typeof DAYS)[number], string> = {
  Sat: 'Saturday', Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday',
}
const DAY_AR: Record<(typeof DAYS)[number], string> = {
  Sat: 'السبت', Sun: 'الأحد', Mon: 'الاثنين', Tue: 'الثلاثاء', Wed: 'الأربعاء', Thu: 'الخميس', Fri: 'الجمعة',
}

/** Format checks the design states under each field. They test shape only —
 *  whether a registration exists is the registry's answer, not this screen's. */
const crError = (v: string) => (v !== '' && !/^\d{10}$/.test(v) ? 'The commercial registration is 10 digits.' : null)
const vatError = (v: string) =>
  v !== '' && !/^3\d{13}3$/.test(v) ? 'The VAT number is 15 digits, starting and ending with 3.' : null

/** The stepper from the design: done = blue circle with a check, current =
 *  orange circle with `aria-current="step"`, future = chip circle with its
 *  number. Each step announces "Step n of 5" and is never told by colour
 *  alone — the check, the number and the label carry it too. */
function SetupStepper({ step, compact }: { step: number; compact: boolean }) {
  const { t } = usePreferences()
  return (
    <ol className="m-0 flex list-none items-start justify-between gap-2 p-0" aria-label={t('Workshop setup steps')}>
      {STEPS.map((item, index) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'future'
        return (
          <li
            key={item.key}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center"
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full font-mono text-sm font-semibold',
                state === 'done' && 'bg-salis-blue text-white',
                state === 'current' && 'bg-salis-orange text-on-orange',
                state === 'future' && 'bg-chip text-body'
              )}
            >
              {state === 'done' ? <Icon name="Check" size={16} strokeWidth={3} aria-hidden /> : index + 1}
            </span>
            <span className="sr-only">{`${t('Step')} ${index + 1} ${t('of')} ${STEPS.length}`}</span>
            {compact ? null : (
              <Bilingual
                en={item.en}
                ar={item.ar}
                size="sm"
                className={cn('items-center', state === 'current' && 'text-orange-ink')}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** First-run workshop setup (`/onboarding`).
 *
 *  This deployment has no endpoint that creates an organization, a branch or
 *  a profile, so nothing entered here is stored — the review step says so
 *  rather than ending in "your workspace is ready". The fields are controlled
 *  so Back never loses what was typed, and the review shows exactly what was
 *  entered, so the person can carry it to Settings. VAT is 15% for every
 *  Saudi workshop and is stated, not asked. */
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
    bays: '4',
    days: 'Sat,Sun,Mon,Tue,Wed,Thu' as string,
    opens: '08:00',
    closes: '18:00',
    logoName: '',
  })
  const dayLabel = (d: (typeof DAYS)[number]) => (rtl ? DAY_AR[d] : DAY_EN[d])
  const days = form.days.split(',').filter(Boolean)
  const toggleDay = (d: string) =>
    set('days')((days.includes(d) ? days.filter((x) => x !== d) : [...days, d]).join(','))
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }))

  const last = step === STEPS.length - 1
  const current = STEPS[step] as (typeof STEPS)[number]
  const next = () => (last ? navigate('/dashboard', { replace: true }) : setStep((s) => s + 1))
  const primary = (
    <Button variant="primary" size={isMobile ? 'lg' : 'md'} className={isMobile ? 'flex-1' : undefined} onClick={next}>
      {t(last ? 'Get Started' : 'Continue')}
    </Button>
  )

  return (
    <main id="main-content" className="flex min-h-viewport justify-center bg-page px-4 py-8 desktop:px-10 desktop:py-12">
      <div className="flex w-full max-w-[720px] flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading desktop:text-[34px] desktop:leading-[40px]">
            {t('Welcome to SALIS AUTO')}
          </h1>
          <p className="m-0 text-[15px] leading-6 text-muted">{t("Let's get your workspace set up")}</p>
        </div>

        <SetupStepper step={step} compact={isMobile} />

        <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-6 desktop:p-8">
          <Bilingual as="h2" inline en={current.en} ar={current.ar} className="m-0 text-[20px] font-bold leading-7 text-heading" />

          {current.key === 'workshop' ? (
            <div className="flex flex-col gap-4">
              <Field label={`${t('Trade name')} — ${t('Arabic')}`} htmlFor="ob-name">
                <Input id="ob-name" dir="rtl" value={form.name} onChange={(e) => set('name')(e.target.value)} />
              </Field>
              <Field label={`${t('Trade name')} — ${t('English')}`} htmlFor="ob-name-en">
                <Input id="ob-name-en" dir="ltr" value={form.nameEn} onChange={(e) => set('nameEn')(e.target.value)} />
              </Field>
              <Field label={t('Commercial Registration')} htmlFor="ob-cr" hint={t('10 digits')}>
                <Input id="ob-cr" dir="ltr" inputMode="numeric" invalid={Boolean(crError(form.commercialRegistration))} value={form.commercialRegistration} onChange={(e) => set('commercialRegistration')(e.target.value)} />
                {crError(form.commercialRegistration) ? <p role="alert" className="m-0 text-xs text-orange-ink">{t(crError(form.commercialRegistration) as string)}</p> : null}
              </Field>
              <Field label={t('VAT Number')} htmlFor="ob-vat" hint={t('VAT is charged at 15% on every invoice.')}>
                <Input id="ob-vat" dir="ltr" inputMode="numeric" invalid={Boolean(vatError(form.vatNumber))} value={form.vatNumber} onChange={(e) => set('vatNumber')(e.target.value)} />
                {vatError(form.vatNumber) ? <p role="alert" className="m-0 text-xs text-orange-ink">{t(vatError(form.vatNumber) as string)}</p> : null}
              </Field>
              <Field label={t('City')} htmlFor="ob-city">
                <select id="ob-city" value={form.city} onChange={(e) => set('city')(e.target.value)} className="h-11 rounded border border-border bg-inset px-3 text-sm text-heading">
                  {CITIES.map((c) => <option key={c} value={c}>{t(c)}</option>)}
                </select>
              </Field>
              <Field label={t('Workshop logo')} htmlFor="ob-logo" hint={t('PNG or SVG. It appears on quotes and invoices.')}>
                <Input id="ob-logo" type="file" accept="image/png,image/svg+xml" onChange={(e) => set('logoName')(e.target.files?.[0]?.name ?? '')} />
              </Field>
            </div>
          ) : null}

          {current.key === 'branch' ? (
            <div className="flex flex-col gap-4">
              <Field label={t('Branch Name')} htmlFor="ob-branch">
                <Input id="ob-branch" value={form.branchName} onChange={(e) => set('branchName')(e.target.value)} />
              </Field>
              <Field label={t('Service Bays')} htmlFor="ob-bays" hint={t('How many cars can be worked on at once.')}>
                <Input id="ob-bays" type="number" min={1} dir="ltr" value={form.bays} onChange={(e) => set('bays')(e.target.value)} />
              </Field>
            </div>
          ) : null}

          {current.key === 'hours' ? (
            <div className="flex flex-col gap-4">
              <div role="group" aria-label={t('Working days')} className="flex flex-wrap gap-2">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={days.includes(d)}
                    onClick={() => toggleDay(d)}
                    className={cn(
                      'h-11 min-w-[72px] rounded-lg border px-3 text-sm font-semibold',
                      days.includes(d) ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-body'
                    )}
                  >
                    {dayLabel(d)}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t('Opens')} htmlFor="ob-opens">
                <Input id="ob-opens" type="time" dir="ltr" value={form.opens} onChange={(e) => set('opens')(e.target.value)} />
              </Field>
              <Field label={t('Closes')} htmlFor="ob-closes">
                <Input id="ob-closes" type="time" dir="ltr" value={form.closes} onChange={(e) => set('closes')(e.target.value)} />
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
                    ['Service Bays', form.bays],
                    ['Working days', days.map((d) => dayLabel(d as (typeof DAYS)[number])).join(rtl ? '، ' : ', ')],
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
                    'This deployment does not save organization, branch or profile setup yet — nothing you entered was stored. You can configure your workshop from the Settings page once it is available.'
                  )}
                </span>
              </p>
            </div>
          ) : null}
        </section>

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
          <div className="flex items-center justify-between">
            <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
              {t('Back')}
            </Button>
            {primary}
          </div>
        )}

        <p className="m-0 text-center text-xs text-muted">
          {t('Step')} {step + 1} {t('of')} {STEPS.length}
        </p>
      </div>
    </main>
  )
}
