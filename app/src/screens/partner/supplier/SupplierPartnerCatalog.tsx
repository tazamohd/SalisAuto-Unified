import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import type { SupCatalog } from '@/data/repository/rows-supplier-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrPanel, CrStatRow, useUndoToast } from '@/screens/control-room/parts'
import { fill } from '@/screens/control-room/text'
import { useSupActions, useSupCatalog } from './data-supplier'
import { byFilter, SupColumns, SupPage, SupRows } from './parts-supplier'
import { useSupText } from './text-supplier'

type CatalogFilter = 'all' | 'low' | 'out'

/** «الكتالوج والأسعار» — parts, stock and per-workshop prices (SUPCatalog.Web).
 *
 *  The cards filter the list to what is short; the short lines offer the
 *  distributor order or the back-in-stock alert. «رفع ملف Excel» reads the
 *  file and says how many prices changed — nothing is saved until the
 *  differences are reviewed, so there is nothing to undo. */
export function SupplierPartnerCatalog() {
  const { t } = usePreferences()
  const query = useSupCatalog()
  const say = useUndoToast()
  const { readPriceFile } = useSupActions()

  const upload = async () => {
    try {
      const { changed } = await readPriceFile.mutateAsync()
      say(fill(t('File read · {count} prices changed · review them before saving'), { count: changed }))
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <SupPage
      query={query}
      labels={{
        title: t('Catalogue and prices'),
        titleEn: 'Catalogue and prices',
        subtitle: t('Parts, stock and prices per workshop · bulk update from Excel'),
      }}
      action={
        <Button variant="primary" onClick={() => void upload()}>
          <Icon name="Upload" size={18} />
          {t('Upload Excel file')}
        </Button>
      }
    >
      {(data) => <CatalogBody data={data} />}
    </SupPage>
  )
}

function CatalogBody({ data }: { data: SupCatalog }) {
  const { t } = usePreferences()
  const text = useSupText()
  const [filter, setFilter] = useState<CatalogFilter>('all')

  const cards = [
    { key: 'all' as const, label: t('Catalogue items'), value: data.counts.items.toLocaleString('en-US') },
    { key: 'low' as const, label: t('Low stock'), value: data.counts.low, attention: true },
    { key: 'out' as const, label: t('Out of stock'), value: data.counts.out, attention: true },
  ]

  return (
    <>
      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />
      <SupColumns
        main={
          <CrPanel title={t('Catalogue and prices')}>
            <SupRows rows={byFilter(data.rows, filter)} empty={t('Nothing here for now.')} />
          </CrPanel>
        }
        aside={
          <>
            <CrPanel title={t('Price lists')}>
              {data.priceLists.map((list) => {
                const line = text.priceList(list)
                return <CrStatRow key={list.key} label={line.label} value={line.value} />
              })}
            </CrPanel>
            <CrPanel title={t('Bulk update')}>
              <p className="m-0 text-sm leading-7 text-body">
                {t('Upload an Excel file with part numbers, prices and quantities · we show the differences before saving.')}
              </p>
            </CrPanel>
          </>
        }
      />
    </>
  )
}
