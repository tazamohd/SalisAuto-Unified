import { Icon } from '@/components/ui/Icon'
import { useT } from '@/providers/PreferencesProvider'

/** A centered value-proposition section — three items, each with a lucide
 *  glyph in a tinted circle, a bold title, and a muted description.
 *
 *  Three-column grid on desktop, single-column stacked on mobile. The icon
 *  circle uses a blue-wash background matching the tint system, keeping the
 *  brand palette consistent across all public sections. `icon` is a lucide
 *  name from the registry — the design's emoji glyphs rendered differently on
 *  every platform and read as text to a screen reader. */
/* Deliberately unwired, not forgotten: this is a member of the approved public-site
 * section library (`src/screens/public/sections/`), the same library the public pages
 * are composed from. It is not composed into a page yet, so no route reaches it and
 * the release inventory lists it as an orphan screen file. Kept on purpose rather
 * than deleted, because the library is the site's approved building-block set and
 * this piece is part of it. Reviewed under BLK-010; the inventory's
 * `RETAINED_REFERENCE` list in `app/scripts/build-registry.mjs` carries the path. */

export interface ValuePropItem {
  /** lucide icon name. */
  icon: string
  title: string
  description: string
}

export function ValueProposition({ items }: { items: readonly ValuePropItem[] }) {
  const t = useT()
  return (
    <section className="px-5 py-14 md:px-10 md:py-20">
      <div className="mx-auto max-w-[1080px]">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {items.map((item) => (
            <div key={item.title} className="flex flex-col items-center text-center">
              <span
                className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-tint-blue text-salis-blue"
                aria-hidden
              >
                <Icon name={item.icon} size={26} />
              </span>
              <h2 className="mb-2 mt-0 text-[17px] font-bold text-heading">
                {t(item.title)}
              </h2>
              <p className="m-0 text-[14px] leading-[1.6] text-muted">
                {t(item.description)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
