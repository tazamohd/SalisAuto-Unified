/** Helpers shared by the reference gallery screens. Declared as plain
 *  functions and exported by name at the foot: they are building blocks of the
 *  galleries, not screens themselves. */
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { usePreferences } from '@/providers/PreferencesProvider'

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Page header matching the design system's gradient-icon + heading pattern. */
function PageHeader({ icon, title, subtitle }: { icon: string; title: string; subtitle: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <div className="absolute inset-0 rounded-2xl bg-salis-blue opacity-30 blur-xl" />
        <div className="relative flex rounded-2xl bg-salis-gradient p-3 text-white shadow-[0_20px_25px_-5px_rgba(10,94,215,.25)]">
          <Icon name={icon} size={28} />
        </div>
      </div>
      <div>
        <h1 className="font-display text-[30px] font-black text-heading">{t(title)}</h1>
        <p className="mt-0.5 text-[13px] text-muted">{typeof subtitle === 'string' ? t(subtitle) : subtitle}</p>
      </div>
    </div>
  )
}

/** Section wrapper for pattern examples. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="p-5">
      <h2 className="mb-4 text-lg font-bold text-heading">{t(title)}</h2>
      {children}
    </Card>
  )
}

/** Small example pill for pattern labels. */
function PatternLabel({ text }: { text: string }) {
  return (
    <Badge background="var(--tint-blue)" color="var(--salis-blue)">{text}</Badge>
  )
}

export { PageHeader, PatternLabel, Section }
