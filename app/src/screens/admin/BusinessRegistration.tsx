import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isCrNumber, isVatNumber, normalizeCrNumber, normalizeVatNumber } from '@contract/primitives'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import {
  registrationApi,
  type NationalAddressValue,
  type RegistrationFormResponse,
  type RegistrationSubmitBody,
  type RegistrationValue,
  type VerificationStateValue,
} from '@/data/repository/apis-registration'
import { RepositoryError } from '@/data/repository/types'
import { refusalText } from '@/lib/refusal-text'
import { STORAGE_KEYS, clearSession, readSession } from '@/lib/storage'
import { errorMessage } from './admin-shared'
import {
  AUTHORIZATIONS,
  AddressFields,
  AnswerField,
  ENTITY_TYPES,
  EMPTY_ADDRESS,
  Fact,
  FormSection,
  Hint,
  IDENTITY_TYPES,
  Labelled,
  STANDINGS,
  VERIFICATION_STATE_LABEL,
  VERIFICATION_STATUS_LABEL,
  cleanAddress,
  patchLicence,
  standingLabel,
  type LicenceDraft,
} from './BusinessRegistrationFields'

/** Business registration and its six verification states (V5-01), mounted on
 *  Settings under the organization profile.
 *
 *  **One legal identity per organization.** The profile card above records the
 *  four fields every invoice carries; this records what the organization *is*
 *  — its legal form, the standing of its commercial registration, whether VAT
 *  applies, its national address, the activities it declares, the licences it
 *  holds, and the person authorized to act for it. Submitting again replaces
 *  the registration rather than adding a second one, and the server says so by
 *  putting all six states back to pending.
 *
 *  **The industry questions are configuration.** Nothing here knows that a
 *  workshop is asked for bay counts and a parts business for an import
 *  licence: `GET /registration/form` hands over a definition and this renders
 *  whatever fields it names, so a fifth industry is a row in
 *  `registration_form_definitions` and not a change to this file.
 *
 *  **The six states are shown as six.** They move independently — a verified
 *  VAT registration says nothing about an industry licence — so there is no
 *  single "verified" badge to show, and each one carries its own reason when
 *  it has one. The tenant can read them and never decide them: that is the
 *  platform operator's screen (`Organizations.tsx`), the server's
 *  `requirePlatformOperator`, and a database trigger.
 *
 *  **A workspace works before full verification.** Only the restricted
 *  activities wait, and each says which states are still in the way — the same
 *  sentence the server refuses the request with, because both read one
 *  function. Renders nothing without the live API: an invented "verified"
 *  badge is exactly what this screen exists to prevent. */
export function BusinessRegistrationSection() {
  const { t } = usePreferences()
  const { can } = useSession()
  const registration = useQuery({
    queryKey: ['registration'],
    queryFn: () => registrationApi!.read(),
    enabled: registrationApi !== null,
  })
  const form = useQuery({
    queryKey: ['registration-form'],
    queryFn: () => registrationApi!.form(),
    enabled: registrationApi !== null,
  })

  if (registrationApi === null) return null
  if (registration.isLoading || form.isLoading) {
    return (
      <Card className="p-6">
        <Loading label={t('Reading the business registration…')} />
      </Card>
    )
  }
  if (registration.error || form.error || !registration.data || !form.data) {
    return (
      <Card className="p-6">
        <ErrorState
          title={t('Could not read the business registration')}
          description={errorMessage(registration.error ?? form.error)}
          onRetry={() => {
            void registration.refetch()
            void form.refetch()
          }}
        />
      </Card>
    )
  }

  return (
    <RegistrationCard
      key={registration.data.registration?.id ?? 'new'}
      current={registration.data.registration}
      form={form.data}
      canEdit={can('admin', 'e')}
    />
  )
}

/* ─────────────────────────────────────────────── the six verification states */

/** Blue carries a settled, positive state and orange carries one that needs
 *  attention — the brand has no green and no red, so the state is told by the
 *  icon and the words as much as by the hue. */
