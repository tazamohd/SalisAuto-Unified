import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useModal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  cardAccountsApi,
  RepositoryError,
  type CardAccountBranch,
  type CardAccountsApi,
  type CardAccountsSetup,
} from '@/data/repository'
import { CardAccountForm, type CardFormError } from './CardAccountForm'
import { CardAccountPanel, SetupNote, type RunCardChange } from './CardAccountPanel'

/** Card payment for this workshop: its Moyasar accounts and which one each
 *  branch is paid into. The server says who may change it, what is ready and
 *  why not; this shows that and computes none of it. */

const CARD_SETUP_KEY = ['card-accounts'] as const

export function CardPaymentSetup() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const { confirm } = useModal()
  const queryClient = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [refused, setRefused] = useState<CardFormError | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)

  const setup = useQuery({
    queryKey: CARD_SETUP_KEY,
    queryFn: () => cardAccountsApi!.setup(),
    enabled: cardAccountsApi !== null,
  })
  const change = useMutation({
    mutationFn: (write: (api: CardAccountsApi) => Promise<CardAccountsSetup>) => write(cardAccountsApi!),
    onSuccess: (data) => {
      queryClient.setQueryData(CARD_SETUP_KEY, data)
      void queryClient.invalidateQueries({ queryKey: ['integration-center'] })
    },
    onError: () => void setup.refetch(),
  })
  const reason = (error: unknown): CardFormError => {
    const known = error instanceof RepositoryError ? error : null
    const message = (rtl ? known?.messages?.ar : known?.messages?.en) ?? known?.message
    return { field: known?.field, message: message ?? t('The action could not be completed.') }
  }
  const run: RunCardChange = (write, onDone, onRefused) =>
    change.mutate(write, {
      onSuccess: onDone,
      onError: (error) => {
        if (onRefused) onRefused(reason(error))
        else toast.show({ title: t('Not done'), description: reason(error).message, error: true })
      },
    })
  /* The form goes away, so the focus goes back to the button that opened it. */
  const leave = () => {
    setAdding(false)
    addButton.current?.focus()
  }

  if (setup.isLoading) return <Loading label={t('Reading the card payment settings…')} />
  if (!setup.data) {
    return <ErrorState title={t('Could not read the card payment settings')} onRetry={() => void setup.refetch()} />
  }

  const { accounts, branches, canManage, mock } = setup.data
  const branchName = (branch: CardAccountBranch) => (rtl ? branch.nameAr ?? branch.name : branch.name)
  const link = async (branch: CardAccountBranch, accountId: string | null) => {
    const agreed = await confirm({
      title: 'Change where this branch is paid?',
      subject: branchName(branch),
      subjectIsName: true,
      description: accountId
        ? 'New card payments of this branch go to the account you chose. Payments already started, and their refunds, stay with the account they were opened on.'
        : 'This branch stops taking card payments. Payments already started, and their refunds, stay with the account they were opened on.',
      confirmLabel: 'Change account',
    })
    if (agreed) run((api) => api.linkBranch(branch.id, accountId))
  }

  return (
    <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
      <p role="status" className="m-0 text-sm font-semibold text-heading">
        {branches.some((branch) => branch.takesCards) ? t('Customers can pay by card') : t('Card payment is not offered')}
      </p>
      {setup.isError ? <SetupNote icon="TriangleAlert" text={t('Could not read the card payment settings')} warning /> : null}
      {mock ? <SetupNote icon="FlaskConical" text={t('Test payment. No card is charged.')} /> : null}
      <SetupNote
        text={t(
          'All accounts here belong to one company. A branch owned by another company is set up as its own workshop.',
        )}
      />
      {canManage ? null : <SetupNote text={t('Only the workshop owner can change card payment settings.')} />}

      {accounts.length === 0 ? <p className="m-0 text-xs text-muted">{t('No Moyasar account has been added yet.')}</p> : null}
      {accounts.map((account) => (
        <CardAccountPanel
          key={account.id}
          account={account}
          canManage={canManage}
          mock={mock}
          busy={change.isPending}
          run={run}
          reading={setup.isFetching}
          refresh={() => void setup.refetch()}
          onRemoved={() => addButton.current?.focus()}
        />
      ))}
      {canManage ? (
        <div>
          <Button
            ref={addButton}
            variant="outline"
            aria-expanded={adding}
            onClick={() => {
              setRefused(null)
              setAdding(!adding)
            }}
          >
            <Icon name="Plus" size={14} aria-hidden />
            {t('Add a Moyasar account')}
          </Button>
        </div>
      ) : null}
      {canManage && adding ? (
        <CardAccountForm
          withName
          busy={change.isPending}
          error={refused}
          onSave={(keys, name) => run((api) => api.add(name, keys), leave, setRefused)}
          onCancel={leave}
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-semibold text-heading">{t('Account of each branch')}</h3>
        <SetupNote
          text={t(
            'An invoice is paid into the account of its own branch. A branch with no account, or whose account is not ready, takes no card payment.',
          )}
        />
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {branches.map((branch) => (
            <li key={branch.id} className="flex flex-wrap items-center gap-2 text-xs text-body">
              <span className="min-w-32 font-semibold text-heading">
                <bdi>{branchName(branch)}</bdi>
              </span>
              {canManage ? (
                <Select
                  className="min-w-0 max-w-full"
                  aria-label={`${t('Card account')}: ${branchName(branch)}`}
                  value={branch.accountId ?? ''}
                  disabled={change.isPending}
                  onChange={(event) => void link(branch, event.target.value || null)}
                >
                  <option value="">{t('No account')}</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id} dir="auto" disabled={account.closed}>
                      {account.closed ? `${account.name} (${t('Closed')})` : account.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <bdi>{accounts.find((account) => account.id === branch.accountId)?.name ?? t('No account')}</bdi>
              )}
              <span className="flex items-center gap-1 text-muted">
                <Icon
                  name={branch.takesCards ? 'CircleCheck' : 'TriangleAlert'}
                  size={12}
                  className={branch.takesCards ? 'text-salis-blue' : 'text-salis-orange-ink'}
                  aria-hidden
                />
                {branch.takesCards ? t('Takes cards') : t('Does not take cards')}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {canManage ? (
        <>
          <SetupNote
            text={t(
              'Turning it off stops new payments only. Payments already started, and refunds of money already taken, keep working.',
            )}
          />
          <SetupNote
            text={t(
              'Save the three keys here first. Then add this account’s address in its Moyasar dashboard with the same webhook secret, for the events payment_paid, payment_failed and payment_captured.',
            )}
          />
          <SetupNote
            text={t('If Moyasar asks you to verify the webhook, choose Verify Webhook there, then show the code here.')}
          />
          <SetupNote
            text={t(
              'In each Moyasar account, add this server’s IP address to Allowed IPs, and turn on mada, Visa and Mastercard only. The return page for payers is set for you.',
            )}
          />
          <SetupNote
            text={t(
              'You can replace the keys of the same Moyasar account. For a different one, add it as a new account and close the old one, so refunds of earlier payments keep working.',
            )}
          />
        </>
      ) : null}
    </div>
  )
}
