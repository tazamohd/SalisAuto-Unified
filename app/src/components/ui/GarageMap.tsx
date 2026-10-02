import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { cn } from '@/lib/cn'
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
  const { t } = usePreferences()
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<L.LayerGroup | null>(null)
  const hereMarker = useRef<L.Marker | null>(null)
  const zoomControl = useRef<L.Control.Zoom | null>(null)
  const attribution = useRef<{ control: L.Control.Attribution; text: string } | null>(null)
  const select = useRef(onSelect)
  select.current = onSelect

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
    L.tileLayer(TILE_URL, { maxZoom: 19 }).addTo(instance)
    markers.current = L.layerGroup().addTo(instance)
    map.current = instance
    return () => {
      instance.remove()
      map.current = null
      markers.current = null
      hereMarker.current = null
      zoomControl.current = null
      attribution.current = null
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
    <div
      ref={host}
      role="region"
      aria-label={t('Map of garages')}
      // Leaflet lays its panes out left-to-right; the page's direction must not
      // mirror the tiles, so the container pins itself LTR.
      dir="ltr"
      className={cn('h-[360px] w-full overflow-hidden rounded-xl border border-border bg-inset', className)}
    />
  )
}