const STATE_STYLE: Record<string, { icon: string; tint: string; ink: string; border: string }> = {
  verified: {
    icon: 'CheckCircle2',
    tint: 'bg-tint-blue',
    ink: 'text-salis-blue',
    border: 'border-salis-blue/40',
  },
  in_review: {
    icon: 'Eye',
    tint: 'bg-tint-blue',
    ink: 'text-salis-blue',
    border: 'border-salis-blue/25',
  },
  rejected: {
    icon: 'AlertTriangle',
    tint: 'bg-tint-orange',
    ink: 'text-salis-orange',
    border: 'border-salis-orange/40',
  },
  pending: {
    icon: 'Clock',
    tint: 'bg-surface-subtle',
    ink: 'text-muted',
    border: 'border-border',
  },
}

export function VerificationStateList({ states }: { states: VerificationStateValue[] }) {
  const { t } = usePreferences()
  return (
    <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
      {states.map((state) => {
        const style = STATE_STYLE[state.status] ?? STATE_STYLE.pending!
        return (
          <li
            key={state.state}
            className={`flex flex-col gap-1 rounded-lg border ${style.border} ${style.tint} px-3 py-2`}
          >
            <span className="flex items-center gap-2 text-[12.5px] font-semibold text-heading">
              <Icon name={style.icon} size={14} className={style.ink} />
              {t(VERIFICATION_STATE_LABEL[state.state] ?? state.state)}
            </span>
            <span className={`text-[12px] font-medium ${style.ink}`}>
              {t(VERIFICATION_STATUS_LABEL[state.status] ?? state.status)}
            </span>
            {state.reason ? <span className="text-[12px] text-muted">{state.reason}</span> : null}
          </li>
        )
      })}
    </ul>
  )
}

