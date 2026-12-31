import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useWholeCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { TrainingAttendance, TrainingSessionRow } from '@contract'
import { rowId } from '../registry/writes'
import { ConnectApi } from './bits'
import { ATTENDANCE_LABEL, Labelled, SESSION_STATUS, useReport } from './certification-parts'
import {
  useBookSeat,
  useCreateSession,
  useRecordAttendance,
  useRemoveBooking,
  useTrainingSessions,
  useUpdateSession,
} from './certifications-api'
import { sessionTime, zonedToIso } from './session-time'

/** The sessions part of the Training screen: when and where a course sits, who
 *  is booked, and who came. */
export function TrainingSessions() {
  const { t } = usePreferences()
  const { can } = useSession()
  const sessions = useTrainingSessions()
  const [adding, setAdding] = useState(false)

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={t('Training sessions')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 font-display text-lg font-black text-heading">{t('Training sessions')}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/certifications" className="text-sm font-semibold text-link">
            {t('Certificates')}
          </Link>
          {isLive && can('hr', 'c') ? (
            <Button onClick={() => setAdding(true)}>
              <Icon name="Plus" size={16} />
              {t('Schedule session')}
            </Button>
          ) : null}
        </div>
      </div>
      {!isLive ? (
        <ConnectApi
          icon="CalendarClock"
          title="No sessions to show"
          description="Training sessions are read from the API. None is shown rather than an invented one."
          collection="training/sessions"
        />
      ) : sessions.isError ? (
        <ErrorState description={sessions.error.message} onRetry={() => void sessions.refetch()} />
      ) : sessions.isLoading ? (
        <Loading label="Loading sessions..." />
      ) : (sessions.data?.rows ?? []).length === 0 ? (
        <Card padded>
          <EmptyState icon="CalendarClock" title={t('No sessions scheduled')} />
        </Card>
      ) : (
        (sessions.data?.rows ?? []).map((session) => <SessionCard key={session._id} session={session} />)
      )}
      {adding ? <SessionModal onClose={() => setAdding(false)} /> : null}
    </section>
  )
}

