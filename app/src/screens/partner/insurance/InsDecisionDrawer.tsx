import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { formatHalalas } from '@/components/ui/Money'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import type { InsClaimDetail, InsDecisionChoice } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useUndoToast } from '@/screens/control-room/parts'
import { useInsActions } from './data'
import { fill, useInsText } from './text-insurer'

const CHOICES: readonly InsDecisionChoice[] = ['approve_adjusted', 'approve_full', 'request_surveyor', 'reject']

/** «القرار · CLM-…» — the decision drawer of the claim page (INSClaim.Web: a
 *  440 px side panel). Four choices, a note to the workshop, the WhatsApp
 *  switch for the customer; sending is recorded under the signed-in name. */
export function InsDecisionDrawer({ open, onClose, detail }: { open: boolean; onClose: () => void; detail: InsClaimDetail }) {
  const { t } = usePreferences()
  const text = useInsText()
  const say = useUndoToast()
  const { sendDecision } = useInsActions()
  const [choice, setChoice] = useState<InsDecisionChoice>('approve_adjusted')
  const [note, setNote] = useState(() =>
    t('The alternative is approved for the headlamp; send a photo of the front underside so we can reconsider the radiator.'),
  )
  const [tellCustomer, setTellCustomer] = useState(true)
  const [failed, setFailed] = useState(false)

  const amounts: Record<InsDecisionChoice, string> = {
    approve_adjusted: formatHalalas(detail.summary.approvedHalalas, { bare: true }),
    approve_full: formatHalalas(detail.summary.requestedHalalas, { bare: true }),
    request_surveyor: '',
    reject: '',
  }
  const title = `${t('The decision')} · ${detail.code}`

  const send = async () => {
    setFailed(false)
    try {
      const done = await sendDecision.mutateAsync({ choice, note, tellCustomer })
      const after = formatHalalas(detail.summary.payWorkshopHalalas, { bare: true })
      say(
        tellCustomer
          ? fill(t('Decision sent to the workshop · {amount} after the deductible · customer notified'), { amount: after })
          : fill(t('Decision sent to the workshop · {amount} after the deductible'), { amount: after }),
        done.undo,
      )
      onClose()
    } catch {
      setFailed(true)
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={title} width="w-full desktop:w-[440px]">
      <div className="flex flex-col gap-3.5">
        <span className="text-[13px] font-semibold text-heading">{t('The decision')}</span>
        <ChipGroup label={t('The decision')} className="flex-wrap">
          {CHOICES.map((code) => (
            <Chip key={code} label={text.decision(code, amounts[code])} selected={choice === code} onToggle={() => setChoice(code)} />
          ))}
        </ChipGroup>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Note to the workshop')}</span>
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>

        <div className="flex min-h-[52px] items-center justify-between gap-3">
          <span className="text-sm font-semibold text-heading">{t('Tell the customer the decision on WhatsApp')}</span>
          <Toggle on={tellCustomer} onToggle={() => setTellCustomer((on) => !on)} label={t('Tell the customer the decision on WhatsApp')} />
        </div>

        <span className="text-xs leading-relaxed text-muted">{t('The decision goes to the workshop at once and is recorded under your name.')}</span>

        {failed ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {t('The decision was not sent. Try again.')}
          </p>
        ) : null}

        <Button variant="primary" size="lg" loading={sendDecision.isPending} className="w-full" onClick={() => void send()}>
          {t('Send the decision')}
        </Button>
      </div>
    </Drawer>
  )
}
