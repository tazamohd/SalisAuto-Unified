import { useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { WALLET_MOVEMENTS_SHOWN, WALLET_MOVEMENT_KINDS, WALLET_STATUSES, walletCashOutMethod } from '@contract'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import {
  customerCreditApi,
  customerCreditKey,
  type CustomerWalletView,
  type WalletCashOutMethod,
} from '@/data/repository/apis-customer-wallet'
import { RepositoryError } from '@/data/repository'
import { refreshCredit, useCustomerCredit } from '@/data/useCustomerCredit'
import { formatDate } from '@/lib/format'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { newIdempotencyKey } from '@/screens/finance/api'

/** A customer's store credit on their profile: the balance, its history, and
 *  the three things staff do with it — pay it out, reverse a mistaken pay-out,
 *  and freeze it. Every figure is the server's. Credit is granted from Refund
 *  Management and spent from Record payment, not here.
 *
 *  Paying out needs `payments:c` and `invoices:e`, like any refund; reversing
 *  and freezing need `payments:a`. A control the role lacks is not drawn, and
 *  the server checks all of it again. */

type Movement = CustomerWalletView['movements'][number]
type Dialog = { kind: 'cash-out' } | { kind: 'freeze' } | { kind: 'unfreeze' } | { kind: 'reverse'; movement: Movement }

export function StoreCreditCard({ customerId }: { customerId: string }) {
  const { t, rtl, language } = usePreferences()
  const { can } = useSession()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const credit = useCustomerCredit(customerId)
  /* Kept here, not in the dialog, so closing and reopening it after a lost
   * reply repeats the same request instead of paying twice. */
  const attempts: Attempts = useRef({})

  if (credit.isLoading) return <Loading label={t('Loading...')} />
  /* A failed re-read keeps the last figures, and any open dialog, on screen. */
  if (!credit.data) {
    return <ErrorState description={refusalText(credit.error, t, rtl)} onRetry={() => void credit.refetch()} />
  }

  const view = credit.data
  const frozen = view.status === 'frozen'
  const mayPayOut = can('payments', 'c') && can('invoices', 'e') && !frozen && view.balanceHalalas > 0
  const mayManage = can('payments', 'a')
  const exists = view.movements.length > 0

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-xs text-muted">{t('Store credit balance')}</span>
          <span className="flex flex-wrap items-center gap-2">
            <Money halalas={view.balanceHalalas} className="text-xl font-semibold text-heading" />
            {frozen ? <StatusChip tone="attention">{labelOf(WALLET_STATUSES, 'frozen', rtl)}</StatusChip> : null}
          </span>
        </div>
        {mayPayOut ? (
          <Button type="button" variant="outline" onClick={() => setDialog({ kind: 'cash-out' })}>
            {t('Pay out')}
          </Button>
        ) : null}
        {mayManage && exists ? (
          <Button type="button" variant="ghost" onClick={() => setDialog({ kind: frozen ? 'unfreeze' : 'freeze' })}>
            {t(frozen ? 'Unfreeze' : 'Freeze')}
          </Button>
        ) : null}
      </div>

      {credit.isError ? (
        <Alert variant="warning" title={t('These figures may be out of date')}>
          {refusalText(credit.error, t, rtl)}
        </Alert>
      ) : null}

      {view.enabled ? null : (
        <p className="m-0 text-[13px] text-muted">
          {t('Store credit is switched off for this workshop. What is already owed can still be paid out.')}
        </p>
      )}

      {exists ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {view.movements.map((movement) => (
            <li key={movement.id} className="flex items-start gap-3 border-t border-border py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold text-heading">{labelOf(WALLET_MOVEMENT_KINDS, movement.kind, rtl)}</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  {formatDate(movement.createdAt, language)}
                  {movement.documentCode ? <MonoId id={movement.documentCode} /> : null}
                  {movement.method ? <span>{t(movement.method)}</span> : null}
                  {movement.reversed ? <span>{t('Reversed')}</span> : null}
                </span>
                {movement.note ? <span className="text-[13px] text-body">{movement.note}</span> : null}
                {mayManage && movement.kind === 'cash_out' && !movement.reversed ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    onClick={() => setDialog({ kind: 'reverse', movement })}
                  >
                    {t('Reverse pay-out')}
                  </Button>
                ) : null}
              </span>
              <span className="flex flex-col items-end gap-0.5">
                <Money halalas={movement.amountHalalas} className="font-semibold text-heading" />
                <span className="text-xs text-muted">
                  {t('Balance')} <Money halalas={movement.balanceAfterHalalas} />
                </span>
              </span>
            </li>
          ))}
          {view.movements.length >= WALLET_MOVEMENTS_SHOWN ? (
            <li className="border-t border-border py-3 text-xs text-muted">{t('Only the latest 50 movements are shown.')}</li>
          ) : null}
        </ul>
      ) : (
        <EmptyState
          icon="Wallet"
          title={t('No store credit yet')}
          description={t('A refund the customer chooses to keep at the workshop appears here.')}
        />
      )}

      {dialog?.kind === 'cash-out' ? (
        <CashOutDialog customerId={customerId} attempts={attempts} balanceHalalas={view.balanceHalalas} onClose={() => setDialog(null)} />
      ) : null}
      {dialog && dialog.kind !== 'cash-out' ? (
        <ReasonDialog customerId={customerId} attempts={attempts} action={dialog} onClose={() => setDialog(null)} />
      ) : null}
    </div>
  )
}

