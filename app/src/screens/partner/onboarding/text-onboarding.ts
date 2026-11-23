/** Words for the partner-onboarding lane's codes.
 *
 *  The sign-in, registration and invite boards key their copy off an
 *  establishment kind (`fleet` / `supplier` / `insurer`). Every label is a
 *  literal string passed to `t`, one per case, so the Arabic-completeness gate
 *  (`scripts/check-i18n.mjs`) checks each of them — a lookup table of English
 *  strings passed to `t` would be dynamic and slip past it. */
import { useCallback } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'

/** `fill('Step {current} of {total}', { current: 1, total: 3 })`. The template
 *  is the translated string, so Arabic word order survives. */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole))
}

export type PartnerKind = 'fleet' | 'supplier' | 'insurer'

export const PARTNER_KINDS: readonly PartnerKind[] = ['fleet', 'supplier', 'insurer']

/** Where each partner kind's portal home lives (`PartnerJoin.Web.dc.html`
 *  links the step-4 CTA there, and the account picker links each row). */
export const PORTAL_HOME: Record<PartnerKind, string> = {
  fleet: '/fleet-partner',
  insurer: '/insurer-portal',
  supplier: '/supplier-partner',
}

/** One kind-specific field of the registration's step 2. `code` values are
 *  licence numbers and phone numbers, drawn left-to-right. */
export interface ExtraField {
  id: string
  label: string
  value: string
  code?: boolean
}

export function usePartnerOnboardingText() {
  const { t } = usePreferences()

  const kindTitle = useCallback(
    (kind: PartnerKind): string => {
      switch (kind) {
        case 'fleet':
          return t('Fleet or rental company')
        case 'supplier':
          return t('Spare-parts supplier')
        case 'insurer':
          return t('Insurance company')
      }
    },
    [t],
  )

  const kindBlurb = useCallback(
    (kind: PartnerKind): string => {
      switch (kind) {
        case 'fleet':
          return t('Send your vehicles to any workshop and approve costs')
        case 'supplier':
          return t('Receive parts requests from every workshop')
        case 'insurer':
          return t('Receive claims and estimates from the workshop network')
      }
    },
    [t],
  )

  /** The two kind-specific fields of step 2 (the design fills them with its
   *  demo establishment, so these carry the same demo values). */
  const extraFields = useCallback(
    (kind: PartnerKind): ExtraField[] => {
      switch (kind) {
        case 'fleet':
          return [
            { id: 'fleet-size', label: t('Number of vehicles'), value: '14' },
            { id: 'fleet-cities', label: t('Cities'), value: t('Riyadh · Jeddah') },
          ]
        case 'supplier':
          return [
            { id: 'supplier-lines', label: t('Brands and categories'), value: t('Toyota · Hyundai · brakes · oils') },
            { id: 'supplier-areas', label: t('Delivery areas'), value: t('Riyadh · Al Kharj') },
          ]
        case 'insurer':
          return [
            { id: 'insurer-licence', label: t('SAMA licence number'), value: 'TMN/20/2009', code: true },
            { id: 'insurer-najm', label: t('Najm membership'), value: t('Yes · Najm link code on activation') },
          ]
      }
    },
    [t],
  )

  /** The documents SALIS review asks of each kind, in the board's order. */
  const documents = useCallback(
    (kind: PartnerKind): string[] => {
      switch (kind) {
        case 'fleet':
          return [t('Commercial registration'), t('Primary user authorization letter')]
        case 'supplier':
          return [t('Commercial registration'), t('VAT certificate'), t('Primary user authorization letter')]
        case 'insurer':
          return [t('Commercial registration'), t('SAMA licence'), t('Primary user authorization letter')]
      }
    },
    [t],
  )

  return { kindTitle, kindBlurb, extraFields, documents }
}
