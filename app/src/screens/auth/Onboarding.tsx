// Design: project/workshop-flow/WorkshopSetup.dc.html
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isCrNumber, isVatNumber, normalizeCrNumber, normalizeVatNumber } from '@contract/primitives'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Loading, ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { organizationApi, orgSettingsApi, type OrgTaxProfile } from '@/data/repository'
import { registrationApi } from '@/data/repository/apis-registration'
import { Field } from '@/components/shell/AuthCard'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { cn } from '@/lib/cn'
import { STORAGE_KEYS, readSession } from '@/lib/storage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Wordmark } from './AuthBrandPanel'
import { EnglishPair } from './EnglishPair'
import { ensureBays, readBranch, saveBranch, saveWeek, weekFrom } from './onboarding-branch'
import { BayStepper, LogoPicker, saveFailureKey, SetupStepper, STEPS } from './onboarding-parts'
import { blankMember, sendInvites, TeamStep, type TeamMember } from './onboarding-team'

const CITIES = ['Riyadh', 'Jeddah', 'Dammam', 'Makkah'] as const
/** Saturday first, the Saudi working week. `day` is `Date#getDay()` numbering,
 *  the one `businessHours` in the contract uses (0 = Sunday). */
const DAYS = [
  { key: 'Sat', day: 6, en: 'Saturday', ar: 'السبت' },
  { key: 'Sun', day: 0, en: 'Sunday', ar: 'الأحد' },
  { key: 'Mon', day: 1, en: 'Monday', ar: 'الاثنين' },
  { key: 'Tue', day: 2, en: 'Tuesday', ar: 'الثلاثاء' },
  { key: 'Wed', day: 3, en: 'Wednesday', ar: 'الأربعاء' },
  { key: 'Thu', day: 4, en: 'Thursday', ar: 'الخميس' },
  { key: 'Fri', day: 5, en: 'Friday', ar: 'الجمعة' },
] as const

/** The day keys of a stored week, in the order the board shows them. */
const daysOf = (days: readonly number[]): string[] => DAYS.filter((d) => days.includes(d.day)).map((d) => d.key)

/** English lines the board draws beside its Arabic ones; Arabic session only. */
const EN = { setup: 'Workshop setup · about 10 minutes' } as const

/** Format checks the board states under each field. They test shape only —
 *  whether a registration exists is the registry's answer, not this screen's. */
const crError = (v: string) => (v !== '' && !isCrNumber(v) ? 'The commercial registration is 10 digits.' : null)
const vatError = (v: string) =>
  v !== '' && !isVatNumber(v) ? 'The VAT number is 15 digits, starting and ending with 3.' : null

/** First-run workshop setup (`/onboarding`, `WorkshopSetup.dc.html` and its
 *  Dark and Mobile boards): business details, branch and bays, team, ready.
 *
 *  **A partial submission, on purpose (FIX-013).** Every step saves by itself
 *  and no field is required, so a workshop can stop half-way and come back.
 *  The complete submission is a different thing with a different contract: the
 *  legal registration (`registrationSubmit`: legal form, national address,
 *  licences, authorized representative), sent from Settings and decided by a
 *  person. This wizard never sends it; the last step says where it stands.
 *
 *  What is stored, and where — each through a route that already exists:
 *  - business details: `PATCH /organization` (trade name, CR, VAT), read back
 *    first from `GET /organization` to fill what registration recorded; the
 *    city goes to the main branch, `PATCH /branches/:id`;
 *  - the logo: `POST /documents/upload`, then `PUT /brand-profile`
 *    (`LogoPicker`);
 *  - the branch name: `PATCH /branches/:id`; the bays: one
 *    `POST /service-bays` for each that is missing;
 *  - the working week: `PATCH /org-settings/org` (`businessHours`);
 *  - the team: `POST /admin/staff` in invite mode, one call per person.
 *  Every write needs a signed-in session and the live server; without one
 *  nothing is stored and the review says that instead of "your workshop is
 *  ready". A refusal keeps the person on the step and is said in the reading
 *  language, and the step can be sent again. A blank or untouched field never
 *  replaces a stored value that could not be read. Fields are controlled, so Back
 *  never loses what was typed. VAT is 15% for every Saudi workshop and is
 *  stated, not asked. */
