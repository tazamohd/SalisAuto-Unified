import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { usePreferences } from '@/providers/PreferencesProvider'

export interface FilterSheetOption<T extends string> {
  value: T
  /** Already translated. */
  label: string
}

/** A single-choice list filter on a phone: one full-width button naming the
 *  current choice, and the chips in a bottom sheet. Picking one closes the
 *  sheet, so a filter is two taps and the list is back. */
export function FilterSheet<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly FilterSheetOption<T>[]
  value: T
  onChange: (value: T) => void
}) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const current = options.find((option) => option.value === value)?.label

  return (
    <>
      <Button variant="secondary" className="w-full" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="Filter" size={16} />
        {t('Filters')}
        {current ? <span className="ms-auto min-w-0 truncate text-muted">{current}</span> : null}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Filters" icon="Filter" sheet="bottom">
        <ChipGroup label={t('Filters')}>
          {options.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={option.value === value}
              className="h-11"
              onToggle={() => {
                onChange(option.value)
                setOpen(false)
              }}
            />
          ))}
        </ChipGroup>
      </Modal>
    </>
  )
}
