import { Link } from 'react-router'
import { cn } from '@/lib/cn'

/** A record identifier — `JC-26-04185`, `EST-26-00412`, `INV-26-01877`.
 *
 *  Mono 14/600 and pinned LTR (master §9), so it reads the same over the phone
 *  as on screen and an Arabic page cannot reorder its segments. With `to` it is
 *  the row's link to the record, in the link colour; without it, plain heading
 *  ink — an ID that goes nowhere must not look clickable. */
export function MonoId({ id, to, className }: { id: string; to?: string; className?: string }) {
  const base = cn('font-mono text-sm font-semibold', className)
  if (!to) {
    return (
      <span dir="ltr" className={cn(base, 'text-heading')}>
        {id}
      </span>
    )
  }
  return (
    <Link
      to={to}
      dir="ltr"
      className={cn(
        base,
        // A 44 px hit area (master §8), kept inline so table cells stay dense.
        'inline-flex min-h-11 items-center rounded-sm text-link no-underline hover:underline',
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
      )}
    >
      {id}
    </Link>
  )
}
