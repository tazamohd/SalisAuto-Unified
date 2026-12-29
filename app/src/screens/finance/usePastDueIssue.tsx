import { useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { RepositoryError } from '@/data/repository'
import { DATE, formatDate } from '@/lib/format'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isPastDue } from '@contract/rules/overdue'
import { issueInvoice, updateInvoice, type InvoiceResult } from './api'
import { editBuyerPath } from './InvoiceBuyer'
import { Sentence } from './sentence'
import { DAYS_WITHOUT_A_TERM, useInvoiceDueDate } from './useInvoiceDueDate'

/** The draft about to be issued, as far as its due date is concerned. */
export interface IssueSubject {
  /** What the API is asked to issue: the row's own id. */
  ref: string
  /** The code the reader knows it by. */
  code: string
  /** `YYYY-MM-DD`; a row without one (a fixture) is issued as it stands. */
  dueDate?: string | null
  /** Whose payment term sets the date offered instead. */
  customerId?: string | null
}

export type IssueOutcome =
  /** The reader went back: nothing was saved and nothing was issued. */
  | { kind: 'back' }
  | { kind: 'issued'; invoice: InvoiceResult }
  /** The server refused. `savedDueDate` is set when the new due date had
   *  already been saved on the draft by then. `told` is set when `dialog`
   *  already says why, so the caller shows nothing more. */
  | { kind: 'refused'; error: unknown; savedDueDate: string | null; told: boolean }

type Answer = { kind: 'back' } | { kind: 'change'; dueDate: string }

interface Question {
  subject: IssueSubject
  note?: string
  today: string
  answer: (answer: Answer) => void
}

/** Issues an invoice, and asks first when its due date has already passed.
 *
 *  The server refuses to issue an invoice that is due before its issue date
 *  (`checkInvoiceDueDate`) and never moves the date itself. So the reader is
 *  told, and either chooses a new date, which is saved on the draft before it
 *  is issued, or goes back. Every place that issues an invoice goes through
 *  here; the caller renders `dialog`, outside any clickable row, and words the
 *  outcome, the server's own refusal included.
 *
 *  `confirm` is the question a place asks before it issues at all, if it asks
 *  one. The past-due dialog carries its `note` and stands in for it, so nobody
 *  answers two dialogs in a row. `onCommit` runs once the reader has decided,
 *  before the first request: a caller that disables its button any earlier
 *  leaves the closing dialog no button to hand the focus back to.
 *
 *  A company's invoice is also refused while it has no buyer address
 *  (ZATCA-2). `dialog` says so and leads to the fields on the draft's page. */
export function usePastDueIssue() {
  const timeZone = useWorkshopTimeZone()
  const [question, setQuestion] = useState<Question | null>(null)
  /* Kept beside the question, not in the dialog: a screen that changes layout
   * at the phone breakpoint remounts the dialog while it is still being asked. */
  const [typed, setTyped] = useState<string | null>(null)
  const [noAddress, setNoAddress] = useState<{ code: string; dueDateSaved: boolean } | null>(null)
  /* The zone may be read after the caller captured this hook's functions. */
  const zone = useRef(timeZone)
  zone.current = timeZone

  const issue = useCallback(
    async (
      subject: IssueSubject,
      { confirm, onCommit }: { confirm?: { note: string; ask: () => Promise<boolean> }; onCommit?: () => void } = {},
    ): Promise<IssueOutcome> => {
      const today = workshopToday(zone.current)
      let newDueDate: string | null = null

      if (subject.dueDate && isPastDue(subject.dueDate, today)) {
        const answer = await new Promise<Answer>((resolve) => {
          setTyped(null)
          setQuestion({ subject, note: confirm?.note, today, answer: resolve })
        })
        setQuestion(null)
        if (answer.kind === 'back') return { kind: 'back' }
        newDueDate = answer.dueDate
      } else if (confirm && !(await confirm.ask())) {
        return { kind: 'back' }
      }

      onCommit?.()
      let savedDueDate: string | null = null
      try {
        if (newDueDate) {
          await updateInvoice(subject.ref, { dueDate: newDueDate })
          savedDueDate = newDueDate
        }
        return { kind: 'issued', invoice: await issueInvoice(subject.ref) }
      } catch (error) {
        const told = error instanceof RepositoryError && error.code === 'rule_violated' && error.field === 'buyerAddress'
        if (told) setNoAddress({ code: subject.code || subject.ref, dueDateSaved: savedDueDate !== null })
        return { kind: 'refused', error, savedDueDate, told }
      }
    },
    [],
  )

  const dialog: ReactNode = question ? (
    <PastDueDialog {...question} typed={typed} onType={setTyped} />
  ) : noAddress ? (
    <NoAddressDialog {...noAddress} onClose={() => setNoAddress(null)} />
  ) : null
  return { issue, dialog }
}

