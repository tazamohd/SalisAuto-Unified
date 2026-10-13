import { cn } from '@/lib/cn'
import { vehicleBrandById, type VehicleBrand } from '@/data/vehicle-catalog'

/** A vehicle brand's mark, in one colour, beside its name in a picker.
 *
 *  The mark is the `simple-icons` path for the brand when that library carries
 *  one, drawn in `currentColor` so it follows the text — never the maker's own
 *  red or green, which the palette forbids anyway. A brand with no mark gets a
 *  lettermark: its monogram in a rounded tile. Both are `aria-hidden`; the
 *  name next to the mark is the accessible text, and a decorative glyph that
 *  repeated it would be read twice. */
export function BrandMark({
  brand,
  size = 20,
  className,
}: {
  brand: VehicleBrand | string | undefined
  size?: number
  className?: string
}) {
  const entry = typeof brand === 'string' ? vehicleBrandById(brand) : brand
  if (!entry) return null
  if (entry.icon) {
    return (
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        width={size}
        height={size}
        className={cn('flex-shrink-0 fill-current', className)}
      >
        <path d={entry.icon.path} />
      </svg>
    )
  }
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.42)) }}
      className={cn(
        'inline-flex flex-shrink-0 select-none items-center justify-center rounded bg-inset font-mono font-bold leading-none text-heading ring-1 ring-inset ring-border',
        className
      )}
    >
      {entry.monogram}
    </span>
  )
}
