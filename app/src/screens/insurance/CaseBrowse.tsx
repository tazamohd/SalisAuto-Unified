import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { can } from '@/data/rbac'
import { useCollection, useCreate } from '@/data/useCollection'
import {
  isLive,
  type InsuranceIncidentRow,
  type InsuranceProviderRow,
} from '@/data/repository'
import { StatusPill } from './bits'
import { insuranceEn } from './en-labels'

/** NS7 browse surfaces the claim workspace tabs read: the incident log a claim
 *  is filed against, and the provider register (insurers, Najm, Taqdeer and
 *  the other handoff partners). Incidents are writable on `insurance:c`;
 *  providers are a read-only register — LIVE readiness is a server rule, not a
 *  form field the client can claim.
 */

const INCIDENT_TYPES = [
  'collision',
  'theft',
  'vandalism',
  'fire',
  'flood',
  'glass',
  'animal',
  'debris',
  'breakdown',
  'property_damage',
  'other',
] as const

const FAULT_STATUSES = ['own_fault', 'no_fault', 'shared', 'disputed', 'unknown'] as const

const REPORT_SOURCES = ['manual', 'najm', 'moroor', 'insurer', 'garage'] as const

// ── Incidents ────────────────────────────────────────────────────────────────

export function IncidentsPanel() {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const incidents = useCollection('insuranceIncidents')
  const create = useCreate('insuranceIncidents')
  const [open, setOpen] = useState(false)

  const [occurredAt, setOccurredAt] = useState('')
  const [incidentType, setIncidentType] = useState<string>('collision')
  const [faultStatus, setFaultStatus] = useState<string>('unknown')
  const [reportSource, setReportSource] = useState<string>('manual')
  const [location, setLocation] = useState('')
  const [city, setCity] = useState('')
  const [description, setDescription] = useState('')
  const [reportReference, setReportReference] = useState('')

  const mayCreate = can('insurance', 'c', role)
  const descriptionValid = description.trim().length > 0
  const occurredValid = occurredAt.length > 0
  const valid = descriptionValid && occurredValid

  if (!isLive) {
    return (
      <NotAvailable
        title="Incidents"
        reason="Insurance records are kept on the workshop's server, which this build is not connected to."
      />
    )
  }

  if (incidents.isLoading) return <Loading label="Loading incidents..." />
  if (incidents.isError) {
    return (
      <ErrorState
        description={incidents.error?.message}
        onRetry={() => void incidents.refetch()}
      />
    )
  }

  const rows = (incidents.data ?? []) as readonly InsuranceIncidentRow[]
  const columns: readonly Column<InsuranceIncidentRow>[] = [
    { header: 'Incident', code: true, cell: (r) => r.incidentNumber },
    {
      header: 'Occurred',
      code: true,
      cell: (r) => <span dir="ltr">{r.occurredAt.slice(0, 10)}</span>,
    },
    { header: 'Type', cell: (r) => t(insuranceEn(r.incidentType)) },
    { header: 'Fault', cell: (r) => t(insuranceEn(r.faultStatus)) },
    {
      header: 'Location',
      cell: (r) => [r.city, r.location].filter(Boolean).join(' · ') || '—',
    },
    {
      header: 'Report',
      cell: (r) => (
        <span>
          {t(insuranceEn(r.reportSource))}
          {r.reportReference ? <span className="text-muted"> · {r.reportReference}</span> : null}
        </span>
      ),
    },
    {
      header: 'Description',
      cell: (r) => (
        <span className="line-clamp-2 max-w-[220px] text-[12px]">{r.description}</span>
      ),
    },
  ]

  async function submit() {
    if (!valid || !mayCreate) return
    try {
      const row = await create.mutateAsync({
        input: {
          occurredAt: new Date(occurredAt).toISOString(),
          incidentType,
          faultStatus,
          reportSource,
          location: location.trim() || undefined,
          city: city.trim() || undefined,
          description: description.trim(),
          reportReference: reportReference.trim() || undefined,
        } as Partial<InsuranceIncidentRow>,
      })
      toast.show({ title: t('Incident recorded'), description: row.incidentNumber })
      setOpen(false)
      setOccurredAt('')
      setLocation('')
      setCity('')
      setDescription('')
      setReportReference('')
    } catch (cause) {
      toast.show({
        title: t('Could not record the incident'),
        description:
          cause instanceof Error && cause.message
            ? cause.message
            : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-muted">
          {t('Incidents a claim can be filed against. The server assigns the incident number.')}
        </p>
        <Button
          size="sm"
          onClick={() => setOpen((v) => !v)}
          disabled={!mayCreate}
          title={mayCreate ? undefined : t('Your role cannot file claims')}
        >
          <Icon name={open ? 'X' : 'Plus'} size={14} />
          {t(open ? 'Close' : 'Record incident')}
        </Button>
      </div>

      {open ? (
        <Card className="flex flex-col gap-3 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="inc-occurred"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('Occurred at')}
              </label>
              <Input
                id="inc-occurred"
                type="datetime-local"
                inputSize="md"
                dir="ltr"
                value={occurredAt}
                disabled={create.isPending}
                onChange={(e) => setOccurredAt(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="inc-type"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('Incident type')}
              </label>
              <Select
                id="inc-type"
                value={incidentType}
                disabled={create.isPending}
                onChange={(e) => setIncidentType(e.target.value)}
                aria-label={t('Incident type')}
                className="h-11 w-full bg-inset px-3.5 text-sm"
              >
                {INCIDENT_TYPES.map((v) => (
                  <option key={v} value={v}>
                    {t(insuranceEn(v))}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="inc-fault"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('Fault')}
              </label>
              <Select
                id="inc-fault"
                value={faultStatus}
                disabled={create.isPending}
                onChange={(e) => setFaultStatus(e.target.value)}
                aria-label={t('Fault')}
                className="h-11 w-full bg-inset px-3.5 text-sm"
              >
                {FAULT_STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {t(insuranceEn(v))}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="inc-source"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('Report source')}
              </label>
              <Select
                id="inc-source"
                value={reportSource}
                disabled={create.isPending}
                onChange={(e) => setReportSource(e.target.value)}
                aria-label={t('Report source')}
                className="h-11 w-full bg-inset px-3.5 text-sm"
              >
                {REPORT_SOURCES.map((v) => (
                  <option key={v} value={v}>
                    {t(v)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="inc-city"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('City')}
              </label>
              <Input
                id="inc-city"
                inputSize="md"
                value={city}
                disabled={create.isPending}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="inc-location"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('Location')}
              </label>
              <Input
                id="inc-location"
                inputSize="md"
                value={location}
                disabled={create.isPending}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label
                htmlFor="inc-ref"
                className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
              >
                {t('Report reference (optional)')}
              </label>
              <Input
                id="inc-ref"
                inputSize="md"
                value={reportReference}
                disabled={create.isPending}
                onChange={(e) => setReportReference(e.target.value)}
                placeholder={t('Police or Najm reference')}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="inc-desc"
              className="text-xs font-semibold uppercase tracking-[.04em] text-muted"
            >
              {t('Description')}
            </label>
            <Textarea
              id="inc-desc"
              rows={3}
              value={description}
              disabled={create.isPending}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('What happened')}
            />
          </div>
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => void submit()}
              disabled={!valid || create.isPending || !mayCreate}
            >
              <Icon name="Check" size={13} />
              {t(create.isPending ? 'Saving...' : 'Record incident')}
            </Button>
          </div>
        </Card>
      ) : null}

      <DataTable
        caption="Insurance incidents"
        columns={columns}
        rows={rows}
        rowKey={(r, i) => r._id ?? `${r.incidentNumber}-${i}`}
        empty={
          <EmptyState
            icon="AlertTriangle"
            title={t('No incidents yet')}
            description={t('Recorded incidents appear here. A claim can reference one when it is filed.')}
          />
        }
        mobileCard={(r) => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-bold text-heading" dir="ltr">
                {r.incidentNumber}
              </span>
              <span className="text-xs text-muted" dir="ltr">
                {r.occurredAt.slice(0, 10)}
              </span>
            </div>
            <span className="text-[12px] font-semibold text-heading">
              {t(insuranceEn(r.incidentType))}
            </span>
            <span className="text-xs text-muted">
              {t(insuranceEn(r.faultStatus))}
              {r.city ? ` · ${r.city}` : ''}
            </span>
            <span className="line-clamp-2 text-[12px] text-body">{r.description}</span>
          </div>
        )}
      />
    </div>
  )
}

// ── Providers ────────────────────────────────────────────────────────────────

export function ProvidersPanel() {
  const { t } = usePreferences()
  const providers = useCollection('insuranceProviders')

  if (!isLive) {
    return (
      <NotAvailable
        title="Providers"
        reason="Insurance records are kept on the workshop's server, which this build is not connected to."
      />
    )
  }

  if (providers.isLoading) return <Loading label="Loading providers..." />
  if (providers.isError) {
    return (
      <ErrorState
        description={providers.error?.message}
        onRetry={() => void providers.refetch()}
      />
    )
  }

  const rows = (providers.data ?? []) as readonly InsuranceProviderRow[]
  const columns: readonly Column<InsuranceProviderRow>[] = [
    { header: 'Code', code: true, cell: (r) => r.code },
    { header: 'Name', cell: (r) => r.name },
    { header: 'Category', cell: (r) => t(insuranceEn(r.category)) },
    {
      header: 'Delivery',
      cell: (r) => (
        <span className="font-mono text-[12px]" dir="ltr">
          {r.deliveryMode}
        </span>
      ),
    },
    { header: 'Readiness', cell: (r) => <StatusPill value={r.readiness} /> },
    {
      header: 'Official URL',
      cell: (r) =>
        r.officialUrl ? (
          <span className="font-mono text-xs text-muted" dir="ltr">
            {r.officialUrl}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'Blocker',
      cell: (r) =>
        r.activationBlocker ? (
          <span className="text-[12px] text-salis-orange">{r.activationBlocker}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12px] text-muted">
        {t(
          'How work is handed over (delivery) and how verified the connection is (readiness) are separate. LIVE needs an official URL and an evidence date on the server.',
        )}
      </p>
      <DataTable
        caption="Insurance providers"
        columns={columns}
        rows={rows}
        rowKey={(r, i) => r._id ?? `${r.code}-${i}`}
        empty={
          <EmptyState
            icon="Building2"
            title={t('No providers yet')}
            description={t('Insurers, Najm, Taqdeer and other handoff partners appear here once the register is loaded.')}
          />
        }
        mobileCard={(r) => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[13px] font-bold text-heading" dir="ltr">
                {r.code}
              </span>
              <StatusPill value={r.readiness} />
            </div>
            <span className="text-[13px] font-semibold text-heading">{r.name}</span>
            <span className="text-xs text-muted">
              {t(insuranceEn(r.category))} ·{' '}
              <span className="font-mono" dir="ltr">
                {r.deliveryMode}
              </span>
            </span>
            {r.activationBlocker ? (
              <span className="text-xs text-salis-orange">{r.activationBlocker}</span>
            ) : null}
          </div>
        )}
      />
    </div>
  )
}
