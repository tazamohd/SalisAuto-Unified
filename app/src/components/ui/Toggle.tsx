import { usePreferences } from '@/providers/PreferencesProvider'

export function Toggle({
  on,
  onToggle,
  label,
  disabled,
}: {
  on: boolean
  onToggle: () => void
  label: string
  disabled?: boolean
}) {
  const { rtl } = usePreferences()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      disabled={disabled}
      /* 52×32 with a 24px knob, which is what every artboard carrying a
         switch draws (Approvals, BankRecon, Campaigns, CustomerProfile …).
         It was 44×24 with a 20px knob — under the 44px minimum target in its
         short dimension, and visibly smaller than the controls beside it.
         The 4px inset leaves the knob exactly 20px of travel, which is the
         translate below.

         Solid --salis-blue when on, not the brand gradient: the gradient is
         for surfaces and primary buttons, and on a 52px track it reads as a
         muddy band rather than a direction. Off is --border-default, a step
         lighter than the --border-strong this used, so the off state does not
         look like a disabled one. */
      className={
        'relative h-8 w-[52px] flex-shrink-0 cursor-pointer rounded-full border-none p-1 transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2 ' +
        (on ? 'bg-salis-blue' : 'bg-border')
      }
    >
      <span
        className="block h-6 w-6 rounded-full bg-white shadow-sm transition-transform"
        style={{
          transform: on
            ? `translateX(${rtl ? '-20px' : '20px'})`
            : 'translateX(0)',
        }}
      />
    </button>
  )
}