function labelOf(list: readonly { value: string; en: string; ar: string }[], value: string, rtl: boolean): string {
  const entry = list.find((item) => item.value === value)
  return entry ? (rtl ? entry.ar : entry.en) : value
}

type Attempts = MutableRefObject<Record<string, string>>
type Failure = { title: string; text: string }

/** Whether the server answered. Without an answer the write may have happened. */
const wasAnswered = (cause: unknown) =>
  cause instanceof RepositoryError && cause.status !== undefined && cause.status < 500

/** Runs one write: busy while it is out, the refusal in the reader's language,
 *  the server's new view into the cache on success. The idempotency key lives
 *  until the server answers, so a retry after a lost reply is a replay. */
function useCreditWrite(customerId: string, attempts: Attempts, action: string, done: string, onClose: () => void) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Failure | null>(null)
  async function run(write: (key: string) => Promise<CustomerWalletView>) {
    setBusy(true)
    setRefusal(null)
    const key = (attempts.current[action] ??= newIdempotencyKey('credit'))
    try {
      client.setQueryData(customerCreditKey(customerId), await write(key))
      delete attempts.current[action]
      refreshCredit(client, customerId)
      toast.show({ title: t(done) })
      onClose()
    } catch (cause) {
      if (cause instanceof RepositoryError && cause.code === 'idempotency_conflict') {
        /* The earlier attempt reached the server with other details. */
        delete attempts.current[action]
        setRefusal({
          title: 'An earlier attempt already reached the server',
          text: t('Check the history before trying again.'),
        })
      } else if (wasAnswered(cause)) {
        delete attempts.current[action]
        setRefusal({ title: 'The server refused this action', text: refusalText(cause, t, rtl) })
      } else {
        setRefusal({
          title: 'The result is not known',
          text: `${refusalText(cause, t, rtl)} ${t('Check the history before trying again.')}`,
        })
      }
      refreshCredit(client, customerId)
      setBusy(false)
    }
  }
  return { busy, refusal, run }
}

function DialogFrame({
  title,
  confirm,
  valid,
  busy,
  refusal,
  onClose,
  onConfirm,
  children,
}: {
  title: string
  confirm: string
  valid: boolean
  busy: boolean
  refusal: Failure | null
  onClose: () => void
  onConfirm: () => void
  children: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Wallet"
      title={title}
      dismissible={!busy}
      footer={
        <>
          <Button type="button" variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button type="button" size="lg" onClick={onConfirm} disabled={!valid || busy}>
            {t(busy ? 'Saving...' : confirm)}
          </Button>
        </>
      }
    >
      {refusal ? (
        <Alert variant="warning" title={t(refusal.title)}>
          {refusal.text}
        </Alert>
      ) : null}
      {children}
    </Modal>
  )
}

function Labelled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-muted">
        {label}
      </label>
      {children}
    </div>
  )
}

