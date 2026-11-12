import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useOnline } from '@/components/ui/OfflineBanner'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { fleetWorkshop } from '@/data/repository'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { rowId } from '@/screens/registry/writes'
import { usePreferences } from '@/providers/PreferencesProvider'
import { FLEET_KEY, useFleetErrorText, useFleetRead } from './shared'

type Customer = RowOf<'customers'> & { fleetId?: string | null }

/** Tie one customer account to a fleet partner this workshop is linked to
 *  (`PUT /partner-fleet/accounts`).
 *
 *  The server holds three rules and this form mirrors them so the user is not
 *  sent into a refusal: the partner must be an ACTIVE fleet link, the fleet
 *  record must exist, and the customer must already belong to that fleet
 *  record (`customers.fleetId`). A customer that belongs to no fleet record
 *  cannot be tied from here; the fleet record is chosen on the customer first.
 *
 *  Tying again replaces the earlier tie for that partner: one partner, one
 *  account. Said before saving, because it moves what the fleet can see. */
export function TieAccountModal({
  open,
  onClose,
  customerId,
}: {
  open: boolean
  onClose: () => void
  /** Fixes the customer (the customer screen's panel). Omit to choose one. */
  customerId?: string
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const online = useOnline()
  const errorText = useFleetErrorText()

  const links = useFleetRead('partner-links', () => fleetWorkshop!.partnerLinks())
  const fleets = useCollection('fleets', { pageSize: MAX_PAGE_SIZE }, { enabled: open })
  const customers = useCollection('customers', { pageSize: MAX_PAGE_SIZE }, { enabled: open })

  const partners = (links.data ?? []).filter((l) => l.partnerKind === 'fleet' && l.status === 'active')
  const fixed = customerId ? ((customers.data ?? []) as Customer[]).find((c) => rowId(c) === customerId) : undefined

  const [partnerOrgId, setPartnerOrgId] = useState('')
  const [fleetPick, setFleetPick] = useState('')
  const [customerPick, setCustomerPick] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const fleetId = fixed ? (fixed.fleetId ?? '') : fleetPick
  const customerChoice = customerId ?? customerPick
  const members = useMemo(
    () => ((customers.data ?? []) as Customer[]).filter((c) => fleetId !== '' && c.fleetId === fleetId),
    [customers.data, fleetId],
  )
  const fixedWithoutFleet = Boolean(customerId) && Boolean(fixed) && !fixed?.fleetId
  const ready = partnerOrgId !== '' && fleetId !== '' && customerChoice !== ''

  async function save() {
    if (!ready || !fleetWorkshop) return
    setBusy(true)
    setError(null)
    try {
      await fleetWorkshop.tieAccount({ partnerOrgId, fleetId, customerId: customerChoice })
      void client.invalidateQueries({ queryKey: FLEET_KEY })
      toast.show({ title: t('Account tied to the fleet') })
      onClose()
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  const blocked = !online ? t('You are offline') : !fleetWorkshop ? t('This needs the live API') : null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tie a customer account to a fleet"
      icon="Truck"
      variant="crud"
      description={t('The fleet then sees this account’s vehicles, job cards and invoices. Tying again replaces the earlier tie for the same fleet.')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button loading={busy} disabled={!ready || Boolean(blocked)} onClick={() => void save()}>
            {t('Tie account')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {links.isLoading || customers.isLoading || fleets.isLoading ? (
          <p role="status" className="m-0 text-sm text-muted">
            {t('Loading...')}
          </p>
        ) : null}
        {links.isError ? <Alert variant="warning">{t('The linked fleets could not be loaded. Close this and try again.')}</Alert> : null}
        {!links.isLoading && !links.isError && partners.length === 0 ? (
          <Alert variant="info">{t('No fleet is linked to your workshop yet. A fleet links to you first; then you can tie its account here.')}</Alert>
        ) : null}
        {blocked ? <Alert variant="warning">{blocked}</Alert> : null}
        {fixedWithoutFleet ? (
          <Alert variant="warning">
            {t('This customer is not on a fleet record. Put the customer on a fleet account first, then tie it here.')}
          </Alert>
        ) : null}
        {error ? <Alert variant="error">{error}</Alert> : null}

        <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
          {t('Fleet partner')}
          <Select value={partnerOrgId} onChange={(e) => setPartnerOrgId(e.target.value)}>
            <option value="">{t('Choose a fleet partner')}</option>
            {partners.map((p) => (
              <option key={p.partnerOrgId} value={p.partnerOrgId}>
                {p.partnerName}
              </option>
            ))}
          </Select>
        </label>

        {customerId ? (
          <p className="m-0 text-sm text-body">
            <span className="font-semibold text-heading">{t('Customer')}</span> · {fixed?.name ?? ''}
          </p>
        ) : (
          <>
            <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
              {t('Fleet record')}
              <Select
                value={fleetPick}
                onChange={(e) => {
                  setFleetPick(e.target.value)
                  setCustomerPick('')
                }}
              >
                <option value="">{t('Choose a fleet record')}</option>
                {(fleets.data ?? []).map((f) => (
                  <option key={rowId(f)} value={rowId(f)}>
                    {f.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-2 text-sm font-semibold text-heading">
              {t('Customer account')}
              <Select value={customerPick} onChange={(e) => setCustomerPick(e.target.value)} disabled={fleetPick === ''}>
                <option value="">{t('Choose a customer account')}</option>
                {members.map((c) => (
                  <option key={rowId(c)} value={rowId(c)}>
                    {c.name}
                  </option>
                ))}
              </Select>
              {fleetPick !== '' && members.length === 0 && !customers.isLoading ? (
                <span className="text-[13px] font-normal text-muted">{t('No customer account belongs to this fleet record yet.')}</span>
              ) : null}
            </label>
          </>
        )}
      </div>
    </Modal>
  )
}
