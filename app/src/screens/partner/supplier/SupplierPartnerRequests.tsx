import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { formatHalalas } from '@/components/ui/Money'
import { Input } from '@/components/ui/Input'
import { FilterChips } from '@/components/ui/Tabs'
import { parseHalalas } from '@/data/repository/apis-supplier-partner'
import type { SupDeliveryWindow, SupRequests } from '@/data/repository/rows-supplier-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrFilterCards, CrPanel, CrSwitchRow, useUndoToast } from '@/screens/control-room/parts'
import { fill } from '@/screens/control-room/text'
import { useSupActions, useSupRequests } from './data-supplier'
import { byFilter, SupColumns, SupPage, SupRows } from './parts-supplier'
import { useSupText } from './text-supplier'

type RequestFilter = 'all' | 'urg' | 'won'

const WINDOWS: readonly SupDeliveryWindow[] = ['two_hours', 'today', 'tomorrow']

/** «طلبات القطع» — workshops ask by VIN, the supplier prices (SUPRequests.Web).
 *
 *  The three cards filter the queue; each line's action answers it in place
 *  with Undo. «تسعير يدوي» opens the pricing drawer for the first request,
 *  and the auto-reply switches decide what the portal answers on its own. */
export function SupplierPartnerRequests() {
  const { t } = usePreferences()
  const query = useSupRequests()
  const [open, setOpen] = useState(false)
  return (
    <SupPage
      query={query}
      labels={{
        title: t('Part requests'),
        titleEn: 'Part requests',
        subtitle: t('Workshops ask by VIN and you price it · the fastest and best fit wins'),
      }}
      action={
        <Button variant="primary" onClick={() => setOpen(true)}>
          {t('Quote manually')}
        </Button>
      }
    >
      {(data) => <RequestsBody data={data} open={open} onClose={() => setOpen(false)} />}
    </SupPage>
  )
}

function RequestsBody({ data, open, onClose }: { data: SupRequests; open: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const text = useSupText()
  const say = useUndoToast()
  const { setAutoReply } = useSupActions()
  const [filter, setFilter] = useState<RequestFilter>('all')

  const cards = [
    { key: 'all' as const, label: t('Open requests'), value: data.counts.open },
    { key: 'urg' as const, label: t('Urgent'), value: data.counts.urgent, attention: true },
    { key: 'won' as const, label: t('Won today'), value: data.counts.wonToday },
  ]

  const flip = async (key: SupRequests['autoReply'][number]['key'], label: string, on: boolean) => {
    try {
      const done = await setAutoReply.mutateAsync({ key, on })
      say(`${label} · ${on ? t('Switched on') : t('Switched off')}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <>
      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />
      <SupColumns
        main={
          <CrPanel title={t('Part requests')}>
            <SupRows rows={byFilter(data.rows, filter)} empty={t('Nothing here for now.')} />
          </CrPanel>
        }
        aside={
          <>
            <CrPanel title={t('Automatic reply')}>
              {data.autoReply.map((rule) => {
                const words = text.autoReply(rule.key)
                return (
                  <CrSwitchRow
                    key={rule.key}
                    label={words.label}
                    note={words.note || undefined}
                    on={rule.on}
                    onToggle={() => void flip(rule.key, words.label, !rule.on)}
                  />
                )
              })}
            </CrPanel>
            <CrPanel title={t('How you win')}>
              <p className="m-0 text-sm leading-7 text-body">
                {t('The workshop sees the price, the delivery time and your rating. Replying within 15 minutes doubles your chances.')}
              </p>
            </CrPanel>
          </>
        }
      />
      <Drawer
        open={open}
        onClose={onClose}
        title={fill(t('Pricing · {part}'), { part: text.name(data.quoteDraft.part) })}
        width="w-[440px] max-w-full"
      >
        <QuoteForm data={data} onDone={onClose} />
      </Drawer>
    </>
  )
}

function QuoteForm({ data, onDone }: { data: SupRequests; onDone: () => void }) {
  const { t } = usePreferences()
  const text = useSupText()
  const say = useUndoToast()
  const { sendQuote } = useSupActions()
  const draft = data.quoteDraft
  const [oem, setOem] = useState(formatHalalas(draft.oemHalalas, { bare: true }))
  const [commercial, setCommercial] = useState(formatHalalas(draft.commercialHalalas, { bare: true }))
  const [delivery, setDelivery] = useState<SupDeliveryWindow>('two_hours')
  const [warranty, setWarranty] = useState(fill(t('{count} months'), { count: draft.warrantyMonths }))
  const [problem, setProblem] = useState<string | null>(null)

  const send = async () => {
    if (!parseHalalas(oem) || parseHalalas(commercial) === null) {
      setProblem(t('Write both prices as amounts, e.g. 310.00.'))
      return
    }
    if (!warranty.trim()) {
      setProblem(t('Write the warranty.'))
      return
    }
    setProblem(null)
    try {
      const done = await sendQuote.mutateAsync({ oem, commercial, delivery, warranty })
      say(t('Price sent to the workshop'), done.undo)
      onDone()
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
        {t('OEM · price')}
        <Input dir="ltr" inputMode="decimal" value={oem} onChange={(e) => setOem(e.target.value)} size="lg" />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
        {t('Commercial · price')}
        <Input dir="ltr" inputMode="decimal" value={commercial} onChange={(e) => setCommercial(e.target.value)} size="lg" />
      </label>
      <span className="text-[13px] font-semibold text-heading">{t('Delivery')}</span>
      <FilterChips
        label="Delivery"
        value={delivery}
        onChange={(id) => setDelivery(id as SupDeliveryWindow)}
        options={WINDOWS.map((w) => ({ id: w, label: text.deliveryWindow(w) }))}
      />
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
        {t('Warranty')}
        <Input value={warranty} onChange={(e) => setWarranty(e.target.value)} size="lg" />
      </label>
      {problem ? (
        <p role="alert" className="m-0 text-[13px] font-semibold text-orange-ink">
          {problem}
        </p>
      ) : null}
      <Button variant="primary" size="lg" className="w-full" onClick={() => void send()} loading={sendQuote.isPending}>
        {t('Send the price')}
      </Button>
    </div>
  )
}
