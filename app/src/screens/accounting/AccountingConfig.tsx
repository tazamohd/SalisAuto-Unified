import { NavLink } from 'react-router'
import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { Icon } from '@/components/ui/Icon'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useFinanceTerms } from '@/lib/finance-terms'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AccountGroupsConfig } from './config/AccountGroupsConfig'
import { DefaultAccountsConfig } from './config/DefaultAccountsConfig'
import { JournalsConfig } from './config/JournalsConfig'
import { PartnersConfig } from './config/PartnersConfig'
import { PaymentTermsConfig } from './config/PaymentTermsConfig'
import { TaxesConfig } from './config/TaxesConfig'

/** Accounting → Configuration (finance F1-09, H6), at `/accounting/configuration`.
 *
 *  Odoo's Configuration menu as one page of tabs: journals, taxes, payment
 *  terms, partners, default accounts and account groups, each read from and
 *  written to its own endpoint, and the F1-08 import from Odoo one link away.
 *  It replaces a card grid of fixed settings that no endpoint stood behind. */
export function AccountingConfig() {
  const { t } = usePreferences()
  const { term } = useFinanceTerms()
  const isMobile = useIsMobile()

  const pages = [
    { id: 'journals', label: term('journals'), content: <JournalsConfig /> },
    { id: 'taxes', label: term('taxes'), content: <TaxesConfig /> },
    { id: 'payment-terms', label: term('paymentTerms'), content: <PaymentTermsConfig /> },
    { id: 'partners', label: term('partners'), content: <PartnersConfig /> },
    { id: 'default-accounts', label: term('defaultAccounts'), content: <DefaultAccountsConfig /> },
    { id: 'account-groups', label: term('accountGroups'), content: <AccountGroupsConfig /> },
  ]

  /* The import link is a full-width tap target of its own on a phone: in
   * the header's action slot it would squeeze the title to a few
   * characters, and it is the one thing on this page that leaves it. */
  const importLink = (
    <NavLink
      to="/accounting/configuration/import-odoo"
      className={
        isMobile
          ? 'inline-flex min-h-touch w-full items-center justify-center gap-2 rounded-lg border border-border px-3 py-1.5 text-label text-salis-blue no-underline hover:no-underline'
          : 'inline-flex min-h-touch items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-label text-salis-blue no-underline hover:no-underline'
      }
    >
      <Icon name="Upload" size={16} aria-hidden />
      {term('importFromOdoo')}
    </NavLink>
  )

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="Settings"
            title="Accounting Settings"
            subtitle={t('Configure accounting defaults and preferences')}
          />
          {importLink}
        </>
      ) : (
        <FeatureHeader
          icon="Settings"
          title={t('Accounting Settings')}
          subtitle={t('Configure accounting defaults and preferences')}
          actions={importLink}
        />
      )}
      <Tabs defaultTab="journals">
        <TabList label="Accounting Settings">
          {pages.map((page) => (
            <Tab key={page.id} id={page.id}>
              {page.label}
            </Tab>
          ))}
        </TabList>
        {pages.map((page) => (
          <TabPanel key={page.id} id={page.id} className="pt-4">
            {page.content}
          </TabPanel>
        ))}
      </Tabs>
    </div>
  )
}
