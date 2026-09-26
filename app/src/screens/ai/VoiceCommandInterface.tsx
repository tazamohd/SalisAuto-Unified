import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { AiPage } from './ai-shared'
import { VoiceConsole, useVoiceExecutor, type VoiceLogEntry } from './voice-console'

/** Voice Command Interface (BLK-013 wave 2, pack AI).
 *
 *  Was an honest gap. This is the voice set-up and navigation console:
 *
 *  - which language the browser should listen for (this session only — it is
 *    not a stored setting, and the browser does the recognising);
 *  - the screens you can reach by voice: exactly the navigation your role
 *    already has, nothing more ("go to <screen>");
 *  - customer search by voice ("find customer <name>"), with the matches read
 *    from `customers`.
 *
 *  There is no "training": nothing in this product learns a voice, and the
 *  design's training panel is not shown. No audio or transcript reaches the
 *  server. */
export function VoiceCommandInterface() {
  const { t, rtl } = usePreferences()
  const { nav } = useSession()
  const [lang, setLang] = useState(rtl ? 'ar-SA' : 'en-US')
  const [log, setLog] = useState<VoiceLogEntry[]>([])
  const [customerQuery, setCustomerQuery] = useState('')
  const customers = useCollection('customers', { q: customerQuery || undefined, pageSize: 10 })
  const execute = useVoiceExecutor((query) => setCustomerQuery(query))
  const screens = nav.flatMap((g) => g.items).filter((i) => i.route)

  return (
    <AiPage icon="AudioLines" title="Voice Command Interface" subtitle={t('Voice recognition set-up and voice navigation')}>
      <Card className="flex flex-wrap items-end gap-4 p-4">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted">{t('Listen for')}</span>
          <Select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('Recognition language')}>
            <option value="ar-SA">{t('Arabic (Saudi Arabia)')}</option>
            <option value="en-US">{t('English')}</option>
          </Select>
        </label>
        <p className="max-w-xl text-[12.5px] text-muted">
          {t('For this session only. Recognition is done by your browser; nothing is trained, and nothing about voice is stored.')}
        </p>
      </Card>

      <VoiceConsole lang={lang} execute={execute} log={log} onLog={(entry) => setLog((l) => [entry, ...l].slice(0, 20))} />

      {customerQuery ? (
        <Card className="flex flex-col gap-2 p-4" data-testid="voice-customer-matches">
          <h2 className="text-[15px] font-semibold text-heading">{`${t('Customers matching')} “${customerQuery}”`}</h2>
          {customers.isError ? (
            <ErrorState description={customers.error?.message} onRetry={() => void customers.refetch()} />
          ) : customers.isLoading ? (
            <Loading inline />
          ) : (customers.data ?? []).length === 0 ? (
            <p className="text-[13px] text-muted">{t('No customer matches.')}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {(customers.data ?? []).map((c) => (
                <li key={rowId(c) ?? c.name}>
                  <Link
                    to={`/customer-detail?id=${encodeURIComponent(rowId(c) ?? c.name)}`}
                    className="text-[13px] text-salis-blue hover:underline"
                  >
                    {c.name}
                  </Link>{' '}
                  <span dir="ltr" className="text-[12px] text-muted">{c.phone}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <Card className="flex flex-col gap-2 p-4">
        <h2 className="text-[15px] font-semibold text-heading">{t('Screens you can open by voice')}</h2>
        <p className="text-[12.5px] text-muted">{t('Say "go to" and the screen’s name. The list is your role’s own navigation.')}</p>
        <ul className="flex flex-wrap gap-1.5">
          {screens.map((s) => (
            <li key={s.route!} className="rounded-full border border-border px-2.5 py-1 text-[12px] text-body">{t(s.label)}</li>
          ))}
        </ul>
      </Card>
    </AiPage>
  )
}
