import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AppListRow, AppSection } from '@/components/shell/CustomerAppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerWalletApi, type PaymentMethodView, type WalletOverview } from '@/data/repository'
import { AppNotice, LiveOnlyNotice, failureText } from './bits'

/** Customer app · Wallet (BLK-013).
 *
 *  Was an honest empty state: no wallet existed behind it. What exists now is
 *  the half of a wallet this system can hold without fabricating anything —
 *  **saved payment methods, as the payment provider's opaque token reference**
 *  (`GET /customer-app/wallet`, `payment_tokens`, self-scoped by RLS and
 *  unreadable by staff at the database).
 *
 *  **No card number is ever typed here.** A card is entered into the payment
 *  provider's own hosted field, and only the provider's session token reaches
 *  this API; the server refuses a request carrying card fields by name. There
 *  is deliberately no input on this screen that could take a card number. The
 *  brand and last four shown on a method are whatever the tokeniser reported —
 *  when it reported none, the screen says so rather than inventing "•••• 0000".
 *
 *  **What is absent, and named.** A wallet *balance*: there is no stored value,
 *  top-up or ledger anywhere in this schema, and loyalty points are a separate
 *  capability, so no balance is shown — not even a zero. **The tokeniser**: none
 *  is deployed, so saving a method refuses with the settings it needs; the
 *  development mock is labelled a mock on every method it produced. */

/** Letters only: a session token must never carry a run of digits the server
 *  would read as a card number. Used for the mock transport alone. */
function mockSessionToken(): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz'
  let out = 'mock_session_'
  for (let i = 0; i < 16; i += 1) out += letters[Math.floor(Math.random() * letters.length)]
  return out
}

function MethodRow({
  method,
  onRemove,
  removing,
}: {
  method: PaymentMethodView
  onRemove: () => void
  removing: boolean
}) {
  const { t } = usePreferences()
  const described =
    method.brand && method.last4 ? (
      <span dir="ltr">
        {method.brand.toUpperCase()} ···· {method.last4}
      </span>
    ) : (
      t('Card details not reported by the provider')
    )
  return (
    <AppListRow
      icon="CreditCard"
      title={method.label ?? described}
      subtitle={
        <>
          {method.label ? <>{described} · </> : null}
          <span dir="ltr">{method.provider}</span>
        </>
      }
      trailing={
        <span className="flex flex-shrink-0 items-center gap-1.5">
          {method.mock ? (
            <Badge background="var(--tint-orange)" color="var(--salis-orange)">
              {t('Mock')}
            </Badge>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            onClick={onRemove}
            disabled={removing}
            aria-label={t('Remove payment method')}
          >
            <Icon name="Trash2" size={14} />
          </Button>
        </span>
      }
    />
  )
}

function TokeniserStatus({ overview, onMockSave, saving }: { overview: WalletOverview; onMockSave: () => void; saving: boolean }) {
  const { t } = usePreferences()
  const { tokeniser } = overview
  if (tokeniser.transport === 'mock') {
    return (
      <div className="flex flex-col gap-2">
        <AppNotice icon="FlaskConical">
          {t('Development mode: the payment tokeniser is a mock. Methods saved here are test references, not cards, and each is labelled Mock.')}
        </AppNotice>
        <Button variant="outline" onClick={onMockSave} disabled={saving}>
          <Icon name="Plus" size={15} />
          {t('Save a test method (mock)')}
        </Button>
      </div>
    )
  }
  return (
    <AppNotice icon="Lock">
      {t('Saving a card needs a payment tokeniser, and none is configured in this deployment. Card numbers are never entered in this app — they go to the provider directly. Missing settings:')}{' '}
      <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">
        {tokeniser.requires.join(', ')}
      </span>
    </AppNotice>
  )
}

export function CustomerAppWallet() {
  const { t } = usePreferences()
  const queryClient = useQueryClient()
  const wallet = useQuery<WalletOverview>({
    queryKey: ['customer-app', 'wallet'],
    queryFn: () => customerWalletApi!.overview(),
    enabled: customerWalletApi !== null,
  })
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['customer-app', 'wallet'] })
  const save = useMutation({
    mutationFn: () => customerWalletApi!.attach({ sessionToken: mockSessionToken() }),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (id: string) => customerWalletApi!.remove(id),
    onSuccess: refresh,
  })

  const balance = (
    <AppNotice icon="Wallet">
      {t('No wallet balance is shown: this system holds no stored value, top-up or balance ledger, so there is no figure to report.')}
    </AppNotice>
  )

  if (customerWalletApi === null) {
    return (
      <>
        <AppSection title={t('Wallet')} />
        {balance}
        <LiveOnlyNotice endpoint="customer-app/wallet" />
      </>
    )
  }

  if (wallet.isLoading) return <Loading label="Loading..." />
  if (wallet.isError || !wallet.data) {
    return <ErrorState description={failureText(wallet.error, t)} onRetry={() => void wallet.refetch()} />
  }

  const { methods } = wallet.data
  const failure = save.error ?? remove.error

  return (
    <>
      <AppSection title={t('Wallet')} />
      {balance}

      <AppSection title={t('Saved payment methods')} />
      {methods.length === 0 ? (
        <EmptyState
          icon="CreditCard"
          title="No saved payment methods"
          description="A card you save with the payment provider appears here as a reference, never as a card number."
        />
      ) : (
        methods.map((method) => (
          <MethodRow
            key={method.id}
            method={method}
            removing={remove.isPending}
            onRemove={() => remove.mutate(method.id)}
          />
        ))
      )}
      {remove.data && !remove.data.providerDetached ? (
        <AppNotice icon="AlertTriangle">
          {t('Removed from this app. The payment provider could not be told, because no tokeniser is configured.')}
        </AppNotice>
      ) : null}
      {failure ? (
        <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
          {failure.message}
        </p>
      ) : null}

      <TokeniserStatus overview={wallet.data} onMockSave={() => save.mutate()} saving={save.isPending} />
    </>
  )
}
