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
      {/* --surface-card, which is where the boards put it: every artboard's
          style kit carries the same `knobS`, and its value is the card fill of
          whichever theme the board is drawn in - white on the light boards, the
          dark card surface on the 143 `.Dark` ones. Not an ink, and not a fixed
          white. `bg-card` is that one rule in one class.

          It was a hardcoded `bg-white`, which on dark put a 24px pure-white
          disc over --border-default: about 20:1 against the page, brighter than
          any heading on it, and a column of them (an inspection template's
          points, Approvals, the settings screens) read as a row of lights. The
          knob's small shadow is what gives its edge away on light, where the
          track is pale and the knob is the same white as the card under it -
          what every platform switch does - and on dark it draws nothing, so the
          off state there is a faint pill with a cutout, by design.

          OWNER QUESTION, recorded in WAVE-0: the boards' dark knob is ~1.5:1
          against the off track and ~2.8:1 against the blue on track, both under
          the 3:1 WCAG 1.4.11 asks of a control's state. It is the design's own
          choice, taken here over a brighter guess, but if it should be lightened
          it belongs in the design system, not in one screen. */}
      <span
        className="block h-6 w-6 rounded-full bg-card shadow-sm transition-transform"
        style={{
          transform: on
            ? `translateX(${rtl ? '-20px' : '20px'})`
            : 'translateX(0)',
        }}
      />
    </button>
  )
}
