import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { transitionJob } from '../workshop/api'
import { matchNavTarget, parseVoiceCommand, useSpeechRecognition, type VoiceIntent } from './voice'

/** The shared voice console: the microphone (the browser's own recogniser),
 *  a typed fallback, and the executor that turns a parsed phrase into one of
 *  the few real actions the grammar allows. Each attempt is listed with what
 *  was done — in this session only; nothing about voice is stored. */

export interface VoiceLogEntry {
  heard: string
  outcome: string
  ok: boolean
}

export function useVoiceExecutor(onFindCustomer?: (query: string) => void) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const client = useQueryClient()
  const { nav, can, canScreen } = useSession()
  const items = nav.flatMap((g) => g.items)

  return async (intent: VoiceIntent): Promise<{ ok: boolean; outcome: string }> => {
    switch (intent.kind) {
      case 'navigate': {
        const target = matchNavTarget(intent.target, items, t)
        if (!target?.route) return { ok: false, outcome: t('No screen you can open matches that name.') }
        navigate(target.route)
        return { ok: true, outcome: `${t('Opened')} ${t(target.label)}` }
      }
      case 'open_job': {
        if (!canScreen('JobCardDetail')) return { ok: false, outcome: t('Your role cannot open job cards.') }
        navigate(`/job-card-detail?id=${encodeURIComponent(intent.code)}`)
        return { ok: true, outcome: `${t('Opened job card')} ${intent.code}` }
      }
      case 'advance_job': {
        const needs = intent.stage === 'delivery' ? 'a' : 'e'
        if (!can('jobcards', needs)) return { ok: false, outcome: t('Your role cannot move job cards.') }
        try {
          await transitionJob(intent.code, intent.stage)
          await client.invalidateQueries({ queryKey: ['jobs'] })
          return { ok: true, outcome: `${t('Moved job card')} ${intent.code} → ${intent.stage}` }
        } catch (cause) {
          return { ok: false, outcome: cause instanceof Error ? cause.message : String(cause) }
        }
      }
      case 'find_customer': {
        if (!can('customers', 'v')) return { ok: false, outcome: t('Your role cannot search customers.') }
        onFindCustomer?.(intent.query)
        return { ok: true, outcome: `${t('Searching customers for')} “${intent.query}”` }
      }
      default:
        return { ok: false, outcome: t('Not understood. Nothing was done.') }
    }
  }
}

export function VoiceConsole({
  lang,
  execute,
  log,
  onLog,
}: {
  lang: string
  execute: (intent: VoiceIntent) => Promise<{ ok: boolean; outcome: string }>
  log: readonly VoiceLogEntry[]
  onLog: (entry: VoiceLogEntry) => void
}) {
  const { t } = usePreferences()
  const [typed, setTyped] = useState('')

  const run = async (phrase: string) => {
    const heard = phrase.trim()
    if (!heard) return
    const result = await execute(parseVoiceCommand(heard))
    onLog({ heard, ...result })
  }
  const speech = useSpeechRecognition(lang, (phrase) => void run(phrase))

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        {speech.supported ? (
          <Button
            onClick={() => (speech.listening ? speech.stop() : speech.start())}
            aria-pressed={speech.listening}
            aria-label={speech.listening ? t('Stop listening') : t('Start listening')}
          >
            <Icon name={speech.listening ? 'MicOff' : 'Mic'} size={16} />
            {speech.listening ? t('Listening...') : t('Speak a command')}
          </Button>
        ) : (
          <p className="text-[12.5px] text-muted">
            {t('This browser has no speech recognition. Type a command instead — it runs exactly the same way.')}
          </p>
        )}
        {speech.interim ? <span className="text-[13px] italic text-muted" dir="auto">{speech.interim}</span> : null}
        {speech.error ? <span role="alert" className="text-[12.5px] text-salis-orange">{`${t('Microphone error:')} ${speech.error}`}</span> : null}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void run(typed)
          setTyped('')
        }}
        className="flex gap-2"
      >
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={t('Or type a command, e.g. "open job A3F8B2C1"')}
          aria-label={t('Command')}
          className="flex-1"
          inputSize="md"
        />
        <Button type="submit" variant="subtle" disabled={!typed.trim()}>
          {t('Run')}
        </Button>
      </form>
      <p className="text-[11.5px] text-muted">
        {t('Speech is recognised by your browser (some browsers use their vendor’s online service). This server never receives audio and stores nothing about voice.')}
      </p>
      {log.length > 0 ? (
        <ul className="flex flex-col gap-1.5" aria-live="polite" data-testid="voice-log">
          {log.map((entry, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-[13px]">
              <Icon name={entry.ok ? 'CheckCircle2' : 'XCircle'} size={14} className={entry.ok ? 'text-salis-blue' : 'text-salis-orange'} />
              <span className="font-medium text-heading" dir="auto">“{entry.heard}”</span>
              <span className="text-muted">{entry.outcome}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  )
}
