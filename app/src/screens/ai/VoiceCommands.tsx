import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { JobRow } from '../workshop/stages'
import { Pill } from '../compliance/shared'
import { AiPage } from './ai-shared'
import { VoiceConsole, useVoiceExecutor, type VoiceLogEntry } from './voice-console'

/** Voice Commands (BLK-013 wave 2, pack AI) — hands-free workshop controls.
 *
 *  Was an honest gap over five invented command groups whose toggles saved
 *  nothing. The command set is now a fixed grammar (`voice.ts`) that maps only
 *  to real actions, shown below with the job cards it acts on (`jobs`):
 *
 *  - "open job <code>" opens the job card;
 *  - "move job <code> to <stage>" asks the server to move it — the stage
 *    machine, the QC approval gate and segregation of duties decide, exactly
 *    as for a click, and a refused move is reported as refused;
 *  - "go to <screen>" and "find customer <name>" as on Voice Command Interface.
 *
 *  Recognition is the browser's own (Web Speech API); nothing on the server
 *  transcribes, and a typed command runs the same way. The design's wake-word
 *  sensitivity and per-language "Active" states are gone: nothing implements a
 *  wake word, and the language is whatever the browser recognises. */
const COMMANDS: { phrase: string; example: string; does: string }[] = [
  { phrase: 'open job <code>', example: 'open job A3F8B2C1', does: 'Opens the job card.' },
  { phrase: 'move job <code> to <stage>', example: 'move job A3F8B2C1 to repair', does: 'Moves the job card, if the stage machine allows it.' },
  { phrase: 'go to <screen>', example: 'go to appointments', does: 'Opens a screen your role can see.' },
  { phrase: 'find customer <name>', example: 'find customer Ahmed', does: 'Searches customers (Voice Command Interface shows the matches).' },
]

export function VoiceCommands() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const jobs = useCollection('jobs', { sort: 'createdAt:desc', pageSize: 50 })
  const [log, setLog] = useState<VoiceLogEntry[]>([])
  const execute = useVoiceExecutor()

  const open = ((jobs.data ?? []) as JobRow[]).filter((j) => j.stage !== 'closed')
  const columns: Column<JobRow>[] = [
    { header: 'Code', cell: (j) => j.id, code: true },
    { header: 'Vehicle', cell: (j) => j.veh },
    { header: 'Customer', cell: (j) => j.cust },
    { header: 'Stage', cell: (j) => (j.stage ? <Pill tone="neutral">{j.stage}</Pill> : <span className="text-muted">—</span>) },
  ]

  return (
    <AiPage icon="Radio" title="Voice Commands" subtitle={t('Hands-free workshop controls')}>
      <VoiceConsole
        lang={rtl ? 'ar-SA' : 'en-US'}
        execute={execute}
        log={log}
        onLog={(entry) => setLog((l) => [entry, ...l].slice(0, 20))}
      />

      <Card className="flex flex-col gap-2 p-4">
        <h2 className="text-[15px] font-semibold text-heading">{t('What you can say')}</h2>
        <ul className="flex flex-col gap-2">
          {COMMANDS.map((c) => (
            <li key={c.phrase} className="flex flex-col text-[13px]">
              <span dir="ltr" translate="no" className="font-mono text-heading">{c.phrase}</span>
              <span className="text-muted">{t(c.does)}</span>
            </li>
          ))}
        </ul>
        <p className="text-[12px] text-muted">
          {t('Arabic works too: "افتح أمر العمل …", "انقل أمر العمل … إلى الإصلاح", "اذهب إلى …", "ابحث عن العميل …".')}
        </p>
        {!can('jobcards', 'e') ? <p className="text-[12px] text-muted">{t('Your role cannot move job cards, so "move job" will be refused.')}</p> : null}
      </Card>

      <div className="flex flex-col gap-2">
        <h2 className="text-[15px] font-semibold text-heading">{t('Open job cards')}</h2>
        {jobs.isError ? (
          <Card className="p-6"><ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} /></Card>
        ) : (
          <DataTable
            caption="Open job cards"
            columns={columns}
            rows={open}
            rowKey={(j, i) => j._id ?? `${j.id}-${i}`}
            loading={jobs.isLoading}
            empty={<EmptyState icon="Wrench" title={t('No open job cards')} />}
          />
        )}
      </div>
    </AiPage>
  )
}
