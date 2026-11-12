import { useState, type FormEvent } from 'react'
import {
  FLEET_LOGISTICS,
  FLEET_LOGISTICS_LABEL,
  FLEET_REQUEST_MAX_VEHICLES,
  FLEET_SERVICE_KINDS,
  FLEET_SERVICE_KIND_LABEL,
  type FleetLogistics,
  type FleetServiceKind,
} from '@contract'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { PartnerField } from '@/components/partner/PartnerField'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { partnerApi } from '@/data/repository/apis-partner'
import type { FleetServiceRequest, FleetVehicle, FleetWorkshop } from '@/data/repository/apis-partner-fleet'
import { usePreferences } from '@/providers/PreferencesProvider'
import { errorText, FleetBoundary, sarTextToHalalas, useFleetGrants, useFleetLoad } from './shared'

/** A new service request to a linked workshop (`FLTRequest`), and the requests
 *  already sent.
 *
 *  The request records a snapshot of each vehicle, so the workshop reads it
 *  without any access to the fleet's registry. The budget is what the sender
 *  pre-authorises the workshop to spend without coming back; the server holds
 *  it to the sender's own request limit and says so when it is over. */

interface Loaded {
  vehicles: FleetVehicle[]
  workshops: FleetWorkshop[]
  requests: FleetServiceRequest[]
}

const STATUS_TONE = { submitted: 'progress', accepted: 'done', declined: 'attention', cancelled: 'neutral' } as const
const STATUS_LABEL = { submitted: 'Sent', accepted: 'Accepted', declined: 'Declined', cancelled: 'Cancelled' } as const

