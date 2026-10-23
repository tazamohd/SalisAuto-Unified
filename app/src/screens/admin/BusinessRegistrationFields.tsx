import type { ReactNode } from 'react'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Toggle } from '@/components/ui/Toggle'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { NationalAddressValue, RegistrationFormFieldDef } from '@/data/repository/apis-registration'

/** The vocabularies and the field components the business-registration form is
 *  built from (V5-01).
 *
 *  Split out of `BusinessRegistration.tsx` so neither file runs past the
 *  thousand-line ratchet (`check-ux-ratchet`), and because these are the parts
 *  with no state of their own: four closed vocabularies the form offers, the
 *  national-address block that three different addresses reuse, and the one
 *  component that renders an industry field from whatever definition the
 *  server sent.
 *
 *  Every label here is an English source string `t()` translates at render,
 *  the same arrangement `ORGANIZATION_KIND_META` uses; the Arabic lives in
 *  `src/data/ar-supplement.ts`. */


/** The six state names and the four statuses, as the screens word them for a
 *  reader.
 *
 *  Kept here rather than imported from the contract so the words a tenant sees
 *  can be softened without touching the API's vocabulary, and shared by both
 *  screens so the tenant's view and the operator's cannot name the same state
 *  differently. */
export const VERIFICATION_STATE_LABEL: Record<string, string> = {
  submitted_info: 'Submitted information',
  legal_registration: 'Legal registration',
  tax: 'Tax registration',
  representative: 'Authorized representative',
  industry_licence: 'Industry licence',
  platform_approval: 'Platform approval',
}

export const VERIFICATION_STATUS_LABEL: Record<string, string> = {
  pending: 'Not reviewed yet',
  in_review: 'Being reviewed',
  verified: 'Verified',
  rejected: 'Rejected',
}

export const ENTITY_TYPES: { value: string; label: string }[] = [
  { value: 'establishment', label: 'Establishment' },
  { value: 'llc', label: 'Limited liability company' },
  { value: 'joint_stock', label: 'Joint stock company' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'branch_of_foreign_company', label: 'Branch of a foreign company' },
  { value: 'non_profit', label: 'Non-profit entity' },
  { value: 'other', label: 'Another legal form' },
]

export const STANDINGS: { value: string; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'expired', label: 'Expired' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'cancelled', label: 'Cancelled' },
]

export const IDENTITY_TYPES: { value: string; label: string }[] = [
  { value: 'national_id', label: 'National ID' },
  { value: 'iqama', label: 'Residence permit (iqama)' },
  { value: 'passport', label: 'Passport' },
]

export const AUTHORIZATIONS: { value: string; label: string }[] = [
  { value: 'cr_manager', label: 'Named as manager on the commercial registration' },
  { value: 'power_of_attorney', label: 'Power of attorney' },
  { value: 'board_resolution', label: 'Board resolution' },
  { value: 'delegation_letter', label: 'Delegation letter' },
]

export const EMPTY_ADDRESS: NationalAddressValue = {
  buildingNumber: '',
  street: '',
  secondaryNumber: '',
  district: '',
  city: '',
  postalCode: '',
  shortAddress: '',
}

export interface LicenceDraft {
  authority: string
  licenceType: string
  number: string
  expiresOn: string
  evidenceRef: string
  activityCode: string
}


export function cleanAddress(value: NationalAddressValue): NationalAddressValue {
  return {
    buildingNumber: value.buildingNumber.trim(),
    street: value.street.trim(),
    ...(value.secondaryNumber?.trim() ? { secondaryNumber: value.secondaryNumber.trim() } : {}),
    district: value.district.trim(),
    city: value.city.trim(),
    postalCode: value.postalCode.trim(),
    ...(value.shortAddress?.trim() ? { shortAddress: value.shortAddress.trim() } : {}),
  }
}

export function patchLicence(
  set: React.Dispatch<React.SetStateAction<LicenceDraft[]>>,
  index: number,
  patch: Partial<LicenceDraft>,
) {
  set((was) => was.map((licence, at) => (at === index ? { ...licence, ...patch } : licence)))
}

export function standingLabel(standing: string): string {
  return STANDINGS.find((option) => option.value === standing)?.label ?? standing
}

