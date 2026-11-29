import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { BiLabel } from './BiLabel'
import { Icon } from './Icon'

export interface Gate {
  /** Stable id of the gate. */
  key: string
  ok: boolean
  /** Why the gate is shut, already in the reader's language. Shown only when
   *  `ok` is false. */
  blockingReason: string | null
  /** English source label, translated here. Falls back to the key. */
  label?: string
}

/** The stage gate list: each condition that must hold before a stage may
 *  close, and, for each one that does not, the reason it is shut.
 *
 *  Stage gates stay on — the list never lets a shut gate look open, and the
 *  `children` (the screen's "continue" action) are rendered only when every
 *  gate is clear. A blocked list says so in text and with an icon, not by
 *  colour alone. */
export function GateChecklist({
  gates,
  children,
  className,
}: {
  gates: readonly Gate[]
  /** The action the gates guard. Rendered only when nothing is blocking. */
  children?: ReactNode
  className?: string
}) {
  const { t } = usePreferences()
  const open = gates.filter((g) => !g.ok)
  const blocked = open.length > 0
  return (
    <section
      aria-label={t('Stage gates')}
      className={cn('flex flex-col gap-3 rounded-lg border border-border bg-card p-4', className)}
    >
      <p
        role="status"
        className={cn(
          'm-0 inline-flex h-7 w-fit items-center gap-1.5 rounded-full px-3 text-xs font-semibold',
          blocked ? 'bg-orange-tint text-orange-ink' : 'bg-blue-tint text-blue-ink'
        )}
      >
        <Icon name={blocked ? 'Lock' : 'CircleCheck'} size={14} />
        {blocked ? (
          <span>
            {t('Blocked')} · <span dir="ltr" className="font-mono">{open.length}/{gates.length}</span>
          </span>
        ) : (
          <span>{t('All gates clear')}</span>
        )}
      </p>
      <ul className="m-0 flex list-none flex-col p-0">
        {gates.map((gate) => (
          <li key={gate.key} className="flex items-start gap-3 border-b border-border py-2.5 last:border-b-0">
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full',
                gate.ok ? 'bg-salis-blue text-white' : 'bg-salis-orange text-on-orange'
              )}
            >
              <Icon name={gate.ok ? 'Check' : 'X'} size={12} strokeWidth={3} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {gate.label ? (
                <BiLabel label={gate.label} size="md" />
              ) : (
                <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{gate.key}</span>
              )}
              <span className="sr-only">{gate.ok ? t('Clear') : t('Blocked')}</span>
              {!gate.ok && gate.blockingReason ? (
                <span className="text-sm text-orange-ink">{gate.blockingReason}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {!blocked && children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </section>
  )
}