function NoAddressDialog({ code, dueDateSaved, onClose }: { code: string; dueDateSaved: boolean; onClose: () => void }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  return (
    <Modal
      open
      onClose={onClose}
      variant="lifecycle"
      sheet="bottom"
      icon="Building2"
      title="The buyer’s address is missing"
      subject={code}
      description={t('This invoice was not issued. An invoice to a company needs the buyer’s national address first. Add it to the draft, then issue it again.')}
      footer={
        <>
          <Button variant="ghost" className="min-h-11" onClick={onClose}>
            {t('Not now')}
          </Button>
          <Button
            className="min-h-11"
            onClick={() => {
              onClose()
              navigate(editBuyerPath(code))
            }}
          >
            {t('Add the address')}
          </Button>
        </>
      }
    >
      {dueDateSaved ? <p className="m-0 text-[13px] text-muted">{t('The new due date is saved on the draft.')}</p> : null}
    </Modal>
  )
}

function PastDueDialog({
  subject,
  note,
  today,
  answer,
  typed,
  onType,
}: Question & {
  /** The date the reader chose; null while the default is offered. */
  typed: string | null
  onType: (dueDate: string) => void
}) {
  const { t, language } = usePreferences()
  const id = useId()
  const due = useInvoiceDueDate(DAYS_WITHOUT_A_TERM, subject.customerId)
  const dueDate = typed ?? due.value
  const complete = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
  const stillPast = complete && isPastDue(dueDate, today)
  const problem = stillPast
    ? 'Choose today or a later date.'
    : typed === null && due.failed
      ? 'The default due date could not be read. Enter the due date.'
      : null

  return (
    <Modal
      open
      onClose={() => answer({ kind: 'back' })}
      variant="lifecycle"
      sheet="bottom"
      icon="CalendarClock"
      title="The due date has passed"
      subject={subject.code}
      description={
        <Sentence
          template={t('This invoice was due on {date}. Choose a new due date to issue it.')}
          values={{
            date: (
              <span dir="ltr" className="font-mono font-semibold text-heading">
                {/* A calendar date, not an instant: read in UTC so no browser zone moves the day. */}
                {formatDate(subject.dueDate ?? '', language, { ...DATE, timeZone: 'UTC' })}
              </span>
            ),
          }}
        />
      }
      footer={
        <>
          <Button variant="ghost" className="min-h-11" onClick={() => answer({ kind: 'back' })}>
            {t('Go back')}
          </Button>
          <Button
            className="min-h-11"
            disabled={!complete || stillPast}
            onClick={() => answer({ kind: 'change', dueDate })}
          >
            {t('Issue with the new date')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-semibold text-heading">
          {t('New due date')}
        </label>
        <Input
          id={id}
          type="date"
          min={today}
          value={dueDate}
          invalid={stillPast}
          onChange={(event) => onType(event.target.value)}
          aria-describedby={problem ? `${id}-problem` : undefined}
          dir="ltr"
          className="font-mono"
        />
        {problem ? (
          <p id={`${id}-problem`} role="status" className="m-0 text-xs text-salis-orange-ink">
            {t(problem)}
          </p>
        ) : null}
      </div>
      {note ? <p className="m-0 text-[13px] text-muted">{t(note)}</p> : null}
    </Modal>
  )
}