export function Onboarding() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const toast = useToast()
  const client = useQueryClient()
  const { status } = useSession()
  const canSave = organizationApi !== null && status === 'authenticated'
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState({ profile: false, city: false, branch: false, bays: false, hours: false })
  const [prefilled, setPrefilled] = useState(false)
  const [placed, setPlaced] = useState(false)
  /** What the person changed here, as opposed to a default nobody chose. */
  const [touched, setTouched] = useState({ city: false, days: false, times: false })
  const [step, setStep] = useState(0)
  const [why, setWhy] = useState<string | null>(null)
  const [team, setTeam] = useState<TeamMember[]>(() => [blankMember()])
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
  })
  const profile = useQuery<OrgTaxProfile>({
    queryKey: ['organization'],
    queryFn: () => organizationApi!.taxProfile(),
    enabled: canSave,
  })
  /* Once, and only into fields still empty: what the person has typed wins
   * over what the registration form recorded. */
  useEffect(() => {
    const data = profile.data
    if (!data || prefilled) return
    setPrefilled(true)
    setForm((f) => ({
      ...f,
      nameEn: f.nameEn || data.name,
      name: f.name || data.nameAr || '',
      /* The number typed on the sign-up form a moment ago is on no record yet. */
      commercialRegistration: f.commercialRegistration || data.crNumber || readSession(STORAGE_KEYS.pendingCrNumber) || '',
      vatNumber: f.vatNumber || data.vatNumber || '',
    }))
  }, [profile.data, prefilled])

  /* The branch, its bays and the working week. A part that cannot be read
   * stays null, and the save reads it again before writing. */
  const stored = useQuery({
    queryKey: ['onboarding', 'stored'],
    queryFn: async () => {
      const [place, settings] = await Promise.all([
        readBranch().catch(() => null),
        orgSettingsApi ? orgSettingsApi.admin().catch(() => null) : null,
      ])
      return { place, hours: settings?.org?.businessHours ?? null }
    },
    enabled: canSave,
    staleTime: 0,
    gcTime: 0,
  })
  useEffect(() => {
    const data = stored.data
    if (!data || placed) return
    setPlaced(true)
    const week = data.hours ? weekFrom(data.hours) : null
    setForm((f) => ({
      ...f,
      branchName: f.branchName || data.place?.branch?.name || '',
      city: touched.city ? f.city : data.place?.branch?.city || f.city,
      bays: data.place?.bays ? Math.max(data.place.bays, 1) : f.bays,
      ...(week ? { days: daysOf(week.days), opens: week.opens, closes: week.closes } : {}),
    }))
  }, [stored.data, placed, touched.city])
  const place = stored.data?.place ?? null
  /* Bays already on record are the least this step can count: it adds bays and
   * never removes one. With several branches it does not count them at all. */
  const [baysOnRecord, setBaysOnRecord] = useState(0)
  const minBays = Math.max(baysOnRecord, place?.bays ?? 0)
  const asksBays = place === null || place.branch === null || place.onlyBranch

  const registration = useQuery({
    queryKey: ['registration'],
    queryFn: () => registrationApi!.read(),
    enabled: canSave && registrationApi !== null && step === STEPS.length - 1,
  })
  const submitted = registration.data ? registration.data.registration !== null : null

  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => {
    setWhy(null)
    setForm((f) => ({ ...f, [key]: value }))
  }
  const change = (part: keyof typeof touched) => setTouched((now) => ({ ...now, [part]: true }))
  const toggleDay = (d: string) => {
    change('days')
    set('days')(form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d])
  }
  const dayLabel = (d: (typeof DAYS)[number]) => (rtl ? d.ar : d.en)

  const current = STEPS[step] as (typeof STEPS)[number]
  const last = step === STEPS.length - 1
  const invitesSent = team.filter((m) => m.status === 'sent').length

  function refused(error: unknown) {
    toast.show({ title: t('Could not save'), description: t(saveFailureKey(error)), error: true })
  }

  /** Step one writes the organization's identity. A bad format or a server
   *  refusal keeps the person here. */
  async function saveProfile(): Promise<boolean> {
    if (crError(form.commercialRegistration) || vatError(form.vatNumber)) {
      toast.show({ title: t('Error'), description: t('Check the highlighted fields.'), error: true })
      return false
    }
    if (!canSave) return true
    const trade = (form.nameEn || form.name).trim()
    /* A blank clears what is stored only when the stored value was shown here
     * and emptied. When it could not be read, a blank means "not known". */
    const cleared = prefilled ? null : undefined
    const patch = Object.fromEntries(
      Object.entries({
        name: trade || undefined,
        nameAr: form.name.trim() || cleared,
        crNumber: normalizeCrNumber(form.commercialRegistration) ?? cleared,
        vatNumber: normalizeVatNumber(form.vatNumber) ?? cleared,
      }).filter(([, value]) => value !== undefined)
    )
    setSaving(true)
    try {
      if (Object.keys(patch).length > 0) {
        await organizationApi!.updateProfile(patch)
        await client.invalidateQueries({ queryKey: ['organization'] })
        setSaved((s) => ({ ...s, profile: true }))
      }
      /* A city nobody picked is sent only to a branch that has none. */
      const before = touched.city ? null : (await readBranch()).branch
      const branch = before?.city ? before : await saveBranch({ city: form.city })
      if (branch) setForm((f) => ({ ...f, city: branch.city || f.city }))
      setSaved((s) => ({ ...s, city: branch !== null }))
      return true
    } catch (error) {
      refused(error)
      return false
    } finally {
      setSaving(false)
    }
  }

  /** Step two writes the branch name, the bays and the working week. Each is
   *  marked as it is stored, so a failure on one does not hide the others. */
  async function saveBranchStep(): Promise<boolean> {
    if (form.days.length === 0) {
      setWhy('Pick at least one working day.')
      return false
    }
    if (form.closes <= form.opens) {
      setWhy('Closing time must be after opening time.')
      return false
    }
    if (!canSave || !orgSettingsApi) return true
    setSaving(true)
    try {
      const branch = await saveBranch({ name: form.branchName.trim() })
      if (branch) setForm((f) => ({ ...f, branchName: branch.name }))
      setSaved((s) => ({ ...s, branch: branch !== null }))
      if (branch && asksBays) {
        const total = await ensureBays(form.bays)
        if (total !== null) {
          setBaysOnRecord(total)
          setForm((f) => ({ ...f, bays: total }))
        }
        setSaved((s) => ({ ...s, bays: total !== null }))
        await client.invalidateQueries({ queryKey: ['serviceBays'] })
      }
      const week = await saveWeek(
        orgSettingsApi,
        { days: DAYS.filter((d) => form.days.includes(d.key)).map((d) => d.day), opens: form.opens, closes: form.closes },
        touched
      )
      setForm((f) => ({ ...f, days: daysOf(week.days), opens: week.opens, closes: week.closes }))
      setSaved((s) => ({ ...s, hours: true }))
      return true
    } catch (error) {
      refused(error)
      return false
    } finally {
      setSaving(false)
    }
  }

  async function saveTeam(): Promise<boolean> {
    if (!canSave) return true
    const filled = team.filter((m) => m.name.trim() || m.email.trim())
    if (filled.length === 0) {
      setWhy('Add at least one member, or skip this step.')
      return false
    }
    setSaving(true)
    try {
      const result = await sendInvites(team)
      setTeam(result.members)
      return result.done
    } finally {
      setSaving(false)
    }
  }

  const saveCurrent = (): Promise<boolean> =>
    current.key === 'business' ? saveProfile() : current.key === 'branch' ? saveBranchStep() : current.key === 'team' ? saveTeam() : Promise.resolve(true)

  const go = (index: number) => {
    setWhy(null)
    setStep(index)
  }
  const next = async () => {
    if (last) {
      navigate('/dashboard', { replace: true })
      return
    }
    if (!(await saveCurrent())) return
    go(step + 1)
  }
  /** Stores what this step can store, then leaves. The team step's invitations
   *  are sent only by its own button, never on the way out. */
  const saveAndExit = async () => {
    if (current.key !== 'team' && !(await saveCurrent())) return
    navigate('/dashboard', { replace: true })
  }

  /* A branch may already be in a city this list does not offer. */
  const cities: readonly string[] = (CITIES as readonly string[]).includes(form.city) ? CITIES : [form.city, ...CITIES]

  const loading = canSave && (profile.isLoading || stored.isLoading)
  const teamEnabled = canSave
  const primaryLabel = last ? 'Open dashboard' : current.key === 'team' && teamEnabled ? 'Send invites' : 'Continue'
  const stepOf = `${t('Step')} ${step + 1} ${t('of')} ${STEPS.length}`

  const storedNote = Object.values(saved).some(Boolean) || invitesSent > 0
    ? 'Everything marked Saved is stored, and you can change it later in Settings. This setup does not submit your business registration.'
    : 'This deployment does not save organization, branch or profile setup yet — nothing you entered was stored. You can configure your workshop from the Settings page once it is available.'

  const summary: { label: string; value: string; stored: boolean }[] = [
    {
      label: 'Business details',
      value: [`${form.name} ${form.nameEn}`.trim(), form.commercialRegistration && `${t('Commercial Registration')} ${form.commercialRegistration}`, form.vatNumber && `${t('VAT Number')} ${form.vatNumber}`].filter(Boolean).join(' · '),
      stored: saved.profile,
    },
    {
      label: 'City',
      value: t(form.city),
      stored: saved.city,
    },
    {
      label: 'Branch and bays',
      value: [form.branchName, asksBays && `${form.bays} ${t('bays')}`].filter(Boolean).join(' · '),
      stored: saved.branch && (saved.bays || !asksBays),
    },
    {
      label: 'Working hours',
      value: `${form.days.length} ${t('working days')} · ${form.opens}–${form.closes}`,
      stored: saved.hours,
    },
    { label: 'Team', value: `${invitesSent} ${t('invitations sent')}`, stored: invitesSent > 0 },
  ]

  const actions = (
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
      <Button variant="secondary" disabled={step === 0 || saving} onClick={() => go(step - 1)}>
        {t('Back')}
      </Button>
      <span role="status" className="min-w-0 flex-1 text-[13px] text-orange-ink">
        {why ? t(why) : null}
      </span>
      {current.key === 'team' && teamEnabled ? (
        <Button variant="ghost" disabled={saving} onClick={() => go(step + 1)}>
          {t('Skip')}
        </Button>
      ) : null}
      <Button variant="primary" size="lg" disabled={saving} onClick={() => void next()} className={cn(isMobile && 'flex-1')}>
        {t(primaryLabel)}
      </Button>
    </div>
  )

  return (
    <div className="flex min-h-viewport flex-col bg-page font-ui text-body">
      <header className="flex items-center justify-between gap-4 bg-sidebar px-4 pb-3 pt-[calc(0.75rem+var(--safe-top))] text-on-navy desktop:px-10">
        <Wordmark onNavy />
        <button
          type="button"
          onClick={() => void saveAndExit()}
          disabled={saving}
          className="inline-flex h-11 items-center rounded-lg border border-navy-line bg-transparent px-3.5 text-[13px] font-semibold text-on-navy hover:bg-navy-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
        >
          {t('Save and exit')}
        </button>
      </header>

      <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-6 px-4 pb-[calc(2rem+var(--safe-bottom))] pt-6 desktop:flex-row desktop:items-start desktop:gap-8 desktop:px-8 desktop:pt-10">
        <nav aria-label={t('Workshop setup')} className="flex flex-col gap-2 desktop:w-[260px] desktop:shrink-0">
          <span className="flex flex-col gap-0.5 desktop:px-3 desktop:pb-3">
            <span className="text-base font-bold text-heading">{t('Workshop setup')}</span>
            <EnglishPair text={EN.setup} />
            <span className="text-[13px] text-muted">
              {t('Welcome to SALIS AUTO')} · {t("Let's get your workspace set up")}
            </span>
          </span>
          <SetupStepper step={step} compact={isMobile} onPick={(index) => index <= step && go(index)} />
        </nav>

        <main id="main-content" className="flex min-w-0 flex-1 flex-col gap-6 rounded-xl border border-border bg-card p-5 desktop:p-8">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-muted">{stepOf}</span>
            <h1 className="m-0 font-display text-2xl font-bold leading-8 text-heading desktop:text-[28px] desktop:leading-9">
              {t(current.heading)}
            </h1>
            <span className="text-[15px] text-muted">{t(current.sub)}</span>
            <EnglishPair text={current.subEn} />
          </div>

          {current.key === 'business' && loading ? <Loading label={t('Loading your workshop details')} /> : null}
          {current.key === 'business' && canSave && profile.isError ? (
            <ErrorState
              title={t("Couldn't load your workshop details")}
              description={t('You can still fill them in and continue.')}
              onRetry={() => void profile.refetch()}
            />
          ) : null}
          {current.key === 'business' && !loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={`${t('Trade name')} — ${t('Arabic')}`} htmlFor="ob-name">
                <Input id="ob-name" dir="rtl" value={form.name} onChange={(e) => set('name')(e.target.value)} />
              </Field>
              <Field label={`${t('Trade name')} — ${t('English')}`} htmlFor="ob-name-en">
                <Input id="ob-name-en" dir="ltr" value={form.nameEn} onChange={(e) => set('nameEn')(e.target.value)} />
              </Field>
              <Field label={t('Commercial Registration')} htmlFor="ob-cr" hint={t('10 digits')}>
                <Input id="ob-cr" dir="ltr" inputMode="numeric" className="font-mono" invalid={Boolean(crError(form.commercialRegistration))} value={form.commercialRegistration} onChange={(e) => set('commercialRegistration')(e.target.value)} />
                {crError(form.commercialRegistration) ? <p role="alert" className="m-0 text-xs text-orange-ink">{t(crError(form.commercialRegistration) as string)}</p> : null}
              </Field>
              <Field label={t('VAT Number')} htmlFor="ob-vat" hint={t('VAT is charged at 15% on every invoice.')}>
                <Input id="ob-vat" dir="ltr" inputMode="numeric" className="font-mono" invalid={Boolean(vatError(form.vatNumber))} value={form.vatNumber} onChange={(e) => set('vatNumber')(e.target.value)} />
                {vatError(form.vatNumber) ? <p role="alert" className="m-0 text-xs text-orange-ink">{t(vatError(form.vatNumber) as string)}</p> : null}
              </Field>
              <Field label={t('City')} htmlFor="ob-city">
                <select id="ob-city" value={form.city} onChange={(e) => { change('city'); set('city')(e.target.value) }} className="h-11 rounded border border-border bg-inset px-3 text-sm text-heading">
                  {cities.map((c) => <option key={c} value={c}>{t(c)}</option>)}
                </select>
              </Field>
              <div className="sm:col-span-2">
                <LogoPicker enabled={canSave} names={{ ar: form.name, en: form.nameEn }} />
              </div>
            </div>
          ) : null}

          {current.key === 'branch' ? (
            <div className="flex flex-col gap-5">
              <Field label={t('Branch Name')} htmlFor="ob-branch">
                <Input id="ob-branch" value={form.branchName} onChange={(e) => set('branchName')(e.target.value)} />
              </Field>
              {asksBays ? (
                <BayStepper value={Math.max(form.bays, minBays)} min={minBays} onChange={set('bays')} />
              ) : (
                <p className="m-0 text-[13px] text-muted">{t('Your workshop has more than one branch. Add bays for each one from Service Bays.')}</p>
              )}
              <div className="flex flex-col gap-2">
                <span id="ob-days-label" className="text-sm font-semibold leading-5 text-heading">{t('Working days')}</span>
                <div role="group" aria-labelledby="ob-days-label" className="flex flex-wrap gap-2">
                  {DAYS.map((d) => {
                    const on = form.days.includes(d.key)
                    return (
                      <button
                        key={d.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleDay(d.key)}
                        className={cn(
                          'h-11 min-w-[72px] rounded-full border px-3.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2',
                          on ? 'border-salis-blue bg-salis-blue text-white' : 'border-dashed border-border bg-card text-muted'
                        )}
                      >
                        {dayLabel(d)}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t('Opens')} htmlFor="ob-opens">
                  <Input id="ob-opens" type="time" dir="ltr" value={form.opens} onChange={(e) => { change('times'); set('opens')(e.target.value) }} />
                </Field>
                <Field label={t('Closes')} htmlFor="ob-closes">
                  <Input id="ob-closes" type="time" dir="ltr" value={form.closes} onChange={(e) => { change('times'); set('closes')(e.target.value) }} />
                </Field>
              </div>
              <p className="m-0 flex gap-2 text-[13px] text-muted">
                <Icon name="Info" size={16} className="mt-0.5 shrink-0" aria-hidden />
                <span>
                  {t(
                    canSave
                      ? 'The branch name, the bays and the working hours are saved when you continue. Bays are added, never removed.'
                      : 'Nothing on this step is stored without a signed-in session on the live server.'
                  )}
                </span>
              </p>
            </div>
          ) : null}

          {current.key === 'team' ? <TeamStep enabled={teamEnabled} members={team} onChange={setTeam} /> : null}

          {current.key === 'ready' ? (
            <div className="flex flex-col gap-4">
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {summary.map((row) => (
                  <li key={row.label} className="flex items-start gap-3 rounded-lg border border-border p-3">
                    <span
                      aria-hidden
                      className={cn(
                        'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                        row.stored ? 'bg-salis-blue text-white' : 'bg-chip text-muted'
                      )}
                    >
                      <Icon name={row.stored ? 'Check' : 'Minus'} size={14} strokeWidth={3} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-semibold text-heading">{t(row.label)}</span>
                      <span className="text-[13px] text-body" dir="auto">{row.value || '—'}</span>
                      <span className="text-xs text-muted">{t(row.stored ? 'Saved' : 'Not stored')}</span>
                    </span>
                  </li>
                ))}
                <li className="flex items-start gap-3 rounded-lg border border-border p-3">
                  <span
                    aria-hidden
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                      submitted ? 'bg-salis-blue text-white' : 'bg-chip text-muted'
                    )}
                  >
                    <Icon name={submitted ? 'Check' : 'Minus'} size={14} strokeWidth={3} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-semibold text-heading">{t('Business registration')}</span>
                    <span className="text-[13px] text-body">
                      {t('The legal form, national address, licences and authorized representative. It is sent for review separately from this setup.')}
                    </span>
                    {submitted !== null ? (
                      <span className="text-xs text-muted">{t(submitted ? 'Submitted for review' : 'Not submitted yet')}</span>
                    ) : null}
                    {canSave ? (
                      <Link to="/settings" className="inline-flex min-h-11 items-center self-start text-[13px] font-semibold text-salis-blue hover:underline">
                        {t(submitted ? 'See the registration in Settings' : 'Complete the registration in Settings')}
                      </Link>
                    ) : null}
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-lg border border-border p-3">
                  <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-chip text-muted">
                    <Icon name="Minus" size={14} strokeWidth={3} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-semibold text-heading">{t('ZATCA e-invoicing')}</span>
                    <span className="text-[13px] text-body">{t('Connect it from the ZATCA settings after setup.')}</span>
                  </span>
                </li>
              </ul>
              <p className="m-0 flex gap-2 rounded-lg border border-orange-tint-border bg-orange-tint p-3 text-sm text-orange-ink">
                <Icon name="Info" size={16} className="mt-0.5 shrink-0" aria-hidden />
                <span>{t(storedNote)}</span>
              </p>
              <NotAvailable
                title="Suggestion only"
                reason="A suggestion to import your customers and vehicles from a spreadsheet would appear here. Suggestions are not generated yet."
              />
            </div>
          ) : null}

          {actions}
        </main>
      </div>
    </div>
  )
}
