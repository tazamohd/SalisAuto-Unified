import { useId, useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isOwnWorkScope } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Select } from '@/components/ui/Select'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import { opsApi, type BayBoardEntry } from '../workshop-ops/ops-api'
import { useBayBoard } from '../workshop-ops/useWorkshopOps'
import { isRefusal, transitionFailureMessage } from './api'
import type { JobRow } from './stages'

/** FIX-004 · the service bay, chosen at the counter.
 *
 *  `PUT /jobs/:id/bay` is the one writer of `job_cards.bay_id` (the bay board
 *  uses it too), gated on `jobcards:e` and refused to a technician. The server owns every rule — the card
 *  must be on the workshop floor, the bay in service and not holding another
 *  live card — and its refusal is shown in its own words; nothing here
 *  re-decides them. The choice is written when the button is pressed, not
 *  kept in the check-in draft, so it is on the card (and on the bay board)
 *  whether or not check-in is completed in this visit.
 *
 *  Which bay the card holds is read from `GET /workshop/bays/board`, which
 *  derives occupancy from `job_cards.bay_id` — the same answer the bay board
 *  gives, so the two screens cannot disagree. */
export function CheckInBayControl({ job }: { job: JobRow }) {
  const { t, language } = usePreferences()
  const { can, roleMeta } = useSession()
  const client = useQueryClient()
  const pickId = useId()
  const board = useBayBoard()
  const [picked, setPicked] = useState('')
  const [failure, setFailure] = useState<{ message: string; refused: boolean } | null>(null)
  const [done, setDone] = useState<'Car moved into the bay' | 'Car taken out of the bay' | null>(null)

  const jobRef = job._id ?? job.id
  const allowed = opsApi !== null && can('jobcards', 'e') && !isOwnWorkScope(roleMeta.scope)

  const move = useMutation({
    mutationFn: (bayId: string | null) => opsApi!.assignBay(jobRef, bayId),
    onSuccess: async (_row, bayId) => {
      setFailure(null)
      setPicked('')
      setDone(bayId ? 'Car moved into the bay' : 'Car taken out of the bay')
      await Promise.all([
        client.invalidateQueries({ queryKey: ['workshop-ops'] }),
        client.invalidateQueries({ queryKey: queryKeys.all('jobs') }),
      ])
    },
    onError: (cause: unknown) => {
      setDone(null)
      setFailure({
        message: transitionFailureMessage(cause, t('The bay could not be assigned.')),
        refused: isRefusal(cause),
      })
    },
  })

  if (!allowed) return null
  if (board.isLoading) return <Loading inline label="Loading bays..." />

  const label = (bay: BayBoardEntry) => {
    const name = language === 'ar' && bay.nameAr ? bay.nameAr : bay.name
    return `${bay.code} · ${name}`
  }
  const bays = board.data?.bays ?? []
  const holding = bays.find((bay) => bay.job && (bay.job.id === job._id || bay.job.code === job.id)) ?? null
  /* Only a bay the server would accept: in service and known to be free. A bay
   * whose occupancy this reader cannot see (`unknown`) is not offered as free. */
  const free = bays.filter((bay) => bay.status === 'active' && bay.occupancy === 'free')

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-inset p-4">
      <div className="flex items-center gap-1.5">
        <Icon name="LayoutGrid" size={16} className="text-blue-ink" />
        <h3 className="m-0 text-sm font-bold text-heading">{t('Service bay')}</h3>
      </div>

      {board.isError ? (
        <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-orange-ink">
          <Icon name="CloudOff" size={14} />
          {t('The bays could not be loaded.')}
        </p>
      ) : (
        <>
          <p className="m-0 text-xs text-muted">
            {holding ? `${t('In bay now')}: ${label(holding)}` : t('No bay')}
          </p>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={pickId} className="text-xs font-semibold text-heading">
              {t(holding ? 'Move to another bay' : 'Choose a bay')}
            </label>
            <Select
              id={pickId}
              size="md"
              value={picked}
              onChange={(event) => {
                setPicked(event.target.value)
                setDone(null)
              }}
              disabled={free.length === 0}
            >
              <option value="">{t('Choose a bay')}</option>
              {free.map((bay) => (
                <option key={bay.id} value={bay.id}>
                  {label(bay)}
                </option>
              ))}
            </Select>
            {free.length === 0 ? (
              <span className="text-xs text-muted">
                {t('No free bay right now. Check-in can still go ahead; move the car into a bay later from the bay board.')}{' '}
                <Link to="/service-bay-dashboard" className="font-semibold text-blue-ink">
                  {t('Bay board')}
                </Link>
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Secondary: the screen's one primary is completing check-in. */}
            <Button
              size="sm"
              variant="secondary"
              disabled={!picked || move.isPending}
              onClick={() => move.mutate(picked)}
            >
              <Icon name="ArrowRightLeft" size={14} />
              {t(move.isPending ? 'Moving...' : 'Move Car Into Bay')}
            </Button>
            {holding ? (
              <Button
                size="sm"
                variant="outline"
                disabled={move.isPending}
                onClick={() => move.mutate(null)}
              >
                <Icon name="LogOut" size={14} />
                {t('Take out of the bay')}
              </Button>
            ) : null}
          </div>
        </>
      )}

      {done ? (
        <p role="status" className="m-0 flex items-start gap-1.5 text-xs text-blue-ink">
          <Icon name="CheckCircle" size={14} />
          {t(done)}
        </p>
      ) : null}

      {failure ? (
        <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-orange-ink">
          <Icon name={failure.refused ? 'ShieldAlert' : 'CloudOff'} size={14} />
          {failure.message}
        </p>
      ) : null}
    </div>
  )
}
