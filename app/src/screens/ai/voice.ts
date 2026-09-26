import { useCallback, useEffect, useRef, useState } from 'react'
import type { JobStage } from '../workshop/stages'

/** Voice commands (BLK-013 wave 2, pack AI).
 *
 *  Speech is recognised by the **browser** (the Web Speech API) — nothing on
 *  this server transcribes, and no audio is sent to it. What a phrase *does* is
 *  decided here, by a fixed grammar that maps only to things the product
 *  really does: go to a screen the signed-in role may open, open a job card,
 *  move a job card to a stage (the server's stage machine decides whether it
 *  may), find a customer. Anything else is "not understood" — never guessed.
 *
 *  Typed input goes through the same parser, so the screens work where the
 *  browser has no speech recognition, and so the grammar is testable. */

export type VoiceIntent =
  | { kind: 'navigate'; target: string }
  | { kind: 'open_job'; code: string }
  | { kind: 'advance_job'; code: string; stage: JobStage }
  | { kind: 'find_customer'; query: string }
  | { kind: 'unknown'; text: string }

/** Spoken stage names → the stage vocabulary the API speaks. */
const STAGE_WORDS: ReadonlyArray<[RegExp, JobStage]> = [
  [/^(check[- ]?in|الاستقبال)$/, 'checkin'],
  [/^(inspection|inspect|الفحص)$/, 'inspection'],
  [/^(estimate|estimation|التقدير|التسعير)$/, 'estimate'],
  [/^(repair|الإصلاح|الاصلاح)$/, 'repair'],
  [/^(qc|q c|quality( check| control)?|فحص الجودة|الجودة)$/, 'qc'],
  [/^(delivery|deliver|التسليم)$/, 'delivery'],
  [/^(invoiced|invoice|billing|الفوترة)$/, 'invoiced'],
  [/^(closed|close|الإغلاق|الاغلاق)$/, 'closed'],
]

export function stageFromWords(words: string): JobStage | null {
  const w = words.trim().toLowerCase().replace(/^(the |stage |مرحلة )/, '')
  for (const [pattern, stage] of STAGE_WORDS) if (pattern.test(w)) return stage
  return null
}

/** A spoken code ("a 3 f 8 b 2 c 1") as the comparable form ("A3F8B2C1"). */
export function normaliseCode(spoken: string): string {
  return spoken.replace(/[\s\-_.]/g, '').toUpperCase()
}

const JOB_WORD = '(?:job(?: card)?|أمر العمل|امر العمل|بطاقة العمل|المهمة)'

export function parseVoiceCommand(raw: string): VoiceIntent {
  const text = raw.trim().replace(/[.!?؟،,]+$/g, '').replace(/\s+/g, ' ')
  const lower = text.toLowerCase()
  if (!lower) return { kind: 'unknown', text }

  let m = new RegExp(`^(?:move|send|advance|انقل|حرك|أرسل)\\s+${JOB_WORD}\\s+(.+?)\\s+(?:to|إلى|الى)\\s+(.+)$`, 'i').exec(lower)
  if (m) {
    const stage = stageFromWords(m[2]!)
    if (stage) return { kind: 'advance_job', code: normaliseCode(m[1]!), stage }
    return { kind: 'unknown', text }
  }

  m = new RegExp(`^(?:open|show|افتح|اعرض)\\s+${JOB_WORD}\\s+(.+)$`, 'i').exec(lower)
  /* A job code carries a digit; "open job cards" is the screen, not a code. */
  if (m && /\d/.test(m[1]!)) return { kind: 'open_job', code: normaliseCode(m[1]!) }

  m = /^(?:find|search(?: for)?|look up|ابحث عن|ابحث)\s+(?:the\s+)?(?:customer|client|العميل|عميل)\s+(.+)$/i.exec(lower)
  if (m) return { kind: 'find_customer', query: text.slice(text.length - m[1]!.length).trim() }

  m = /^(?:go to|open|show|navigate to|take me to|اذهب إلى|اذهب الى|افتح|انتقل إلى|انتقل الى|اعرض)\s+(?:the\s+)?(.+)$/i.exec(lower)
  if (m) return { kind: 'navigate', target: m[1]!.trim() }

  return { kind: 'unknown', text }
}

/** A nav item whose label (English or its translation) matches `target`. */
export function matchNavTarget<T extends { label: string; route: string | null }>(
  target: string,
  items: readonly T[],
  translate: (s: string) => string,
): T | null {
  const want = target.trim().toLowerCase()
  if (!want) return null
  const exact = items.find(
    (i) => i.route && (i.label.toLowerCase() === want || translate(i.label).toLowerCase() === want),
  )
  if (exact) return exact
  return (
    items.find(
      (i) =>
        i.route &&
        (i.label.toLowerCase().startsWith(want) || translate(i.label).toLowerCase().startsWith(want)),
    ) ?? null
  )
}

/* ------------------------------------------------------ Web Speech API hook */

interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
}
interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  onresult: ((e: RecognitionResultEvent) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** The browser's speech recogniser, if it has one. `onFinal` receives each
 *  final phrase; nothing is sent anywhere by this hook. */
export function useSpeechRecognition(lang: string, onFinal: (phrase: string) => void) {
  const Ctor = recognitionCtor()
  const supported = Ctor !== null
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<Recognition | null>(null)
  const finalRef = useRef(onFinal)
  finalRef.current = onFinal

  const stop = useCallback(() => {
    ref.current?.stop()
  }, [])

  const start = useCallback(() => {
    if (!Ctor) return
    setError(null)
    const r = new Ctor()
    r.lang = lang
    r.interimResults = true
    r.continuous = false
    r.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) {
        const result = e.results[i]!
        const alt = result[0]
        if (!alt) continue
        if (result.isFinal) finalRef.current(alt.transcript)
        else text += alt.transcript
      }
      setInterim(text)
    }
    r.onerror = (e) => setError(e.error)
    r.onend = () => {
      setListening(false)
      setInterim('')
    }
    ref.current = r
    setListening(true)
    r.start()
  }, [Ctor, lang])

  useEffect(() => () => ref.current?.stop(), [])

  return { supported, listening, interim, error, start, stop }
}
