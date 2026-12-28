import type { ReactNode } from 'react'
import { asciiDigits, isCrNumber, isVatNumber } from '@contract/primitives'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import { EnglishPair } from './EnglishPair'

/** The board's paired button labels ("السابق · Back"), both languages in
 *  either session. The Arabic is the catalogue's wording for the same key. */
export const PAIR = {
  Back: { en: 'Back', ar: 'رجوع' },
  Skip: { en: 'Skip', ar: 'تخطي' },
  Continue: { en: 'Continue', ar: 'متابعة' },
  'Send invites': { en: 'Send invites', ar: 'إرسال الدعوات' },
  'Open dashboard': { en: 'Open dashboard', ar: 'ابدأ العمل' },
  'Save and exit': { en: 'Save & exit', ar: 'حفظ وخروج' },
  'Add member': { en: 'Add member', ar: 'إضافة عضو' },
} as const

/** A label with the board's English line under it (Arabic session only). */
export function PairedField({ label, pair, htmlFor, children }: { label: string; pair: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold leading-5 text-heading">
        {label}
      </label>
      <EnglishPair text={pair} className="text-end" />
      {children}
    </div>
  )
}

/** Only the digits of what was typed or pasted, as ASCII: spaces and hyphens
 *  dropped, digits from an Arabic keyboard taken. */
export const digitsOf = (value: string): string => asciiDigits(value).replace(/\D/g, '')

type NumberRule = {
  length: number
  /** The rule as the field states it, and as a refusal. */
  hint: string
  error: string
  complete: (value: string) => boolean
  /** Wrong already, whatever is typed next. */
  wrong: (value: string) => boolean
}

/** Format checks the board states under each field. They test shape only —
 *  whether a registration exists is the registry's answer, not this screen's. */
export const CR_RULE: NumberRule = {
  length: 10,
  hint: '10 digits',
  error: 'The commercial registration is 10 digits.',
  complete: isCrNumber,
  wrong: (v) => v.length > 10,
}
export const VAT_RULE: NumberRule = {
  length: 15,
  hint: '15 digits, starting and ending with 3',
  error: 'The VAT number is 15 digits, starting and ending with 3.',
  complete: isVatNumber,
  wrong: (v) => v.length > 15 || (v !== '' && !v.startsWith('3')) || (v.length === 15 && !v.endsWith('3')),
}

/** Blank is allowed: the setup is a partial submission (FIX-013). */
export const acceptable = (rule: NumberRule, value: string) => value === '' || rule.complete(value)

/** A registration number: counted while it is typed, confirmed when its shape
 *  is right, and refused as soon as it cannot become right. A number that is
 *  only unfinished is called wrong after Continue (`refused`), not before. */
export function NumberField({
  id,
  label,
  pair,
  rule,
  value,
  refused,
  onChange,
  note,
}: {
  id: string
  label: string
  pair: string
  rule: NumberRule
  value: string
  refused: boolean
  onChange: (next: string) => void
  note?: string
}) {
  const { t } = usePreferences()
  const bad = rule.wrong(value) || (refused && !acceptable(rule, value))
  const messageId = `${id}-message`
  return (
    <PairedField label={label} pair={pair} htmlFor={id}>
      <Input
        id={id}
        dir="ltr"
        inputMode="numeric"
        className="font-mono"
        invalid={bad}
        aria-describedby={messageId}
        value={value}
        onChange={(e) => onChange(digitsOf(e.target.value))}
      />
      <span id={messageId} className="text-xs">
        {bad ? (
          <span role="alert" className="font-medium text-orange-ink">{t(rule.error)}</span>
        ) : rule.complete(value) ? (
          <span className="inline-flex items-center gap-1 font-medium text-salis-blue-ink">
            <Icon name="Check" size={14} strokeWidth={3} aria-hidden />
            {t('The number looks right.')}
          </span>
        ) : value === '' ? (
          <span className="text-muted">{t(rule.hint)}</span>
        ) : (
          <span dir="ltr" className="font-mono text-muted">{`${value.length} / ${rule.length}`}</span>
        )}
      </span>
      {note ? <span className="text-xs text-muted">{note}</span> : null}
    </PairedField>
  )
}
