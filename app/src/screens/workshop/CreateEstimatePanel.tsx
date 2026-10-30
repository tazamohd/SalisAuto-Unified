import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Panel } from '@/components/ui/FieldGrid'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError } from '@/data/repository'
import { queryKeys, useCollection, useCreate, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fetchCannedJobLines } from './canned-job-api'
import type { JobRow } from './stages'

type Line = { description: string; kind: 'part' | 'labour'; qty: number; unitPriceHalalas: number; partSku?: string; descriptionAr?: string }

/** Opens the estimate for a job card that has none (workshop flow, phase 3).
 *
 *  An estimate needs at least one line, and the findings an advisor releases
 *  onto it later need it to exist, so the first line comes from here: one of
 *  the shop's own canned jobs, or a single line typed at the counter. The
 *  customer and vehicle are the card's — the server takes them from it — and
 *  every figure on the estimate is the server's sum. */
export function CreateEstimatePanel({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const create = useCreate('estimates')
  const cannedJobs = useCollection('cannedJobs')
  const active = ((cannedJobs.data ?? []) as readonly RowOf<'cannedJobs'>[]).filter((row) => row.active)

  const [cannedJobId, setCannedJobId] = useState('')
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState<'part' | 'labour'>('labour')
  const [qty, setQty] = useState('1')
  const [price, setPrice] = useState('')
  const [saving, setSaving] = useState(false)

  const typedPriceHalalas = /^\d+(\.\d{1,2})?$/.test(price.trim()) ? Math.round(Number(price.trim()) * 100) : null
  const typedQty = /^\d+(\.\d{1,3})?$/.test(qty.trim()) ? Number(qty.trim()) : null
  const typedReady = description.trim().length > 0 && typedPriceHalalas !== null && typedQty !== null && typedQty > 0
  const ready = Boolean(cannedJobId) || typedReady

  async function submit() {
    if (!ready) return
    setSaving(true)
    try {
      let lines: Line[]
      if (cannedJobId) {
        const { rows } = await fetchCannedJobLines(cannedJobId)
        lines = rows.map((row) => ({
          description: row.description,
          descriptionAr: row.descriptionAr ?? undefined,
          kind: row.kind === 'labour' ? 'labour' : 'part',
          qty: row.qty,
          unitPriceHalalas: row.unitPriceHalalas,
          partSku: row.partSku ?? undefined,
        }))
      } else {
        lines = [{ description: description.trim(), kind, qty: typedQty as number, unitPriceHalalas: typedPriceHalalas as number }]
      }
      await create.mutateAsync({
        input: {
          jobCardId: job._id ?? job.id,
          customerName: job.cust,
          vehicleLabel: job.veh,
          lines,
        } as unknown as Partial<RowOf<'estimates'>>,
      })
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      toast.show({ title: t('Estimate created'), description: job.id })
    } catch (cause) {
      toast.show({
        title: t('Could not create the estimate'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel icon="FilePlus" title={t('Create the estimate')}>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-[13px] text-muted">
          {t('Start from one of the shop’s packages, or the first line of work. Findings released from the inspection are added to it after.')}
        </p>
        <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
          {t('Package')}
          <Select value={cannedJobId} onChange={(e) => setCannedJobId(e.target.value)}>
            <option value="">{t('No package — type the first line below')}</option>
            {active.map((row) => (
              <option key={row._id} value={row._id}>
                {row.name} · SAR {(row.priceHalalas / 100).toFixed(2)}
              </option>
            ))}
          </Select>
        </label>
        {cannedJobId ? null : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr]">
            <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
              {t('Description')}
              <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
            </label>
            <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
              {t('Type')}
              <Select value={kind} onChange={(e) => setKind(e.target.value === 'part' ? 'part' : 'labour')}>
                <option value="labour">{t('Labor')}</option>
                <option value="part">{t('Part')}</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
              {t('Quantity')}
              <Input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" dir="ltr" />
            </label>
            <label className="flex flex-col gap-1 text-[12.5px] font-medium text-heading">
              {t('Unit price (SAR, before VAT)')}
              <Input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" dir="ltr" />
            </label>
          </div>
        )}
        <div className="flex justify-end">
          <Button onClick={() => void submit()} disabled={!ready || saving}>
            <Icon name="Plus" size={14} />
            {saving ? t('Saving...') : t('Create estimate')}
          </Button>
        </div>
      </div>
    </Panel>
  )
}
