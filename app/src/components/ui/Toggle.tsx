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
      {/* The knob is white on light, where the track is pale
          (--border-default on a white card) and the small shadow is what gives
          its edge away - the same thing every platform switch does.

          On dark it is --text-heading, not white. That is the brightest ink the
          dark palette has; pure white is reserved there for the navy sidebar
          and for an orange fill. A pure-white 24px disc over --border-default
          was instead the brightest thing on a dark page - about 20:1 against
          the page, brighter than any heading on it - and in a column of them
          (an inspection template's points, Approvals, the settings screens) it
          read as a row of lights rather than a row of controls. The heading ink
          keeps roughly 12:1 over the off track and 5:1 over the blue on track,
          both well past the 3:1 a control's state needs, so nothing is lost but
          the glare. The shadow stays: on a dark surface it draws nothing
          either way. */}
      <span
        className="block h-6 w-6 rounded-full bg-white shadow-sm transition-transform dark:bg-heading"
        style={{
          transform: on
            ? `translateX(${rtl ? '-20px' : '20px'})`
            : 'translateX(0)',
        }}
      />
    </button>
  )
}
