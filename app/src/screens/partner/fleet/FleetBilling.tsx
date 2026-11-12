import { useState } from 'react'
import { PartnerEmpty } from '@/components/partner/PartnerStates'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { partnerApi } from '@/data/repository/apis-partner'
import type { FleetBilling as Billing } from '@/data/repository/apis-partner-fleet'
import { usePreferences } from '@/providers/PreferencesProvider'
import { errorText, FleetBoundary, useFleetLoad } from './shared'

/** Statements, invoices, contracts and cost centres (`FLTBilling`).
 *
 *  Everything here is what the linked workshops issued to this fleet's account;
 *  the fleet reads it and cannot change it. Paying online is a boundary: no
 *  payment provider is configured, so the server refuses with a message in both
 *  languages, and that message is shown as it arrives — never a fake receipt. */

type Invoice = Billing['invoices'][number]
type Statement = Billing['statements'][number]
type Contract = Billing['contracts'][number]
type CostCenter = Billing['costCenters'][number]

const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : '—')

function Body({ billing }: { billing: Billing }) {
  const { language, t } = usePreferences()
  const [payNote, setPayNote] = useState<string | null>(null)
  const [paying, setPaying] = useState<string | null>(null)

  async function pay(invoice: Invoice) {
    if (!partnerApi) return
    setPayNote(null)
    setPaying(invoice.id)
    try {
      await partnerApi.fleetPayOnline(invoice.id)
    } catch (cause) {
      setPayNote(errorText(cause, language, t))
    } finally {
      setPaying(null)
    }
  }

  const invoiceColumns: Column<Invoice>[] = [
    { header: 'Invoice', kind: 'id', cell: (i) => i.code },
    { header: 'Workshop', cell: (i) => i.workshopName },
    { header: 'Plate', kind: 'plate', cell: (i) => i.plate ?? '' },
    { header: 'Status', kind: 'status', cell: (i) => i.status },
    { header: 'Due', code: true, cell: (i) => day(i.dueDate) },
    { header: 'Total', kind: 'money', cell: (i) => i.totalHalalas },
    { header: 'Balance', kind: 'money', cell: (i) => i.balanceHalalas },
    {
      header: 'Pay',
      cell: (i) =>
        i.balanceHalalas > 0 ? (
          <Button size="sm" variant="outline" loading={paying === i.id} onClick={() => void pay(i)}>
            {t('Pay online')}
          </Button>
        ) : (
          '—'
        ),
    },
  ]

  const statementColumns: Column<Statement>[] = [
    { header: 'Month', code: true, cell: (s) => s.month },
    { header: 'Workshop', cell: (s) => s.workshopName },
    { header: 'Invoices', code: true, cell: (s) => String(s.invoices), align: 'end' },
    { header: 'Vehicles', code: true, cell: (s) => String(s.vehicles), align: 'end' },
    { header: 'Total', kind: 'money', cell: (s) => s.totalHalalas },
    { header: 'Paid', kind: 'money', cell: (s) => s.paidHalalas },
    { header: 'Balance', kind: 'money', cell: (s) => s.balanceHalalas },
  ]

  const contractColumns: Column<Contract>[] = [
    { header: 'Workshop', cell: (c) => c.workshopName },
    { header: 'Type', cell: (c) => c.contractType ?? '—' },
    { header: 'Status', kind: 'status', cell: (c) => c.contractStatus },
    { header: 'Starts', code: true, cell: (c) => day(c.contractStartDate) },
    { header: 'Ends', code: true, cell: (c) => day(c.contractEndDate) },
    { header: 'Value', align: 'end', cell: (c) => (c.contractValueHalalas === null ? '—' : <Money halalas={c.contractValueHalalas} />) },
  ]

  const centerColumns: Column<CostCenter>[] = [
    { header: 'Cost centre', cell: (c) => c.costCenter ?? t('No cost centre') },
    { header: 'Vehicles', code: true, cell: (c) => String(c.vehicles), align: 'end' },
    { header: 'Invoiced', kind: 'money', cell: (c) => c.invoicedHalalas },
  ]

  const nothing = (title: string) => <PartnerEmpty icon="Receipt" title={t(title)} description={t('What the linked workshops issue appears here.')} />

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Invoices and contracts" titleEn="Invoices and contracts" subtitle="What the linked workshops have billed the fleet." />
      {payNote ? <Alert variant="warning" onDismiss={() => setPayNote(null)}>{payNote}</Alert> : null}
      <Tabs defaultTab="invoices">
        <TabList label="Billing sections">
          <Tab id="invoices">{t('Invoices')}</Tab>
          <Tab id="statements">{t('Statements')}</Tab>
          <Tab id="contracts">{t('Contracts')}</Tab>
          <Tab id="centers">{t('Cost centres')}</Tab>
        </TabList>
        <TabPanel id="invoices" className="pt-4">
          {billing.invoices.length === 0 ? (
            nothing('No invoices yet')
          ) : (
            <DataTable
              caption="Invoices"
              columns={invoiceColumns}
              rows={billing.invoices}
              rowKey={(i) => i.id}
              mobileCard={(i) => (
                <div className="flex flex-col gap-1">
                  <span className="flex justify-between gap-2">
                    <span dir="ltr" className="font-mono font-semibold text-heading">{i.code}</span>
                    <Money halalas={i.balanceHalalas} />
                  </span>
                  <span className="text-sm text-muted" dir="auto">{i.workshopName} · {day(i.dueDate)}</span>
                  {i.balanceHalalas > 0 ? (
                    <Button size="sm" variant="outline" loading={paying === i.id} onClick={() => void pay(i)}>
                      {t('Pay online')}
                    </Button>
                  ) : null}
                </div>
              )}
            />
          )}
        </TabPanel>
        <TabPanel id="statements" className="pt-4">
          {billing.statements.length === 0 ? nothing('No statements yet') : <DataTable caption="Monthly statements" columns={statementColumns} rows={billing.statements} rowKey={(s) => `${s.workshopOrgId}-${s.month}`} minWidth={640} />}
        </TabPanel>
        <TabPanel id="contracts" className="pt-4">
          {billing.contracts.length === 0 ? nothing('No contracts yet') : <DataTable caption="Contracts" columns={contractColumns} rows={billing.contracts} rowKey={(c) => c.workshopOrgId} minWidth={640} />}
        </TabPanel>
        <TabPanel id="centers" className="pt-4">
          {billing.costCenters.length === 0 ? nothing('No cost centres yet') : <DataTable caption="Spending by cost centre" columns={centerColumns} rows={billing.costCenters} rowKey={(c) => c.costCenter ?? ''} />}
        </TabPanel>
      </Tabs>
    </div>
  )
}

export function FleetBilling() {
  const load = useFleetLoad((api) => api.fleetBilling())
  return <FleetBoundary load={load}>{(billing) => <Body billing={billing} />}</FleetBoundary>
}
