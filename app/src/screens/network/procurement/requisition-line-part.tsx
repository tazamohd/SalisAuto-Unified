import { useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { SearchSelectField } from '@/components/ui/form/SearchSelectField'
import { Icon } from '@/components/ui/Icon'
import { useServerSearch } from '@/data/useServerSearch'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { costHalalasOf, type Part } from '@/screens/feature/inventory/part-row'

/** What choosing a catalogue part puts on a requisition line. */
export interface PickedPart {
  partSku: string
  description: string
  /** The recorded unit cost as SAR text, or null when none is known to this
   *  role. The requester types the estimate then. */
  price: string | null
}

const pickedFrom = (part: Part): PickedPart => {
  const cost = costHalalasOf(part)
  return { partSku: part.sku, description: part.name, price: cost === null ? null : (cost / 100).toFixed(2) }
}

/** Picks a requisition line's part from the catalogue, searching on the server.
 *
 *  A line does not have to name one: a part the workshop has never stocked is
 *  typed into the description instead. Naming it is what lets the order that
 *  follows be received into stock against the right part. Nothing is drawn for
 *  a role that cannot read the catalogue. */
export function RequisitionLinePart({
  partSku,
  description,
  onPick,
  onClear,
}: {
  partSku: string | null
  description: string
  onPick: (part: PickedPart) => void
  onClear: () => void
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const id = useId()
  const [term, setTerm] = useState('')
  const mayRead = can('inventory', 'v')
  const { rows, searching } = useServerSearch('parts', term, { enabled: mayRead })
  if (!mayRead && !partSku) return null

  const found = rows.map((part) => ({ value: part.sku, label: `${part.name} · ${part.sku}` }))
  /* The chosen part stays named when the current search does not return it. */
  const options =
    partSku && !found.some((option) => option.value === partSku)
      ? [{ value: partSku, label: `${description} · ${partSku}` }, ...found]
      : found

  return (
    <div className="flex w-full items-end gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={id} className="text-[11px] text-muted">
          {t('Catalogue part (optional)')}
        </label>
        <SearchSelectField
          id={id}
          name={id}
          disabled={!mayRead}
          placeholder={t('Choose a part')}
          options={options}
          value={partSku ?? ''}
          onChange={(sku) => {
            const part = rows.find((row) => row.sku === sku)
            if (part) onPick(pickedFrom(part))
            else if (sku === '') onClear()
          }}
          onSearch={setTerm}
          searching={searching}
        />
      </div>
      {partSku ? (
        <Button variant="outline" size="sm" onClick={onClear} aria-label={t('Clear the chosen part')}>
          <Icon name="X" size={13} />
        </Button>
      ) : null}
    </div>
  )
}