function SessionCard({ session }: { session: TrainingSessionRow }) {
  const { t, rtl, language } = usePreferences()
  const { can } = useSession()
  const zone = useWorkshopTimeZone()
  const report = useReport()
  const update = useUpdateSession()
  const remove = useRemoveBooking()
  const attend = useRecordAttendance()
  const title = (rtl && session.courseTitleAr) || session.courseTitle || session.courseCode
  const scheduled = session.status === 'scheduled'
  const taken = session.attendees.length + session.hiddenAttendees
  const full = session.capacity !== null && taken >= session.capacity

  const move = (status: 'held' | 'cancelled') =>
    void report(
      () => update.mutateAsync({ sessionId: session._id, input: { status } }),
      status === 'held' ? 'Session marked held' : 'Session cancelled',
    )

  return (
    <Card padded className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 text-sm font-semibold text-heading">{title}</p>
          <p className="m-0 text-xs text-muted">
            <span dir="ltr">{sessionTime(session.startsAt, language, zone)}</span>
            {' · '}
            {session.location}
            {' · '}
            {session.trainerName}
          </p>
          <p className="m-0 text-xs text-muted">
            {t('Booked')}{' '}
            <span dir="ltr">
              {taken}
              {session.capacity === null ? '' : ` / ${session.capacity}`}
            </span>
          </p>
        </div>
        <StatusChip tone={SESSION_STATUS[session.status].tone}>{t(SESSION_STATUS[session.status].label)}</StatusChip>
      </div>

      {session.attendees.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {session.attendees.map((person) => (
            <li key={person.enrolmentId} className="flex flex-wrap items-center justify-between gap-2 rounded bg-inset p-2">
              <span className="text-sm text-body">{person.employeeName}</span>
              {session.status === 'held' && can('hr', 'e') ? (
                <Select
                  size="sm"
                  aria-label={`${t('Attendance')} ${person.employeeName}`}
                  value={person.attendance}
                  onChange={(event) =>
                    void report(
                      () =>
                        attend.mutateAsync({
                          sessionId: session._id,
                          enrolmentId: person.enrolmentId,
                          attendance: event.target.value as TrainingAttendance,
                        }),
                      'Attendance recorded',
                    )
                  }
                >
                  {(Object.keys(ATTENDANCE_LABEL) as TrainingAttendance[]).map((value) => (
                    <option key={value} value={value}>{t(ATTENDANCE_LABEL[value])}</option>
                  ))}
                </Select>
              ) : scheduled && can('hr', 'e') ? (
                <Button
                  size="sm"
                  variant="subtle"
                  aria-label={`${t('Remove booking')} ${person.employeeName}`}
                  onClick={() =>
                    void report(
                      () => remove.mutateAsync({ sessionId: session._id, enrolmentId: person.enrolmentId }),
                      'Booking removed',
                    )
                  }
                >
                  <Icon name="UserMinus" size={13} />
                  {t('Remove')}
                </Button>
              ) : (
                <span className="text-xs text-muted">{t(ATTENDANCE_LABEL[person.attendance])}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{t(taken ? 'Nobody from your branch is booked' : 'Nobody is booked yet')}</p>
      )}
      {session.hiddenAttendees > 0 ? (
        <p className="m-0 text-xs text-muted">
          <span dir="ltr">{session.hiddenAttendees}</span> {t('booked in other branches are not shown')}
        </p>
      ) : null}

      {scheduled && can('hr', 'c') ? full ? <p className="m-0 text-sm text-muted">{t('This session is full.')}</p> : <BookSeat session={session} /> : null}

      {scheduled && can('hr', 'e') ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={update.isPending || new Date(session.startsAt) > new Date()} onClick={() => move('held')}>
            {t('Mark held')}
          </Button>
          <Button size="sm" variant="subtle" disabled={update.isPending} onClick={() => move('cancelled')}>
            {t('Cancel session')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

function BookSeat({ session }: { session: TrainingSessionRow }) {
  const { t } = usePreferences()
  const employees = useWholeCollection('employees', { sort: 'name:asc' })
  const book = useBookSeat()
  const report = useReport()
  const [employeeId, setEmployeeId] = useState('')
  const booked = new Set(session.attendees.map((person) => person.employeeId))

  const submit = async () => {
    if (await report(() => book.mutateAsync({ sessionId: session._id, employeeId }), 'Seat booked')) setEmployeeId('')
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <Labelled label="Employee">
        <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
          <option value="">{t('Select an employee')}</option>
          {(employees.data ?? [])
            .filter((employee) => !booked.has(rowId(employee) ?? ''))
            .map((employee) => (
              <option key={rowId(employee)} value={rowId(employee) ?? ''}>{employee.name}</option>
            ))}
        </Select>
      </Labelled>
      <Button size="sm" disabled={!employeeId || book.isPending} onClick={() => void submit()}>
        <Icon name="UserPlus" size={13} />
        {t('Book')}
      </Button>
    </div>
  )
}

function SessionModal({ onClose }: { onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const zone = useWorkshopTimeZone()
  const courses = useWholeCollection('trainingCourses')
  const create = useCreateSession()
  const report = useReport()
  const [courseCode, setCourse] = useState('')
  const [starts, setStarts] = useState('')
  const [ends, setEnds] = useState('')
  const [location, setLocation] = useState('')
  const [trainerName, setTrainer] = useState('')
  const [capacity, setCapacity] = useState('')
  const ready = courseCode && starts && ends && location.trim() && trainerName.trim()

  const submit = async () => {
    const input = {
      courseCode,
      startsAt: zonedToIso(starts, zone),
      endsAt: zonedToIso(ends, zone),
      location: location.trim(),
      trainerName: trainerName.trim(),
      capacity: capacity ? Number(capacity) : null,
    }
    if (await report(() => create.mutateAsync(input), 'Session scheduled')) onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Schedule session"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!ready || create.isPending} onClick={() => void submit()}>{t('Save')}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Labelled label="Course">
          <Select value={courseCode} onChange={(event) => setCourse(event.target.value)}>
            <option value="">{t('Select a course')}</option>
            {(courses.data ?? []).filter((row) => row.status === 'active').map((row) => (
              <option key={row.code} value={row.code}>{rtl && row.titleAr ? row.titleAr : row.title}</option>
            ))}
          </Select>
        </Labelled>
        <Labelled label="Starts">
          <Input type="datetime-local" value={starts} onChange={(event) => setStarts(event.target.value)} />
        </Labelled>
        <Labelled label="Ends">
          <Input type="datetime-local" value={ends} onChange={(event) => setEnds(event.target.value)} />
        </Labelled>
        <Labelled label="Place">
          <Input maxLength={200} value={location} onChange={(event) => setLocation(event.target.value)} />
        </Labelled>
        <Labelled label="Trainer">
          <Input maxLength={200} value={trainerName} onChange={(event) => setTrainer(event.target.value)} />
        </Labelled>
        <Labelled label="Seats (blank: no limit)">
          <Input type="number" min={1} max={500} value={capacity} onChange={(event) => setCapacity(event.target.value)} />
        </Labelled>
      </div>
    </Modal>
  )
}
