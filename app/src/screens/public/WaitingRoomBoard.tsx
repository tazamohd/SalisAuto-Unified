/** The waiting-room board (CC-10) — the page a lobby screen opens from the
 *  link a manager made on the Reception Queue screen.
 *
 *  Read-only and unauthenticated: the token in the URL is the screen's only
 *  credential, and the server refuses a revoked one with the same answer as an
 *  unknown one, which this page renders as "not active".
 *
 *  **It shows no personal data, and cannot.** Everything on it comes from
 *  `GET /public/waiting-room/:token`, whose response is a job's code and stage
 *  and a ticket's number and status — the server parses its own answer through
 *  a strict schema, so there is no name, plate or vehicle here to hide. A
 *  customer finds their car by the job code on their job card, and their turn
 *  by the ticket number they were given at the counter.
 *
 *  It refreshes every 30 seconds and keeps the last good board on screen if a
 *  refresh fails, so a network blip does not blank a room full of people. */
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { RepositoryError, waitingRoomBoardApi, type WaitingRoomBoard as Board } from '@/data/repository'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { railLabelFor } from '@/screens/workshop/stages'

const REFRESH_MS = 30_000

/** The board's columns, in the order a car moves through them. */
const COLUMNS = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery'] as const

export function WaitingRoomBoard() {
  const { t, rtl } = usePreferences()
  const [params] = useSearchParams()
  const token = params.get('token')

  const board = useQuery<Board, RepositoryError>({
    queryKey: ['waiting-room-board', token],
    queryFn: () => waitingRoomBoardApi!.board(token as string),
    enabled: Boolean(token) && waitingRoomBoardApi !== null,
    refetchInterval: REFRESH_MS,
    retry: (attempts, error) => error.status !== 404 && attempts < 2,
  })

  if (!token) {
    return (
      <Frame>
        <EmptyState icon="Monitor" title={t('No display link')} description={t('Open the display link created on the Reception Queue screen.')} />
      </Frame>
    )
  }
  if (waitingRoomBoardApi === null) {
    return (
      <Frame>
        <EmptyState icon="Monitor" title={t('The waiting-room board needs the live API')} description={t('Job stages and ticket numbers are read from the workshop’s server.')} />
      </Frame>
    )
  }
  if (board.error?.status === 404) {
    return (
      <Frame>
        <EmptyState icon="XCircle" title={t('This display link is not active')} description={t('Ask the reception desk for a new display link.')} />
      </Frame>
    )
  }
  if (!board.data) {
    if (board.isError) {
      return (
        <Frame>
          <ErrorState title={t('Could not load the board')} description={refusalText(board.error, t, rtl)} onRetry={() => void board.refetch()} />
        </Frame>
      )
    }
    return (
      <Frame>
        <Loading label={t('Loading the board…')} />
      </Frame>
    )
  }
  return <BoardView board={board.data} stale={board.isError} />
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-6 p-6">
      <Card className="p-8">{children}</Card>
    </main>
  )
}

function BoardView({ board, stale }: { board: Board; stale: boolean }) {
  const { t, language, toggleLanguage } = usePreferences()
  const called = board.tickets.filter((ticket) => ticket.status === 'called')
  const waiting = board.tickets.filter((ticket) => ticket.status === 'waiting')
  const updated = new Intl.DateTimeFormat(language === 'ar' ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(board.generatedAt),
  )

  return (
    <main className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-3xl font-bold text-heading">{board.label}</h1>
          <p className="m-0 mt-1 text-base text-muted">
            {t('Updated')} {updated}
            {stale ? ` · ${t('Reconnecting…')}` : ''}
          </p>
        </div>
        <Button variant="outline" onClick={toggleLanguage}>
          <Icon name="Globe" size={16} aria-hidden />
          {language === 'ar' ? 'English' : 'العربية'}
        </Button>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <section aria-label={t('Now serving')} className="rounded-xl p-6 shadow-sm lg:col-span-1" style={{ background: 'var(--salis-blue)' }}>
          <h2 className="m-0 text-xl font-semibold text-white">{t('Now serving')}</h2>
          <TicketRow numbers={called.map((ticket) => ticket.ticketNumber)} empty={t('Nobody called yet')} strong />
        </section>
        <section aria-label={t('Waiting')} className="rounded-xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
          <h2 className="m-0 text-xl font-semibold text-heading">{t('Waiting')}</h2>
          <TicketRow numbers={waiting.map((ticket) => ticket.ticketNumber)} empty={t('Nobody waiting')} />
        </section>
      </div>

      <section aria-label={t('Vehicles in the workshop')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {COLUMNS.map((stage) => {
          const codes = board.jobs.filter((job) => job.stage === stage).map((job) => job.code)
          return (
            <Card key={stage} className="flex flex-col gap-3 p-4">
              <h2 className="m-0 text-lg font-semibold text-heading">{t(railLabelFor(stage))}</h2>
              {codes.length === 0 ? (
                <p className="m-0 text-base text-muted">—</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {codes.map((code) => (
                    <li key={code} dir="ltr" className="rounded-lg bg-tint-blue px-3 py-2 text-center font-mono text-xl font-semibold text-salis-blue">
                      {code}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )
        })}
      </section>
      <p className="m-0 text-center text-base text-muted">
        {t('Find your car by the job code on your job card, and your turn by your ticket number.')}
      </p>
    </main>
  )
}

function TicketRow({ numbers, empty, strong }: { numbers: readonly number[]; empty: string; strong?: boolean }) {
  if (numbers.length === 0) {
    return <p className={strong ? 'm-0 mt-3 text-lg text-white' : 'm-0 mt-3 text-lg text-muted'}>{empty}</p>
  }
  return (
    <ul className="m-0 mt-3 flex list-none flex-wrap gap-3 p-0">
      {numbers.map((n) => (
        <li
          key={n}
          dir="ltr"
          className="flex h-16 min-w-16 items-center justify-center rounded-xl px-4 font-mono text-4xl font-bold"
          style={strong ? { background: 'white', color: 'var(--salis-blue)' } : { background: 'var(--tint-blue)', color: 'var(--salis-blue)' }}
        >
          {n}
        </li>
      ))}
    </ul>
  )
}