function RegistrationCard({
  current,
  form,
  canEdit,
}: {
  current: RegistrationValue | null
  form: RegistrationFormResponse
  canEdit: boolean
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [open, setOpen] = useState(current === null)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  /** The server's refusal when the CR number is already held by another
   *  registration, shown on the CR field itself and cleared when it is edited. */
  const [crProblem, setCrProblem] = useState<string | null>(null)

  const [legalName, setLegalName] = useState(current?.legalName ?? '')
  const [legalNameAr, setLegalNameAr] = useState(current?.legalNameAr ?? '')
  const [entityType, setEntityType] = useState(current?.legalEntityType ?? 'establishment')
  const [crNumber, setCrNumber] = useState(current?.crNumber ?? readSession(STORAGE_KEYS.pendingCrNumber) ?? '')
  const [crStanding, setCrStanding] = useState(current?.crStanding ?? '')
  const [crIssuedOn, setCrIssuedOn] = useState(current?.crIssuedOn ?? '')
  const [crExpiresOn, setCrExpiresOn] = useState(current?.crExpiresOn ?? '')
  const [vatRequired, setVatRequired] = useState(current?.vatRequired ?? false)
  const [vatNumber, setVatNumber] = useState(current?.vatNumber ?? '')
  const [address, setAddress] = useState<NationalAddressValue>(
    current?.nationalAddress ?? EMPTY_ADDRESS,
  )
  const [activities, setActivities] = useState<string[]>(
    current?.activities.map((activity) => activity.code) ?? [],
  )
  const [licences, setLicences] = useState<LicenceDraft[]>(
    current?.licences.map((licence) => ({
      authority: licence.authority,
      licenceType: licence.licenceType,
      number: licence.number,
      expiresOn: licence.expiresOn ?? '',
      evidenceRef: licence.evidenceRef ?? '',
      activityCode: licence.activityCode ?? '',
    })) ?? [],
  )
  const [siteAddresses, setSiteAddresses] = useState<Record<string, NationalAddressValue>>(() =>
    Object.fromEntries(
      (current?.locations ?? form.locations).map((location) => [
        location.branchId,
        location.address ?? EMPTY_ADDRESS,
      ]),
    ),
  )
  const [repName, setRepName] = useState(current?.representative?.name ?? '')
  const [repIdentityType, setRepIdentityType] = useState(
    current?.representative?.identityType ?? 'national_id',
  )
  const [repIdentityNumber, setRepIdentityNumber] = useState('')
  const [repPosition, setRepPosition] = useState(current?.representative?.position ?? '')
  const [repAuthorization, setRepAuthorization] = useState(
    current?.representative?.authorization ?? 'cr_manager',
  )
  const [repAuthorizationRef, setRepAuthorizationRef] = useState(
    current?.representative?.authorizationRef ?? '',
  )
  const [repPhone, setRepPhone] = useState(current?.representative?.phone ?? '')
  const [repEmail, setRepEmail] = useState(current?.representative?.email ?? '')
  const [repPermissions, setRepPermissions] = useState(
    (current?.representative?.adminPermissions ?? []).join(', '),
  )
  const [answers, setAnswers] = useState<Record<string, unknown>>(current?.answers ?? {})
  const [notes, setNotes] = useState(current?.notes ?? '')

  const sites = current?.locations ?? form.locations
  const crValid = crNumber.trim() === '' || isCrNumber(crNumber)
  const vatValid = !vatRequired || isVatNumber(vatNumber)
  const addressTouched = Object.values(address).some((value) => value.trim() !== '')
  const addressComplete =
    !addressTouched ||
    (address.buildingNumber.trim() !== '' &&
      address.street.trim() !== '' &&
      address.district.trim() !== '' &&
      address.city.trim() !== '' &&
      address.postalCode.trim() !== '')
  /* The identity number is write-only: the server returns its last four
   * characters, so an edit has to type it again rather than silently
   * resubmitting four digits as a whole number. */
  const identityValid = repIdentityNumber.trim().length >= 5
  const ready =
    legalName.trim().length >= 2 &&
    crValid &&
    vatValid &&
    addressComplete &&
    identityValid &&
    repName.trim().length >= 2 &&
    repPosition.trim().length >= 2 &&
    repPhone.trim().length >= 8 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(repEmail.trim()) &&
    (repAuthorization === 'cr_manager' || repAuthorizationRef.trim() !== '')

  const restricted = useMemo(
    () => new Map(form.activities.map((activity) => [activity.code, activity])),
    [form.activities],
  )

  const submit = async () => {
    if (!registrationApi || !ready) return
    setSaving(true)
    setProblem(null)
    setCrProblem(null)
    const trimmedAddress = addressTouched ? cleanAddress(address) : undefined
    const sentCr = normalizeCrNumber(crNumber)
    const body: RegistrationSubmitBody = {
      legalName: legalName.trim(),
      ...(legalNameAr.trim() ? { legalNameAr: legalNameAr.trim() } : {}),
      legalEntityType: entityType,
      ...(sentCr ? { crNumber: sentCr } : {}),
      ...(sentCr && crStanding
        ? { crStanding: crStanding as RegistrationSubmitBody['crStanding'] }
        : {}),
      ...(crIssuedOn ? { crIssuedOn } : {}),
      ...(crExpiresOn ? { crExpiresOn } : {}),
      vatRequired,
      ...(vatRequired ? { vatNumber: normalizeVatNumber(vatNumber) ?? undefined } : {}),
      ...(trimmedAddress ? { nationalAddress: trimmedAddress } : {}),
      activities,
      licences: licences
        .filter((licence) => licence.authority.trim() && licence.number.trim())
        .map((licence) => ({
          authority: licence.authority.trim(),
          licenceType: licence.licenceType.trim() || t('Licence'),
          number: licence.number.trim(),
          ...(licence.expiresOn ? { expiresOn: licence.expiresOn } : {}),
          ...(licence.evidenceRef.trim() ? { evidenceRef: licence.evidenceRef.trim() } : {}),
          ...(licence.activityCode ? { activityCode: licence.activityCode } : {}),
        })),
      locations: sites
        .map((site) => ({ branchId: site.branchId, address: siteAddresses[site.branchId] }))
        .filter(
          (site): site is { branchId: string; address: NationalAddressValue } =>
            site.address !== undefined &&
            site.address.buildingNumber.trim() !== '' &&
            site.address.street.trim() !== '' &&
            site.address.district.trim() !== '' &&
            site.address.city.trim() !== '' &&
            site.address.postalCode.trim() !== '',
        )
        .map((site) => ({ branchId: site.branchId, address: cleanAddress(site.address) })),
      representative: {
        name: repName.trim(),
        identityType: repIdentityType as RegistrationSubmitBody['representative']['identityType'],
        identityNumber: repIdentityNumber.trim(),
        position: repPosition.trim(),
        authorization:
          repAuthorization as RegistrationSubmitBody['representative']['authorization'],
        ...(repAuthorizationRef.trim() ? { authorizationRef: repAuthorizationRef.trim() } : {}),
        phone: repPhone.trim(),
        email: repEmail.trim(),
        adminPermissions: repPermissions
          .split(',')
          .map((entry) => entry.trim())
          .filter((entry) => entry !== ''),
      },
      answers,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }

    try {
      await registrationApi.submit(body)
      clearSession(STORAGE_KEYS.pendingCrNumber)
      await client.invalidateQueries({ queryKey: ['registration'] })
      setOpen(false)
      toast.show({
        title: t('Registration submitted'),
        description: t('Every verification state goes back to the platform for review.'),
      })
    } catch (cause) {
      /* The CR number is held by another registration: the server sends that
       * refusal in both languages and names the field, so it is shown in the
       * reader's language on the CR field. Every other failure reads as it did. */
      const crTaken =
        cause instanceof RepositoryError && cause.code === 'conflict' && cause.field === 'crNumber'
      const text = crTaken ? refusalText(cause, t, rtl) : errorMessage(cause)
      if (crTaken) setCrProblem(text)
      setProblem(crTaken ? null : text)
      toast.show({
        title: t('Could not submit the registration'),
        description: text,
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
          <Icon name="ShieldCheck" size={16} className="text-salis-blue" />
          {t('Business registration')}
        </h2>
        {canEdit ? (
          <Button variant="outline" onClick={() => setOpen((was) => !was)}>
            {open
              ? t('Close the form')
              : current
                ? t('Amend the registration')
                : t('Start the registration')}
          </Button>
        ) : null}
      </div>

      {current === null ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t(
            'No registration has been submitted yet. The workspace works without one; activities that need an approval stay closed until it is submitted and verified.',
          )}
        </p>
      ) : (
        <>
          <dl className="m-0 grid gap-2 text-[13px] sm:grid-cols-2">
            <Fact label={t('Legal name')} value={current.legalName} />
            <Fact label={t('Legal name (Arabic)')} value={current.legalNameAr} rtl />
            <Fact
              label={t('Legal form')}
              value={current.legalEntityLabel ? t(current.legalEntityLabel) : null}
            />
            <Fact label={t('Commercial registration number')} value={current.crNumber} mono />
            <Fact
              label={t('Registration standing')}
              value={current.crStanding ? t(standingLabel(current.crStanding)) : null}
            />
            <Fact label={t('Registration expires')} value={current.crExpiresOn} mono />
            <Fact
              label={t('VAT')}
              value={
                current.vatRequired
                  ? (current.vatNumber ?? t('Applies, number not recorded'))
                  : t('Does not apply')
              }
              mono={current.vatRequired}
            />
            <Fact
              label={t('Authorized representative')}
              value={
                current.representative
                  ? `${current.representative.name} · ${current.representative.position}`
                  : null
              }
            />
          </dl>

          {current.crClaim.note ? (
            <p
              role="note"
              className="m-0 flex items-start gap-1.5 rounded-lg border border-salis-orange/40 bg-tint-orange p-3 text-[12.5px] text-heading"
            >
              <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange" />
              {rtl ? current.crClaim.note.ar : current.crClaim.note.en}
            </p>
          ) : null}

          <section className="flex flex-col gap-2">
            <h3 className="m-0 text-[12.5px] font-bold text-heading">{t('Verification')}</h3>
            <p className="m-0 text-[12px] text-muted">
              {t(
                'Six states, each decided on its own evidence by the platform. One being verified says nothing about the others.',
              )}
            </p>
            <VerificationStateList states={current.verification} />
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="m-0 text-[12.5px] font-bold text-heading">{t('Declared activities')}</h3>
            {current.activities.length === 0 ? (
              <p className="m-0 text-[12px] text-muted">
                {t('This registration declares no activity yet.')}
              </p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {current.activities.map((activity) => (
                  <li
                    key={activity.code}
                    className="flex flex-wrap items-center gap-2 text-[12.5px] text-heading"
                  >
                    <Icon
                      name={activity.enabled ? 'CheckCircle2' : 'Lock'}
                      size={14}
                      className={activity.enabled ? 'text-salis-blue' : 'text-salis-orange'}
                    />
                    <span className="font-medium">{t(activity.label)}</span>
                    {activity.restricted ? (
                      <span className="text-muted">
                        {activity.enabled
                          ? t('· approved')
                          : `· ${t('waiting on')} ${activity.outstanding
                              .map((state) => t(VERIFICATION_STATE_LABEL[state] ?? state))
                              .join(', ')}`}
                      </span>
                    ) : (
                      <span className="text-muted">· {t('no approval needed')}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {open && canEdit ? (
        <form
          className="flex flex-col gap-4 border-t border-border/60 pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <FormSection title={t('Legal identity')}>
            <Labelled label={t('Legal name on the registration')}>
              <Input
                value={legalName}
                onChange={(event) => setLegalName(event.target.value)}
                inputSize="sm"
                maxLength={200}
              />
            </Labelled>
            <Labelled label={t('Legal name (Arabic)')}>
              <Input
                value={legalNameAr}
                onChange={(event) => setLegalNameAr(event.target.value)}
                inputSize="sm"
                dir="rtl"
                maxLength={200}
              />
            </Labelled>
            <Labelled label={t('Legal form')}>
              <Select
                value={entityType}
                aria-label={t('Legal form')}
                onChange={(event) => setEntityType(event.target.value)}
              >
                {ENTITY_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </Labelled>
            <Labelled label={t('Commercial registration number on this registration')}>
              <Input
                value={crNumber}
                onChange={(event) => {
                  setCrNumber(event.target.value)
                  setCrProblem(null)
                }}
                inputSize="sm"
                dir="ltr"
                maxLength={10}
                invalid={!crValid || crProblem !== null}
                aria-describedby={crProblem ? 'registration-cr-problem' : undefined}
              />
              {!crValid ? <Hint>{t('10 digits.')}</Hint> : null}
              {crProblem ? (
                <p id="registration-cr-problem" role="alert" className="text-[12px] text-salis-orange">
                  {crProblem}
                </p>
              ) : null}
            </Labelled>
            <Labelled label={t('Registration standing')}>
              <Select
                value={crStanding}
                aria-label={t('Registration standing')}
                onChange={(event) => setCrStanding(event.target.value)}
              >
                <option value="">{t('Not stated')}</option>
                {STANDINGS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </Labelled>
            <Labelled label={t('Registration issued on')}>
              <Input
                type="date"
                value={crIssuedOn}
                onChange={(event) => setCrIssuedOn(event.target.value)}
                inputSize="sm"
              />
            </Labelled>
            <Labelled label={t('Registration expires on')}>
              <Input
                type="date"
                value={crExpiresOn}
                onChange={(event) => setCrExpiresOn(event.target.value)}
                inputSize="sm"
              />
            </Labelled>
          </FormSection>

          <FormSection title={t('Tax')}>
            <div className="flex items-center gap-3 sm:col-span-2">
              <Toggle
                on={vatRequired}
                onToggle={() => setVatRequired((was) => !was)}
                label={t('VAT applies to this organization')}
              />
              <span className="text-[12.5px] text-heading">
                {t('VAT applies to this organization')}
              </span>
            </div>
            {vatRequired ? (
              <Labelled label={t('VAT registration number on this registration')}>
                <Input
                  value={vatNumber}
                  onChange={(event) => setVatNumber(event.target.value)}
                  inputSize="sm"
                  dir="ltr"
                  maxLength={15}
                  invalid={!vatValid}
                />
                {!vatValid ? <Hint>{t('15 digits, starting and ending with 3.')}</Hint> : null}
              </Labelled>
            ) : null}
          </FormSection>

          <FormSection title={t('National address on the registration')}>
            <AddressFields value={address} onChange={setAddress} />
            {!addressComplete ? (
              <div className="sm:col-span-2">
                <Hint>
                  {t(
                    'An address needs its building number, street, district, city and postal code together.',
                  )}
                </Hint>
              </div>
            ) : null}
          </FormSection>

          <FormSection title={t('Activities')}>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:col-span-2">
              {form.activities.map((activity) => (
                <li key={activity.code} className="flex items-start gap-2">
                  <input
                    id={`activity-${activity.code}`}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-salis-blue"
                    checked={activities.includes(activity.code)}
                    onChange={(event) =>
                      setActivities((was) =>
                        event.target.checked
                          ? [...was, activity.code]
                          : was.filter((code) => code !== activity.code),
                      )
                    }
                  />
                  <label
                    htmlFor={`activity-${activity.code}`}
                    className="flex flex-col gap-0.5 text-[12.5px] text-heading"
                  >
                    <span className="font-medium">{t(activity.label)}</span>
                    <span className="text-[12px] text-muted">
                      {activity.restricted
                        ? `${t('Needs an approval:')} ${activity.requires
                            .map((state) => t(VERIFICATION_STATE_LABEL[state] ?? state))
                            .join(', ')}`
                        : t('Available as soon as it is declared.')}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </FormSection>

          <FormSection title={t('Licences held')}>
            <div className="flex flex-col gap-3 sm:col-span-2">
              {licences.map((licence, index) => (
                <div
                  key={`licence-${index}`}
                  className="grid gap-2 rounded-lg border border-border bg-surface-subtle p-3 sm:grid-cols-2"
                >
                  <Labelled label={t('Issuing authority')}>
                    <Input
                      value={licence.authority}
                      onChange={(event) => patchLicence(setLicences, index, { authority: event.target.value })}
                      inputSize="sm"
                      maxLength={160}
                    />
                  </Labelled>
                  <Labelled label={t('Licence type')}>
                    <Input
                      value={licence.licenceType}
                      onChange={(event) =>
                        patchLicence(setLicences, index, { licenceType: event.target.value })
                      }
                      inputSize="sm"
                      maxLength={120}
                    />
                  </Labelled>
                  <Labelled label={t('Licence number')}>
                    <Input
                      value={licence.number}
                      onChange={(event) => patchLicence(setLicences, index, { number: event.target.value })}
                      inputSize="sm"
                      dir="ltr"
                      maxLength={60}
                    />
                  </Labelled>
                  <Labelled label={t('Expires on')}>
                    <Input
                      type="date"
                      value={licence.expiresOn}
                      onChange={(event) =>
                        patchLicence(setLicences, index, { expiresOn: event.target.value })
                      }
                      inputSize="sm"
                    />
                  </Labelled>
                  <Labelled label={t('Where the copy is filed')}>
                    <Input
                      value={licence.evidenceRef}
                      onChange={(event) =>
                        patchLicence(setLicences, index, { evidenceRef: event.target.value })
                      }
                      inputSize="sm"
                      maxLength={300}
                    />
                  </Labelled>
                  <Labelled label={t('Held for the activity')}>
                    <Select
                      value={licence.activityCode}
                      aria-label={t('Held for the activity')}
                      onChange={(event) =>
                        patchLicence(setLicences, index, { activityCode: event.target.value })
                      }
                    >
                      <option value="">{t('Not tied to one activity')}</option>
                      {activities.map((code) => (
                        <option key={code} value={code}>
                          {t(restricted.get(code)?.label ?? code)}
                        </option>
                      ))}
                    </Select>
                  </Labelled>
                  <div className="sm:col-span-2">
                    <Button
                      variant="ghost"
                      onClick={() => setLicences((was) => was.filter((_, at) => at !== index))}
                    >
                      {t('Remove this licence')}
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                onClick={() =>
                  setLicences((was) => [
                    ...was,
                    { authority: '', licenceType: '', number: '', expiresOn: '', evidenceRef: '', activityCode: '' },
                  ])
                }
              >
                {t('Add a licence')}
              </Button>
            </div>
          </FormSection>

          {sites.length > 0 ? (
            <FormSection title={t('Locations')}>
              <p className="m-0 text-[12px] text-muted sm:col-span-2">
                {t('A location is a branch. Recording its national address here updates the branch.')}
              </p>
              <div className="flex flex-col gap-3 sm:col-span-2">
                {sites.map((site) => (
                  <div
                    key={site.branchId}
                    className="grid gap-2 rounded-lg border border-border bg-surface-subtle p-3 sm:grid-cols-2"
                  >
                    <p className="m-0 text-[12.5px] font-semibold text-heading sm:col-span-2">
                      {site.branchName}
                    </p>
                    <AddressFields
                      value={siteAddresses[site.branchId] ?? EMPTY_ADDRESS}
                      onChange={(next) =>
                        setSiteAddresses((was) => ({ ...was, [site.branchId]: next }))
                      }
                    />
                  </div>
                ))}
              </div>
            </FormSection>
          ) : null}

          <FormSection title={t('Authorized representative')}>
            <Labelled label={t('Full name')}>
              <Input
                value={repName}
                onChange={(event) => setRepName(event.target.value)}
                inputSize="sm"
                maxLength={200}
              />
            </Labelled>
            <Labelled label={t('Position')}>
              <Input
                value={repPosition}
                onChange={(event) => setRepPosition(event.target.value)}
                inputSize="sm"
                maxLength={120}
              />
            </Labelled>
            <Labelled label={t('Identity document')}>
              <Select
                value={repIdentityType}
                aria-label={t('Identity document')}
                onChange={(event) => setRepIdentityType(event.target.value as typeof repIdentityType)}
              >
                {IDENTITY_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </Labelled>
            <Labelled label={t('Identity number')}>
              <Input
                value={repIdentityNumber}
                onChange={(event) => setRepIdentityNumber(event.target.value)}
                inputSize="sm"
                dir="ltr"
                maxLength={40}
                invalid={repIdentityNumber.trim() !== '' && !identityValid}
              />
              <Hint>
                {current?.representative
                  ? `${t('On record, ending')} ${current.representative.identityLast4}. ${t('Type it again to amend the registration.')}`
                  : t('Stored for the platform to match against the document.')}
              </Hint>
            </Labelled>
            <Labelled label={t('Evidence of authorization')}>
              <Select
                value={repAuthorization}
                aria-label={t('Evidence of authorization')}
                onChange={(event) => setRepAuthorization(event.target.value as typeof repAuthorization)}
              >
                {AUTHORIZATIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </Labelled>
            <Labelled label={t('Where that document can be found')}>
              <Input
                value={repAuthorizationRef}
                onChange={(event) => setRepAuthorizationRef(event.target.value)}
                inputSize="sm"
                maxLength={300}
                invalid={repAuthorization !== 'cr_manager' && repAuthorizationRef.trim() === ''}
              />
            </Labelled>
            <Labelled label={t('Phone')}>
              <Input
                value={repPhone}
                onChange={(event) => setRepPhone(event.target.value)}
                inputSize="sm"
                dir="ltr"
                maxLength={32}
              />
            </Labelled>
            <Labelled label={t('Email')}>
              <Input
                value={repEmail}
                onChange={(event) => setRepEmail(event.target.value)}
                inputSize="sm"
                dir="ltr"
                maxLength={254}
              />
            </Labelled>
            <Labelled label={t('Administration this person is authorized for')}>
              <Input
                value={repPermissions}
                onChange={(event) => setRepPermissions(event.target.value)}
                inputSize="sm"
                maxLength={300}
              />
              <Hint>
                {t(
                  'Permission modules, comma separated. Recorded as what the organization authorizes — it does not grant access, which stays a role on a user.',
                )}
              </Hint>
            </Labelled>
          </FormSection>

          {form.form ? (
            <FormSection title={t(form.form.title)}>
              {form.form.sections.map((section) => (
                <div key={section.key} className="flex flex-col gap-3 sm:col-span-2">
                  <h4 className="m-0 text-[12px] font-bold uppercase tracking-wide text-muted">
                    {t(section.title)}
                  </h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {section.fields.map((field) => (
                      <AnswerField
                        key={field.key}
                        field={field}
                        value={answers[field.key]}
                        onChange={(value) => setAnswers((was) => ({ ...was, [field.key]: value }))}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </FormSection>
          ) : (
            <p className="m-0 text-[12.5px] text-muted">
              {t('No industry questions are configured for this kind of business yet.')}
            </p>
          )}

          <FormSection title={t('Anything else the reviewer should know')}>
            <div className="sm:col-span-2">
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                maxLength={1000}
                aria-label={t('Anything else the reviewer should know')}
              />
            </div>
          </FormSection>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saving || !ready}>
              {saving ? (
                <Loading inline label={t('Submitting…')} />
              ) : current ? (
                t('Replace the registration')
              ) : (
                t('Submit the registration')
              )}
            </Button>
            {current ? (
              <span className="text-[12px] text-muted">
                {t('Replacing it sends all six verification states back for review.')}
              </span>
            ) : null}
            {problem ? (
              <span role="alert" className="text-[12px] text-salis-orange">
                {problem}
              </span>
            ) : null}
          </div>
        </form>
      ) : null}
    </Card>
  )
}
