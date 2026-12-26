import type { KeyboardEvent } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Arrow keys, Home and End move the choice inside a radio group and skip what
 *  cannot be picked (`aria-disabled`), so the group is one Tab stop. */
export function useRadioKeys() {
  const { rtl } = usePreferences()
  return (event: KeyboardEvent<HTMLButtonElement>) => {
    const radios = Array.from(
      event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        '[role="radio"]:not([aria-disabled="true"])',
      ) ?? [],
    )
    const at = radios.indexOf(event.currentTarget)
    if (at === -1) return
    const forward = event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
    const back = event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')
    const next = forward
      ? (at + 1) % radios.length
      : back
        ? (at - 1 + radios.length) % radios.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? radios.length - 1
            : null
    if (next === null) return
    event.preventDefault()
    radios[next]?.focus()
    radios[next]?.click()
  }
}
