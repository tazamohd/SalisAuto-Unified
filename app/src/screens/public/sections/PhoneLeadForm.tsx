import { useEffect, type ReactNode, type RefObject } from 'react'
import { normalizeLoginPhone } from '@contract/auth'

/** The pieces the three public lead forms (Book a Demo, Contact, Request a
 *  Demo) share on a phone. They sit inside `PublicShell`, so there is no app
 *  bar or bottom tab bar here — only the form's own behaviour. */

/** Field text at 16px: iOS Safari zooms the page into any control set smaller. */
export const PHONE_CONTROL = 'text-base'

/** A link or choice that has to be hit with a thumb. */
export const PHONE_TAP = 'inline-flex min-h-[44px] items-center'

export const PHONE_ERROR =
  'Enter a Saudi number such as 05X XXX XXXX, or an international number starting with +.'

const ARABIC_ZERO = 0x0660
const PERSIAN_ZERO = 0x06f0

/** An Arabic keyboard can type ٠-٩ even on a number pad. */
function latinDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code - (code >= PERSIAN_ZERO ? PERSIAN_ZERO : ARABIC_ZERO))
  })
}

/** The E.164 form of a lead's phone number, or `null` when it is not one.
 *
 *  Saudi numbers may be typed the local way (`05…`, `5…`, a `01…` landline) or
 *  with the country code, with or without the `+`. Any other country needs its
 *  `+` code. A `+966` number must be a complete mobile or landline. */
export function normalizeLeadPhone(value: string): string | null {
  let candidate = latinDigits(value).trim().replace(/[\s()-]/g, '')
  if (/^966\d+$/.test(candidate)) candidate = `+${candidate}`
  if (/^01\d{8}$/.test(candidate)) candidate = `+966${candidate.slice(1)}`
  const normalized = normalizeLoginPhone(candidate)
  if (normalized?.startsWith('+966') && !/^\+966[15]\d{8}$/.test(normalized)) return null
  return normalized
}

/** Keeps the submit button on screen while any part of its form is: the bar
 *  sticks to the bottom edge and settles at the end of the form, so it never
 *  covers the footer. `bleed` cancels the form's own 16px padding. */
export function LeadSubmitBar({ children }: { children: ReactNode }) {
  return (
    <div
      data-lead-submit-bar
      className="sticky bottom-0 z-[5] -mx-4 -mb-4 flex flex-col rounded-b-2xl border-t border-border bg-card px-4 pt-3 pb-[calc(0.75rem+var(--safe-bottom))]"
    >
      {children}
    </div>
  )
}

/** With the button pinned, a visitor can submit from far down the form while
 *  the problem — or the result — is off screen. On a phone, bring it into
 *  view: the first invalid field takes focus, otherwise the outcome panel
 *  (`data-lead-outcome`) is scrolled to. */
export function usePhoneSubmitFeedback(
  enabled: boolean,
  formRef: RefObject<HTMLFormElement | null>,
  errors: object,
  status: string
) {
  useEffect(() => {
    if (!enabled) return
    const form = formRef.current
    if (!form) return
    if (Object.keys(errors).length > 0) {
      const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]')
      invalid?.focus({ preventScroll: true })
      invalid?.scrollIntoView?.({ block: 'center' })
      return
    }
    if (status === 'idle' || status === 'sending') return
    form.querySelector('[data-lead-outcome]')?.scrollIntoView?.({ block: 'center' })
  }, [enabled, formRef, errors, status])
}