export function AddressFields({
  value,
  onChange,
}: {
  value: NationalAddressValue
  onChange: (next: NationalAddressValue) => void
}) {
  const { t } = usePreferences()
  const set = (patch: Partial<NationalAddressValue>) => onChange({ ...value, ...patch })
  return (
    <>
      <Labelled label={t('Building number')}>
        <Input
          value={value.buildingNumber}
          onChange={(event) => set({ buildingNumber: event.target.value })}
          inputSize="sm"
          dir="ltr"
          maxLength={4}
        />
      </Labelled>
      <Labelled label={t('Street')}>
        <Input
          value={value.street}
          onChange={(event) => set({ street: event.target.value })}
          inputSize="sm"
          maxLength={120}
        />
      </Labelled>
      <Labelled label={t('District')}>
        <Input
          value={value.district}
          onChange={(event) => set({ district: event.target.value })}
          inputSize="sm"
          maxLength={120}
        />
      </Labelled>
      <Labelled label={t('City')}>
        <Input
          value={value.city}
          onChange={(event) => set({ city: event.target.value })}
          inputSize="sm"
          maxLength={120}
        />
      </Labelled>
      <Labelled label={t('Postal code')}>
        <Input
          value={value.postalCode}
          onChange={(event) => set({ postalCode: event.target.value })}
          inputSize="sm"
          dir="ltr"
          maxLength={5}
        />
      </Labelled>
      <Labelled label={t('Additional number')}>
        <Input
          value={value.secondaryNumber ?? ''}
          onChange={(event) => set({ secondaryNumber: event.target.value })}
          inputSize="sm"
          dir="ltr"
          maxLength={4}
        />
      </Labelled>
      <Labelled label={t('Short address')}>
        <Input
          value={value.shortAddress ?? ''}
          onChange={(event) => set({ shortAddress: event.target.value })}
          inputSize="sm"
          dir="ltr"
          maxLength={8}
        />
      </Labelled>
    </>
  )
}

/** One industry-form field, rendered from the definition the server sent. */
export function AnswerField({
  field,
  value,
  onChange,
}: {
  field: RegistrationFormFieldDef
  value: unknown
  onChange: (value: unknown) => void
}) {
  const { t } = usePreferences()
  const label = `${t(field.label)}${field.required ? ' *' : ''}`

  if (field.type === 'boolean') {
    return (
      <div className="flex items-center gap-3">
        <Toggle
          on={value === true}
          onToggle={() => onChange(value === true ? false : true)}
          label={t(field.label)}
        />
        <span className="text-[12.5px] text-heading">{label}</span>
      </div>
    )
  }
  if (field.type === 'select') {
    return (
      <Labelled label={label}>
        <Select
          value={typeof value === 'string' ? value : ''}
          aria-label={t(field.label)}
          onChange={(event) => onChange(event.target.value || undefined)}
        >
          <option value="">{t('Not stated')}</option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {t(option.label)}
            </option>
          ))}
        </Select>
        {field.help ? <Hint>{t(field.help)}</Hint> : null}
      </Labelled>
    )
  }
  return (
    <Labelled label={label}>
      <Input
        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
        value={value === undefined || value === null ? '' : String(value)}
        onChange={(event) => {
          const raw = event.target.value
          if (field.type === 'number') onChange(raw === '' ? undefined : Number(raw))
          else onChange(raw === '' ? undefined : raw)
        }}
        inputSize="sm"
        {...(field.maxLength ? { maxLength: field.maxLength } : {})}
      />
      {field.help ? <Hint>{t(field.help)}</Hint> : null}
    </Labelled>
  )
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex flex-col gap-3 border-none p-0">
      <legend className="mb-1 p-0 text-[12.5px] font-bold text-heading">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] font-medium text-muted">
      {label}
      {children}
    </label>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return <span className="text-[11.5px] text-muted">{children}</span>
}

export function Fact({
  label,
  value,
  mono,
  rtl,
}: {
  label: string
  value: string | null
  mono?: boolean
  rtl?: boolean
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd
        className={`m-0 ${mono ? 'font-mono' : ''} text-heading`}
        dir={mono ? 'ltr' : rtl ? 'rtl' : undefined}
      >
        {value ?? <span className="text-muted">{t('Not recorded')}</span>}
      </dd>
    </div>
  )
}
