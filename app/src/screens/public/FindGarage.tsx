import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { MobileCard, MobileCardHeader, MobileCardRow, MobileList, MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { GarageMap } from '@/components/ui/GarageMap'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { publicApi, RepositoryError, type PublicGarage } from '@/data/repository'
import { cn } from '@/lib/cn'
import { STORAGE_KEYS, writeStored } from '@/lib/storage'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { useIsMobile } from '@/lib/useMediaQuery'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { SectionIntro } from './sections/SectionIntro'
import { usePageMeta } from './usePageMeta'

/** Find a garage — the first step of a car owner's journey.
 *
 *  A visitor with no account searches the registered workshops on a map,
 *  picks one, and registers with it (`CustomerRegister`). The list is
 *  `GET /public/garages`: every branch that gave itself a pin, nearest first
 *  when the visitor shares their position or picks a city. Nothing on this
 *  page needs a session, and nothing it shows is more than the shop front.
 *
 *  Why "pick a garage" at all: a customer account belongs to one workshop —
 *  that is the tenancy the whole system isolates by — so registration has to
 *  name the workshop, and a map is the honest way to let the customer choose
 *  one rather than a dropdown of ids. */

const CITIES: readonly { name: string; lat: number; lng: number }[] = [
  { name: 'Riyadh', lat: 24.7136, lng: 46.6753 },
  { name: 'Jeddah', lat: 21.4858, lng: 39.1925 },
  { name: 'Dammam', lat: 26.4207, lng: 50.0888 },
  { name: 'Makkah', lat: 21.3891, lng: 39.8579 },
  { name: 'Madinah', lat: 24.5247, lng: 39.5692 },
]

type Origin = { lat: number; lng: number; kind: 'city' | 'here' }

export function FindGarage() {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  usePageMeta({
    title: t('Find a Garage') + ' · SALIS AUTO',
    description: t('Search the workshops on SALIS AUTO, pick the one near you, and register to book online.'),
  })

  const [q, setQ] = useState('')
  const term = useDebouncedValue(q.trim(), 300)
  const [origin, setOrigin] = useState<Origin>({ ...CITIES[0], kind: 'city' })
  const [locating, setLocating] = useState(false)
  const [locationRefused, setLocationRefused] = useState(false)
  const [garages, setGarages] = useState<PublicGarage[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    if (!publicApi) return
    let cancelled = false
    setLoading(true)
    setError(null)
    publicApi
      .garages({ lat: origin.lat, lng: origin.lng, q: term || undefined })
      .then((rows) => {
        if (cancelled) return
        setGarages(rows)
        setSelected((current) => (rows.some((row) => row.branchId === current) ? current : null))
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        /* find-garage-mobile.test.tsx pins the directory's own sentence, so a
         * refusal keeps the server's words — Arabic half first when it sent
         * both (refusalMessage). */
        setError(cause instanceof RepositoryError ? refusalMessage(cause, rtl) : t('The server could not be reached.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [origin.lat, origin.lng, term, t])

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setLocationRefused(true)
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        setLocationRefused(false)
        setOrigin({ lat: position.coords.latitude, lng: position.coords.longitude, kind: 'here' })
      },
      () => {
        setLocating(false)
        setLocationRefused(true)
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    )
  }

  const pins = useMemo(
    () =>
      (garages ?? []).map((garage) => ({
        id: garage.branchId,
        lat: garage.lat,
        lng: garage.lng,
        label: `${rtl && garage.nameAr ? garage.nameAr : garage.name} · ${rtl && garage.branchNameAr ? garage.branchNameAr : garage.branchName}`,
      })),
    [garages, rtl]
  )

  const chooseGarage = (garage: PublicGarage) => {
    writeStored(
      STORAGE_KEYS.garage,
      JSON.stringify({ id: garage.garageId, name: garage.name, nameAr: garage.nameAr, branch: garage.branchName })
    )
    navigate(`/customer-register?garage=${encodeURIComponent(garage.garageId)}`)
  }

  /* The phone composition: the same search, the same city filters and the
   * same garage results, laid out as a stack of cards under a compact page
   * header. The map stays, below the results, because a garage is a place
   * and the pin is how it is found. */
  if (isMobile) {
    return (
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 py-6">
        <MobilePageHeader icon="MapPin" title="Find a Garage" subtitle={t('For car owners')} />
        <p className="m-0 text-[13px] text-muted">
          {t('Search the workshops on SALIS AUTO, pick the one near you, and register to book online.')}
        </p>

        {!publicApi ? (
          <ReadOnlyNotice
            message={t('This build has no API configured, so the directory cannot be searched. Set VITE_API_URL to find a garage.')}
          />
        ) : null}

        <div className="flex flex-col gap-2">
          <Input
            icon="Search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={t('Search by garage, branch or city')}
            aria-label={t('Search garages')}
            className="w-full"
          />
          <Button variant="subtle" className="w-full" onClick={locate} disabled={locating || !publicApi}>
            <Icon name="Locate" size={16} />
            {locating ? t('Locating...') : t('Garages near me')}
          </Button>
        </div>

        {locationRefused ? (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Icon name="Info" size={12} />
            {t('Your position was not shared. Pick a city instead.')}
          </p>
        ) : null}

        <div role="group" aria-label={t('City')} className="flex gap-2 overflow-x-auto pb-1">
          {CITIES.map((city) => {
            const active = origin.kind === 'city' && origin.lat === city.lat && origin.lng === city.lng
            return (
              <button
                key={city.name}
                type="button"
                aria-pressed={active}
                onClick={() => setOrigin({ ...city, kind: 'city' })}
                className={cn(
                  'h-9 flex-shrink-0 cursor-pointer rounded-full border px-4 font-action text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2',
                  active
                    ? 'border-salis-blue bg-salis-blue text-white'
                    : 'border-border bg-card text-body hover:border-salis-blue hover:text-salis-blue'
                )}
              >
                {t(city.name)}
              </button>
            )
          })}
        </div>

        {error ? (
          <ErrorState description={error} onRetry={() => setOrigin({ ...origin })} />
        ) : loading && !garages ? (
          <Card className="p-6">
            <Loading label="Loading garages..." />
          </Card>
        ) : garages && garages.length === 0 ? (
          <Card className="p-5">
            <EmptyState
              icon="MapPin"
              title={t('No garages listed here yet')}
              description={t('Try another city or a wider search. A workshop appears once it has pinned its branch on the map.')}
            />
          </Card>
        ) : (
          <div aria-busy={loading || undefined}>
            <MobileList>
              {(garages ?? []).map((garage) => {
              const picked = garage.branchId === selected
              return (
                <MobileCard key={garage.branchId}>
                  <MobileCardHeader
                    leading={
                      <button
                        type="button"
                        onClick={() => setSelected(garage.branchId)}
                        aria-pressed={picked}
                        className="flex min-w-0 flex-1 items-center gap-2 border-none bg-transparent p-0 text-start focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
                      >
                        <span
                          className={cn(
                            'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg',
                            picked ? 'bg-orange-tint text-orange-ink' : 'bg-blue-tint text-blue-ink'
                          )}
                        >
                          <Icon name="MapPin" size={16} />
                        </span>
                        <span className="truncate text-[13px] font-semibold text-heading">
                          {rtl && garage.nameAr ? garage.nameAr : garage.name}
                        </span>
                      </button>
                    }
                    trailing={
                      garage.distanceKm !== null ? (
                        <span dir="ltr" className="flex-shrink-0 font-mono text-xs text-muted">
                          {garage.distanceKm} km
                        </span>
                      ) : undefined
                    }
                  />
                  <MobileCardRow
                    label="Branch"
                    value={rtl && garage.branchNameAr ? garage.branchNameAr : garage.branchName}
                  />
                  {garage.city ? <MobileCardRow label="City" value={garage.city} /> : null}
                  {garage.address ? <MobileCardRow label="Address" value={garage.address} /> : null}
                  {garage.phone ? (
                    <MobileCardRow
                      label="Phone"
                      value={
                        <a
                          href={`tel:${garage.phone.replace(/\s/g, '')}`}
                          dir="ltr"
                          className="font-mono text-xs text-link no-underline hover:underline"
                        >
                          {garage.phone}
                        </a>
                      }
                    />
                  ) : null}
                  <Button size="sm" onClick={() => chooseGarage(garage)}>
                    {t('Register here')}
                    <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={14} />
                  </Button>
                </MobileCard>
              )
              })}
            </MobileList>
          </div>
        )}

        <GarageMap
          pins={pins}
          center={{ lat: origin.lat, lng: origin.lng }}
          here={origin.kind === 'here' ? { lat: origin.lat, lng: origin.lng } : null}
          selectedId={selected}
          onSelect={setSelected}
          className="h-[260px]"
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 py-10 md:px-10">
      <SectionIntro
        eyebrow={t('For car owners')}
        title={t('Find a Garage')}
        subtitle={t('Search the workshops on SALIS AUTO, pick the one near you, and register to book online.')}
      />

      {!publicApi ? (
        <ReadOnlyNotice
          message={t('This build has no API configured, so the directory cannot be searched. Set VITE_API_URL to find a garage.')}
        />
      ) : null}

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <Input
          icon="Search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder={t('Search by garage, branch or city')}
          aria-label={t('Search garages')}
          className="md:flex-1"
        />
        <Button variant="subtle" onClick={locate} disabled={locating || !publicApi}>
          <Icon name="Locate" size={16} />
          {locating ? t('Locating...') : t('Garages near me')}
        </Button>
      </div>
      {locationRefused ? (
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Icon name="Info" size={12} />
          {t('Your position was not shared. Pick a city instead.')}
        </p>
      ) : null}

      <div role="group" aria-label={t('City')} className="flex flex-wrap gap-2">
        {CITIES.map((city) => {
          const active = origin.kind === 'city' && origin.lat === city.lat && origin.lng === city.lng
          return (
            <button
              key={city.name}
              type="button"
              aria-pressed={active}
              onClick={() => setOrigin({ ...city, kind: 'city' })}
              className={cn(
                'h-9 cursor-pointer rounded-full border px-4 font-action text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2',
                active
                  ? 'border-salis-blue bg-salis-blue text-white'
                  : 'border-border bg-card text-body hover:border-salis-blue hover:text-salis-blue'
              )}
            >
              {t(city.name)}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <GarageMap
          pins={pins}
          center={{ lat: origin.lat, lng: origin.lng }}
          here={origin.kind === 'here' ? { lat: origin.lat, lng: origin.lng } : null}
          selectedId={selected}
          onSelect={setSelected}
          className="h-[320px] lg:h-[520px]"
        />

        <div className="flex flex-col gap-3">
          {error ? (
            <ErrorState description={error} onRetry={() => setOrigin({ ...origin })} />
          ) : loading && !garages ? (
            <Card className="p-6">
              <Loading label="Loading garages..." />
            </Card>
          ) : garages && garages.length === 0 ? (
            <Card className="p-5">
              <EmptyState
                icon="MapPin"
                title={t('No garages listed here yet')}
                description={t('Try another city or a wider search. A workshop appears once it has pinned its branch on the map.')}
              />
            </Card>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0 lg:max-h-[520px] lg:overflow-y-auto" aria-busy={loading || undefined}>
              {(garages ?? []).map((garage) => {
                const picked = garage.branchId === selected
                return (
                  <li key={garage.branchId}>
                    <Card
                      className={cn(
                        'flex flex-col gap-2 p-4 transition-colors',
                        picked ? 'border-salis-orange' : 'hover:border-salis-blue/[.3]'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(garage.branchId)}
                        aria-pressed={picked}
                        className="flex w-full cursor-pointer items-start gap-3 border-none bg-transparent p-0 text-start"
                      >
                        <span
                          className={cn(
                            'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl',
                            picked ? 'bg-tint-orange text-salis-orange' : 'bg-tint-blue text-salis-blue'
                          )}
                        >
                          <Icon name="MapPin" size={18} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold text-heading">
                            {rtl && garage.nameAr ? garage.nameAr : garage.name}
                          </span>
                          <span className="block text-xs text-muted">
                            {rtl && garage.branchNameAr ? garage.branchNameAr : garage.branchName}
                            {garage.city ? ` · ${garage.city}` : ''}
                          </span>
                          {garage.address ? (
                            <span className="mt-1 block text-xs text-body">{garage.address}</span>
                          ) : null}
                        </span>
                        {garage.distanceKm !== null ? (
                          <span dir="ltr" className="flex-shrink-0 font-mono text-xs text-muted">
                            {garage.distanceKm} km
                          </span>
                        ) : null}
                      </button>
                      <div className="flex flex-wrap items-center gap-2">
                        {garage.phone ? (
                          <a
                            href={`tel:${garage.phone.replace(/\s/g, '')}`}
                            dir="ltr"
                            className="inline-flex items-center gap-1.5 font-mono text-xs text-body no-underline hover:text-salis-blue"
                          >
                            <Icon name="Phone" size={12} />
                            {garage.phone}
                          </a>
                        ) : null}
                        <span className="flex-1" />
                        <Button size="sm" onClick={() => chooseGarage(garage)}>
                          {t('Register here')}
                          <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={14} />
                        </Button>
                      </div>
                    </Card>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
