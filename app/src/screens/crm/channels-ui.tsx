import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { formatSar } from '@/components/ui/Money'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { RepositoryError } from '@/data/repository'
import type { SettingState } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas } from '@/screens/finance/money'
import { DecisionNote, Pill, type Tone } from '@/screens/compliance/shared'
import { ReportGap } from '@/screens/accounting/ReportControls'

/** Shared pieces of the CRM, loyalty and customer-channel screens (BLK-013
 *  wave 2, pack AG). Every figure these screens show is the server's — a
 *  balance summed from the ledger, a count over every logged call — so each
 *  screen reads a live-only accessor and, on a build with no API, says which
 *  endpoint it would read instead of showing a number. */

/** Integer halalas → `SAR 1,840.00`. Display only; nothing is computed here. */
export function sar(halalas: number): string {
  return formatSar(fromHalalas(halalas))
}

/** A thrown write error → the sentence to show. */
export function errorText(cause: unknown): string {
  return cause instanceof RepositoryError ? cause.message : String(cause)
}

/** The honest state on a build with no API: which endpoint the screen reads. */
export function ApiGap({ icon, title, endpoint, detail }: { icon: string; title: string; endpoint: string; detail: string }) {
  return <ReportGap icon={icon} title={title} collection={endpoint} detail={detail} />
}

/** A status pill in the brand's two hues. */
export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Pill tone={tone}>{children}</Pill>
}

/** Invalidates every query whose key starts with `prefix`. */
export function useRefresh(prefix: string): () => Promise<void> {
  const client = useQueryClient()
  return async () => {
    await client.invalidateQueries({ queryKey: [prefix] })
  }
}

/** One organization setting a figure depends on: its value when configured,
 *  otherwise the open decision it records and what is withheld until then. */
export function SettingLine({
  state,
  label,
  value,
  unsetEffect,
  children,
}: {
  state: SettingState<unknown>
  label: string
  /** The configured value, formatted. */
  value: ReactNode
  /** What does not happen while it is unset. */
  unsetEffect: string
  /** An inline editor for those who may set it. */
  children?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-heading">{t(label)}</span>
        {state.configured ? (
          <span className="text-[13px] text-body">{value}</span>
        ) : (
          <Tag tone="orange">{t('Not configured')}</Tag>
        )}
      </div>
      {state.configured ? null : <DecisionNote decision={state.decision}>{t(unsetEffect)}</DecisionNote>}
      {children}
    </div>
  )
}

/** Picks a customer the caller can see, by name or phone, from the real
 *  `customers` collection — the server's search, the server's RLS. */
export function CustomerPicker({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (customerId: string, name: string) => void
}) {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const found = useCollection('customers', { q: search.trim() || undefined, pageSize: 25 })
  const rows = (found.data ?? []) as readonly { _id?: string; name: string; phone: string }[]
  return (
    <div className="grid gap-1.5">
      <label htmlFor={`${id}-search`} className="text-[12px] font-medium text-muted">
        {t(label)}
      </label>
      <Input
        id={`${id}-search`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t('Search by name or phone')}
        aria-label={t('Search by name or phone')}
      />
      <Select
        id={id}
        value={value}
        aria-label={t(label)}
        onChange={(event) => {
          const picked = rows.find((r) => r._id === event.target.value)
          onChange(event.target.value, picked?.name ?? '')
        }}
      >
        <option value="">{found.isLoading ? t('Loading...') : t('Choose a customer')}</option>
        {rows.map((r) =>
          r._id ? (
            <option key={r._id} value={r._id}>
              {`${r.name} · ${r.phone}`}
            </option>
          ) : null,
        )}
      </Select>
    </div>
  )
}

/** `2031-01-05T10:20:00.000Z` → `2031-01-05 10:20`, pinned LTR. */
export function Stamp({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-muted">—</span>
  return (
    <span dir="ltr" className="font-mono text-[12px] text-body">
      {value.slice(0, 16).replace('T', ' ')}
    </span>
  )
}

/** Signed points, `+120` / `−40`, pinned LTR. */
export function Points({ value }: { value: number }) {
  return (
    <span dir="ltr" className={`font-mono text-[12.5px] font-semibold ${value < 0 ? 'text-salis-orange' : 'text-salis-blue'}`}>
      {value > 0 ? `+${value}` : String(value)}
    </span>
  )
}
