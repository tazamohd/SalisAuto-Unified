import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** A real map, for the garage directory.
 *
 *  Leaflet over OpenStreetMap tiles — the tile host is the one `img-src`
 *  exception in the Content-Security-Policy (`security-headers.mjs`), and the
 *  only off-origin request a visitor's browser makes from the directory.
 *  Markers are CSS circles (`divIcon`) rather than Leaflet's default image
 *  pins, so nothing depends on an image path the bundler would move, and the
 *  colours are the palette's: blue for a garage, orange for the chosen one.
 *
 *  Tiles are the one part of the page that comes from outside: behind a
 *  firewall, on a plane, or on a network that blocks egress, every tile
 *  request fails and the map area would be a silent grey rectangle. Leaflet
 *  fires `tileerror` for each failure; the first one raises a translated
 *  notice over the map (pins and selection keep working — they are our own
 *  data), and a successful load clears it, so the visitor is told what they
 *  are looking at instead of guessing whether the directory is empty.
 *
 *  `MapView` in this folder is the design's *picture* of a map — percentage
 *  offsets around a centre, no tiles. It stays for the gallery; this is the
 *  one to use when a position has to be real. */
export interface GaragePin {
  id: string
  lat: number
  lng: number
  /** Tooltip — already translated by the caller. */
  label: string
}

export interface GarageMapProps {
  pins: readonly GaragePin[]
  /** Where to look when there are no pins to fit, or the visitor's position. */
  center: { lat: number; lng: number }
  zoom?: number
  selectedId?: string | null
  onSelect?: (id: string) => void
  /** The visitor's own position, drawn as a hollow ring. */
  here?: { lat: number; lng: number } | null
  className?: string
}

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'

/** OpenStreetMap's licence asks for this credit on every map. The project
 *  name is a name (`translate="no"`, which the Arabic audit honours too); the
 *  word beside it is translated, so an Arabic page credits the contributors
 *  in Arabic. Leaflet's own "Leaflet" prefix link is dropped: it is a credit
 *  Leaflet's licence does not require, in English, with an English title. */
const tileAttribution = (contributors: string) =>
  `&copy; <a href="https://www.openstreetmap.org/copyright" translate="no">OpenStreetMap</a> ${contributors}`

function pinIcon(selected: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<span class="block h-4 w-4 rounded-full border-2 border-white shadow-md ${
      selected ? 'scale-125 bg-salis-orange' : 'bg-salis-blue'
    }"></span>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  })
}

const HERE_ICON = L.divIcon({
  className: '',
  html: '<span class="block h-4 w-4 rounded-full border-[3px] border-salis-blue bg-white shadow-md"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

export function GarageMap({
  pins,
  center,
  zoom = 11,
  selectedId,
  onSelect,
  here,
  className,
}: GarageMapProps) {
  const { t, rtl } = usePreferences()
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const hereMarker = useRef<L.Marker | null>(null)
  const zoomControl = useRef<L.Control.Zoom | null>(null)
  const attribution = useRef<{ control: L.Control.Attribution; text: string } | null>(null)
  const tiles = useRef<L.TileLayer | null>(null)
  const select = useRef(onSelect)
  select.current = onSelect
  const [tileError, setTileError] = useState(false)

  // The map is created once; everything after is an update to it.
  useEffect(() => {
    if (!host.current || map.current) return
    /* Leaflet's stock zoom and attribution controls carry English titles,
     * labels and a credit link; both are added by hand below so their copy
     * goes through `t()` like the rest of the page. */
    const instance = L.map(host.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: false,
      attributionControl: false,
    })
    const layer = L.tileLayer(TILE_URL, { maxZoom: 19 }).addTo(instance)
    /* One failed tile raises the notice; one loaded tile clears it, so a
     * network that comes back recovers the map without a reload. */
    layer.on('tileerror', () => setTileError(true))
    layer.on('tileload', () => setTileError(false))
    tiles.current = layer
    markers.current = L.layerGroup().addTo(instance)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      markers.current = null
      hereMarker.current = null
      zoomControl.current = null
      attribution.current = null
      tiles.current = null
    }
    // Initial view only — later centre changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The controls' copy follows the language: rebuilt when `t` changes.
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    zoomControl.current?.remove()
    zoomControl.current = L.control
      .zoom({ zoomInTitle: t('Zoom in'), zoomOutTitle: t('Zoom out') })
      .addTo(instance)

    const text = tileAttribution(t('contributors'))
    if (attribution.current) {
      attribution.current.control.removeAttribution(attribution.current.text)
      attribution.current.control.addAttribution(text)
      attribution.current.text = text
    } else {
      const control = L.control.attribution({ prefix: false }).addTo(instance)
      control.addAttribution(text)
      attribution.current = { control, text }
    }
  }, [t])

  useEffect(() => {
    map.current?.setView([center.lat, center.lng], map.current.getZoom() < zoom ? zoom : undefined)
  }, [center.lat, center.lng, zoom])

  useEffect(() => {
    const instance = map.current
    const layer = markers.current
    if (!instance || !layer) return
    layer.clearLayers()
    for (const pin of pins) {
      const marker = L.marker([pin.lat, pin.lng], {
        icon: pinIcon(pin.id === selectedId),
        keyboard: true,
        title: pin.label,
      })
      /* A string handed to Leaflet is HTML; the label is a tenant's own
       * organization and branch names, so it goes in as text. */
      const label = document.createElement('span')
      label.textContent = pin.label
      marker.bindTooltip(label, { direction: 'top', offset: [0, -8] })
      marker.on('click', () => select.current?.(pin.id))
      marker.addTo(layer)
    }
    const selected = pins.find((pin) => pin.id === selectedId)
    if (selected) {
      instance.panTo([selected.lat, selected.lng])
    } else if (pins.length > 1) {
      instance.fitBounds(
        L.latLngBounds(pins.map((pin) => [pin.lat, pin.lng] as [number, number])),
        { padding: [32, 32], maxZoom: 14 }
      )
    } else if (pins.length === 1) {
      instance.setView([pins[0].lat, pins[0].lng], 14)
    }
  }, [pins, selectedId])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    hereMarker.current?.remove()
    hereMarker.current = null
    if (!here) return
    hereMarker.current = L.marker([here.lat, here.lng], {
      icon: HERE_ICON,
      interactive: false,
      title: t('Your location'),
    }).addTo(instance)
  }, [here, t])

  return (
    <div className={cn('relative h-[360px] w-full', className)}>
      <div
        ref={host}
        role="region"
        aria-label={t('Map of garages')}
        // Leaflet lays its panes out left-to-right; the page's direction must not
        // mirror the tiles, so the container pins itself LTR.
        dir="ltr"
        className="h-full w-full overflow-hidden rounded-xl border border-border bg-inset"
      />
      {tileError ? (
        /* The tiles are the page's one external content; when their host is
         * unreachable this says so instead of leaving a grey rectangle. */
        <div
          role="status"
          dir={rtl ? 'rtl' : 'ltr'}
          className="absolute inset-x-3 bottom-3 flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 shadow-sm"
        >
          <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange" />
          <div className="min-w-0 flex-1 text-[12px] leading-snug text-body">
            <p className="m-0 font-semibold text-heading">{t('The map could not load its tiles.')}</p>
            <p className="m-0">{t('Garage pins are shown without a map background while the tile server is unreachable.')}</p>
          </div>
          <button
            type="button"
            onClick={() => tiles.current?.redraw()}
            className="flex-shrink-0 cursor-pointer rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-salis-blue hover:border-salis-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
          >
            {t('Retry')}
          </button>
        </div>
      ) : null}
    </div>
  )
}