function CashOutDialog({
  customerId,
  attempts,
  balanceHalalas,
  onClose,
}: {
  customerId: string
  attempts: Attempts
  balanceHalalas: number
  onClose: () => void
}) {
  const { t } = usePreferences()
  const { busy, refusal, run } = useCreditWrite(customerId, attempts, 'cash-out', 'Store credit paid out', onClose)
  const [amount, setAmount] = useState(formatSar(balanceHalalas / 100, { bare: true }))
  const [method, setMethod] = useState<WalletCashOutMethod>('Cash')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')

  const parsed = parseSar(amount)
  const amountHalalas = Number.isFinite(parsed) ? Math.round(parsed * 100) : 0
  const valid = amountHalalas > 0 && amountHalalas <= balanceHalalas

  const submit = () =>
    void run((key) =>
      customerCreditApi!.cashOut(
        customerId,
        {
          amountHalalas,
          method,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
        key,
      ),
    )

  return (
    <DialogFrame title="Pay out store credit" confirm="Pay out" valid={valid} busy={busy} refusal={refusal} onClose={onClose} onConfirm={submit}>
      <p className="m-0 text-[13px] text-muted">
        {t('Store credit balance')}: <Money halalas={balanceHalalas} className="font-semibold text-heading" />
      </p>
      <Labelled id="credit-amount" label={t('Amount (SAR)')}>
        <Input id="credit-amount" inputSize="md" inputMode="decimal" dir="ltr" value={amount} invalid={!valid} aria-describedby={valid ? undefined : 'credit-amount-error'} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
        {valid ? null : (
          <p id="credit-amount-error" className="m-0 text-xs text-orange-ink">
            {t('Enter an amount above zero, up to the store credit balance.')}
          </p>
        )}
      </Labelled>
      <Labelled id="credit-method" label={t('Payment method')}>
        <Select id="credit-method" value={method} disabled={busy} onChange={(e) => setMethod(e.target.value as WalletCashOutMethod)}>
          {walletCashOutMethod.options.map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </Select>
      </Labelled>
      <Labelled id="credit-reference" label={t('Reference')}>
        <Input id="credit-reference" inputSize="md" dir="ltr" maxLength={64} value={reference} disabled={busy} onChange={(e) => setReference(e.target.value)} />
      </Labelled>
      <Labelled id="credit-note" label={t('Note')}>
        <Textarea id="credit-note" rows={2} maxLength={500} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      </Labelled>
    </DialogFrame>
  )
}

const REASON_COPY = {
  freeze: { title: 'Freeze store credit', confirm: 'Freeze', done: 'Store credit frozen', body: 'It cannot be used or paid out until it is unfrozen. New refunds can still be added to it.' },
  unfreeze: { title: 'Unfreeze store credit', confirm: 'Unfreeze', done: 'Store credit unfrozen', body: 'The customer can use it and be paid out again.' },
  reverse: { title: 'Reverse pay-out', confirm: 'Reverse pay-out', done: 'Pay-out reversed', body: 'The amount goes back to the customer’s credit, and the money is recorded as returned to the workshop.' },
} as const

function ReasonDialog({
  customerId,
  attempts,
  action,
  onClose,
}: {
  customerId: string
  attempts: Attempts
  action: Exclude<Dialog, { kind: 'cash-out' }>
  onClose: () => void
}) {
  const { t } = usePreferences()
  const copy = REASON_COPY[action.kind]
  const { busy, refusal, run } = useCreditWrite(
    customerId,
    attempts,
    action.kind === 'reverse' ? `reverse:${action.movement.id}` : action.kind,
    copy.done,
    onClose,
  )
  const [reason, setReason] = useState('')

  const submit = () =>
    void run((key) =>
      action.kind === 'reverse'
        ? customerCreditApi!.reverse(customerId, action.movement.id, reason.trim(), key)
        : customerCreditApi!.setFrozen(customerId, action.kind === 'freeze', reason.trim()),
    )

  return (
    <DialogFrame title={copy.title} confirm={copy.confirm} valid={reason.trim().length > 0} busy={busy} refusal={refusal} onClose={onClose} onConfirm={submit}>
      <p className="m-0 text-[13px] text-body">{t(copy.body)}</p>
      <Labelled id="credit-reason" label={t('Reason')}>
        <Textarea id="credit-reason" rows={3} maxLength={500} value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)} />
      </Labelled>
    </DialogFrame>
  )
}