function Requests({ data, reload }: { data: Loaded; reload: () => Promise<void> }) {
  const { language, t } = usePreferences()
  const toast = useToast()
  const grants = useFleetGrants()
  const vehicles = data.vehicles.filter((v) => v.status === 'active')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [workshop, setWorkshop] = useState(data.workshops[0]?.workshopOrgId ?? '')
  const [kind, setKind] = useState<FleetServiceKind>('maintenance')
  const [logistics, setLogistics] = useState<FleetLogistics>('driver')
  const [date, setDate] = useState('')
  const [notes, setNotes] = useState('')
  const [budget, setBudget] = useState('')
  const [errors, setErrors] = useState<Partial<Record<'vehicles' | 'workshop' | 'budget' | 'date', string>>>({})
  const [busy, setBusy] = useState(false)

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!partnerApi) return
    const next: typeof errors = {}
    if (picked.size === 0) next.vehicles = t('Choose at least one vehicle.')
    if (picked.size > FLEET_REQUEST_MAX_VEHICLES) next.vehicles = t('Too many vehicles for one request.')
    if (!workshop) next.workshop = t('Choose a workshop.')
    const budgetHalalas = budget.trim() === '' ? null : sarTextToHalalas(budget)
    if (budget.trim() !== '' && budgetHalalas === null) next.budget = t('Enter an amount in riyals, such as 1500 or 1500.50.')
    if (date && Number.isNaN(Date.parse(date))) next.date = t('Enter a valid date.')
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setBusy(true)
    try {
      await partnerApi.fleetCreateRequest({
        workshopOrgId: workshop,
        serviceKind: kind,
        logistics,
        vehicleIds: [...picked],
        preferredAt: date ? new Date(date).toISOString() : null,
        notes: notes.trim() || null,
        budgetHalalas,
      })
      toast.show({ title: t('Request sent') })
      setPicked(new Set())
      setNotes('')
      setBudget('')
      setDate('')
      await reload()
    } catch (cause) {
      toast.show({ title: t('The request was not sent'), description: errorText(cause, language, t), error: true })
    } finally {
      setBusy(false)
    }
  }

  async function cancel(id: string) {
    if (!partnerApi) return
    try {
      await partnerApi.fleetCancelRequest(id)
      toast.show({ title: t('Request cancelled') })
      await reload()
    } catch (cause) {
      toast.show({ title: t('Error'), description: errorText(cause, language, t), error: true })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Service request" titleEn="Service request" subtitle="Send vehicles to a linked workshop." />
      {data.workshops.length === 0 ? (
        <PartnerEmpty
          icon="Wrench"
          title={t('No linked workshop yet')}
          description={t('Ask a workshop to link with the fleet from the home page, then send it work here.')}
          action={{ label: t('Go to home'), to: '/partner' }}
        />
      ) : vehicles.length === 0 ? (
        <PartnerEmpty
          icon="Car"
          title={t('No vehicles to send')}
          description={t('Add a vehicle first.')}
          action={{ label: t('Open vehicles'), to: '/partner/fleet/vehicles' }}
        />
      ) : (
        <Card padded>
          <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-5" noValidate>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold text-heading">{t('Vehicles')}</legend>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {vehicles.map((v) => (
                  <li key={v.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2">
                      <input type="checkbox" checked={picked.has(v.id)} onChange={() => toggle(v.id)} className="h-5 w-5 accent-salis-blue" />
                      <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{v.plate}</span>
                      <span className="min-w-0 truncate text-sm text-body" dir="auto">{v.makeModel}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {errors.vehicles ? <p className="text-[13px] font-medium text-orange-ink">{errors.vehicles}</p> : null}
            </fieldset>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PartnerField label={t('Workshop')} error={errors.workshop}>
                {(p) => (
                  <Select {...p} value={workshop} onChange={(e) => setWorkshop(e.target.value)}>
                    {data.workshops.map((w) => (
                      <option key={w.workshopOrgId} value={w.workshopOrgId}>
                        {w.contracted ? `${w.name} · ${t('contract')}` : w.name}
                      </option>
                    ))}
                  </Select>
                )}
              </PartnerField>
              <PartnerField label={t('Service')}>
                {(p) => (
                  <Select {...p} value={kind} onChange={(e) => setKind(e.target.value as FleetServiceKind)}>
                    {FLEET_SERVICE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {t(FLEET_SERVICE_KIND_LABEL[k])}
                      </option>
                    ))}
                  </Select>
                )}
              </PartnerField>
              <PartnerField label={t('How the vehicle gets there')}>
                {(p) => (
                  <Select {...p} value={logistics} onChange={(e) => setLogistics(e.target.value as FleetLogistics)}>
                    {FLEET_LOGISTICS.map((l) => (
                      <option key={l} value={l}>
                        {t(FLEET_LOGISTICS_LABEL[l])}
                      </option>
                    ))}
                  </Select>
                )}
              </PartnerField>
              <PartnerField label={t('Preferred date')} error={errors.date}>
                {(p) => <Input {...p} dir="ltr" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />}
              </PartnerField>
              <PartnerField
                label={t('Spending allowed without asking again (SAR)')}
                hint={t('Optional. Held to your own request limit.')}
                error={errors.budget}
              >
                {(p) => <Input {...p} dir="ltr" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />}
              </PartnerField>
            </div>
            <PartnerField label={t('Notes for the workshop')}>
              {(p) => <Textarea {...p} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />}
            </PartnerField>
            {grants.create ? (
              <div>
                <Button type="submit" loading={busy}>
                  {t('Send request')}
                </Button>
              </div>
            ) : (
              <Alert variant="info">{t('Your role cannot send service requests.')}</Alert>
            )}
          </form>
        </Card>
      )}

      <Card padded className="flex flex-col gap-3">
        <CardHeader icon="ClipboardList" title={t('Requests sent')} />
        {data.requests.length === 0 ? (
          <p className="text-sm text-muted">{t('No requests yet.')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {data.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{r.code}</span>
                    <StatusChip tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</StatusChip>
                  </span>
                  <span className="text-sm text-body" dir="auto">
                    {r.workshopName} · {t(FLEET_SERVICE_KIND_LABEL[r.serviceKind])}
                  </span>
                  <span dir="ltr" className="font-mono text-[13px] text-muted">
                    {r.vehicles.map((v) => v.plate).join(' · ')}
                  </span>
                  {r.budgetHalalas !== null ? <Money halalas={r.budgetHalalas} className="text-[13px] text-muted" /> : null}
                  {r.responseNote ? <span className="text-[13px] text-muted" dir="auto">{r.responseNote}</span> : null}
                </span>
                {r.status === 'submitted' && grants.create ? (
                  <Button size="sm" variant="outline" onClick={() => void cancel(r.id)}>
                    {t('Cancel request')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

export function FleetRequest() {
  const load = useFleetLoad(async (api) => {
    const [{ vehicles }, workshops, requests] = await Promise.all([api.fleetVehicles(), api.fleetWorkshops(), api.fleetRequests()])
    return { vehicles, workshops, requests }
  })
  return <FleetBoundary load={load}>{(data) => <Requests data={data} reload={load.reload} />}</FleetBoundary>
}
