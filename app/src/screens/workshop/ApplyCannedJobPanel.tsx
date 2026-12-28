import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Panel } from '@/components/ui/FieldGrid'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { cannedJobLabel, fetchCannedJobLines, isPriced } from './canned-job-api'
import { lineToInput, replaceEstimateLines, type EstimateLineRow } from './api'

/** Applies a canned job's lines onto a draft, through the same full-replace
 *  `PATCH /estimates/:id` the line editor uses: the existing lines travel with
 *  it, since the route replaces the whole set rather than appending. So the
 *  screen shows this only once those lines have been read. */
export function ApplyCannedJobPanel({
  estimateRef,
  lines,
  unsavedEdits,
}: {
  estimateRef: string
  lines: readonly EstimateLineRow[]
  /** The line editor holds edits that are not saved; applying now would leave
   *  its next save to take the package off again. */
  unsavedEdits: boolean
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const cannedJobs = useCollection('cannedJobs')
  const active = ((cannedJobs.data ?? []) as readonly RowOf<'cannedJobs'>[]).filter((job) => job.active)
  const [selected, setSelected] = useState('')
  const [applying, setApplying] = useState(false)

  async function apply() {
    if (!selected) return
    /* Applying writes every line back, so a price this role was not sent would
     * be overwritten. Nobody who may edit an estimate is in that position. */
    const priced = lines.filter(isPriced)
    if (priced.length !== lines.length) {
      toast.show({ title: t('Could not apply package'), description: t('Hidden for your role'), error: true })
      return
    }
    setApplying(true)
    try {
      const { rows } = await fetchCannedJobLines(selected)
      const added = rows.filter(isPriced)
      if (added.length !== rows.length) {
        toast.show({ title: t('Could not apply package'), description: t('Hidden for your role'), error: true })
        return
      }
      await replaceEstimateLines(estimateRef, [
        ...priced.map((line) => ({ id: line.id, ...lineToInput(line) })),
        ...added.map(lineToInput),
      ])
      await client.invalidateQueries({ queryKey: ['estimate-lines', estimateRef] })
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      setSelected('')
      toast.show({ title: t('Package applied'), description: t('Estimate updated') })
    } catch (cause) {
      toast.show({ title: t('Could not apply package'), description: refusalText(cause, t, rtl), error: true })
    } finally {
      setApplying(false)
    }
  }

  return (
    <Panel icon="PackagePlus" title={t('Apply a Canned Job')}>
      {cannedJobs.isLoading ? (
        <p className="m-0 text-[13px] text-muted">{t('Loading packages...')}</p>
      ) : cannedJobs.isError ? (
        <ErrorState
          title={t('The packages could not be loaded.')}
          description={refusalText(cannedJobs.error, t, rtl)}
          onRetry={() => void cannedJobs.refetch()}
        />
      ) : active.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('No canned jobs yet. Add one from the Canned Jobs catalog.')}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            aria-label={t('Canned job')}
            className="min-w-[220px] flex-1"
          >
            <option value="">{t('Choose a package...')}</option>
            {active.map((job) => (
              <option key={job._id} value={job._id}>
                {cannedJobLabel(job, rtl)}
              </option>
            ))}
          </Select>
          <Button
            variant="outline"
            onClick={() => void apply()}
            disabled={!selected || applying || unsavedEdits}
          >
            <Icon name="Plus" size={14} />
            {applying ? t('Applying...') : t('Apply to Estimate')}
          </Button>
        </div>
      )}
      {unsavedEdits ? <p className="m-0 text-[13px] text-muted">{t('Save the lines first.')}</p> : null}
    </Panel>
  )
}
