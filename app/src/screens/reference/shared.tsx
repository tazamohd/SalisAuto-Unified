/** Helpers shared by the reference gallery screens. Declared as plain
 *  functions and exported by name at the foot: they are building blocks of the
 *  galleries, not screens themselves. */
import { useState, type ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Modal, type ModalVariant } from '@/components/ui/Modal'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/* ---------------------------------------------------------------------------
 * Shared helpers
 * ------------------------------------------------------------------------- */

/** The page header the product screens use.
 *
 *  The gallery used to carry its own copy of it: a gradient icon tile over a
 *  hard-coded drop shadow, a heading the app's other screens do not have.
 *  That was the one place where "the design system" was a picture of the
 *  design system rather than the design system, and the shadow and gradient
 *  it hard-coded are both retired (master §13). It is the shared component
 *  now, re-exported under the name the galleries already import, so the
 *  galleries and the product screens cannot drift apart. */
export { PageHeader } from '@/components/ui/PageHeader'

/** Section wrapper for pattern examples. */
function Section({ title, children }: { title: string; children: ReactNode }) {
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

/** A gallery tile that opens the shared dialog.
 *
 *  The six modal galleries used to draw each dialog as a static card: nothing
 *  moved focus, Escape did nothing, Tab walked straight out of the picture and
 *  the page behind kept scrolling. A gallery of a behaviour that nothing
 *  implements documents a picture, not a pattern.
 *
 *  Each tile is now a real trigger for the shared `Modal`, which already
 *  traps focus, closes on Escape, restores focus to the opener and locks the
 *  page behind — so the gallery shows the behaviour and not only the shape of
 *  it. The tile is a button, so the whole gallery is reachable by keyboard:
 *  Tab to the tile, Enter or Space to open the dialog.
 *
 *  `preview` is the tile's summary of the pattern (the fields a form
 *  dialog collects, the states a transition moves between). `children` is
 *  the dialog's body, and `footer` its buttons — the footer is a function
 *  so the buttons can close the dialog they belong to. */

/** The chip fills: blue-tint, orange-tint and the neutral chip. */
const CHIP_TONES = {
  blue: 'bg-blue-tint text-blue-ink',
  orange: 'bg-orange-tint text-orange-ink',
  neutral: 'bg-chip text-muted',
}

function ModalSample({
  title,
  description,
  icon,
  variant,
  chip = 'blue',
  preview,
  children,
  footer,
  className,
}: {
  /** Dialog title. An English source string; the shared modal translates it. */
  title: string
  /** One line under the title, on the tile and in the dialog. */
  description?: string
  /** lucide name for the tile's chip and the dialog's header chip. */
  icon?: string
  /** Which family this sample belongs to; the shared modal sizes and lays it
   *  out from this. */
  variant: ModalVariant
  /** The tile's icon chip: blue for the ordinary case, orange for the one
   *  that needs attention, neutral for the rest. */
  chip?: 'blue' | 'orange' | 'neutral'
  /** The tile's summary of the pattern. */
  preview?: ReactNode
  /** The dialog's body. */
  children?: ReactNode
  /** The dialog's footer buttons. */
  footer?: (close: () => void) => ReactNode
  className?: string
}) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          'flex w-full flex-col gap-2 rounded-lg border border-border bg-card p-5 text-start',
          'transition-colors hover:border-salis-blue',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue',
          className,
        )}
      >
        <span className="flex items-center gap-3">
          {icon ? (
            <span className={cn('flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg', CHIP_TONES[chip])}>
              <Icon name={icon} size={20} />
            </span>
          ) : null}
          <span className="text-sm font-bold text-heading">{t(title)}</span>
        </span>
        {description ? <span className="text-xs text-muted">{t(description)}</span> : null}
        {preview}
        <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-salis-blue">
          <Icon name="ExternalLink" size={12} />
          {t('Open dialog')}
        </span>
      </button>
      <Modal
        open={open}
        onClose={close}
        title={title}
        description={description ? t(description) : undefined}
        icon={icon}
        variant={variant}
        footer={footer ? footer(close) : undefined}
      >
        {children}
      </Modal>
    </>
  )
}

export { ModalSample, PatternLabel, Section }
