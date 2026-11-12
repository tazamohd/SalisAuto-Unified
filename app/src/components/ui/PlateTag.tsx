import { cn } from '@/lib/cn'

/** A Latin plate in the design's bordered mono tag — `RUH 4821`.
 *
 *  `dir="ltr"` because an Arabic page would otherwise render `4821 RUH`, and a
 *  plate read back wrongly at the gate is the wrong car. `whitespace-nowrap`
 *  keeps the tag on one line inside a narrow table cell. */
export function PlateTag({ plate, className }: { plate: string; className?: string }) {
  return (
    <span
      dir="ltr"
      className={cn(
        'inline-block whitespace-nowrap rounded-[4px] border border-border px-2 py-0.5',
        'font-mono text-xs font-semibold text-heading',
        className,
      )}
    >
      {plate}
    </span>
  )
}
