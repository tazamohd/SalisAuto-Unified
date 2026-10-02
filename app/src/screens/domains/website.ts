/** Screens owned by agent 17 — Public Website & Landing.
 *
 *  The public marketing site and landing pages, rendered in PublicShell with no
 *  session at all. Every entry here is `ungated`: these pages must render for a
 *  visitor with no session, so they mount entirely outside `RequireAccess`.
 *
 *  Tier A (9): design-authoritative from `project/PublicPortal.*.dc.html`.
 *  Tier B (20): design-system pages composed from the approved section system —
 *  including `PartsAccessories` (formerly the Tier A `Marketplace`, retired
 *  along with its `.dc.html`), `DealsOffers`, `RoiCalculator` and `Security`.
 *  Tier C (3): content/SEO legal pages. */
import type { ComponentType } from 'react'
import type { DomainScreens, ScreenEntry } from '../registry'
import { PublicShell } from '@/components/shell/PublicShell'

import { PublicLanding } from '../public/Landing'
import { PublicAbout } from '../public/About'
import { PublicAccounting } from '../public/Accounting'
import { PublicAI } from '../public/AI'
import { PublicAutomation } from '../public/Automation'
import { PublicBlog } from '../public/Blog'
import { PublicBookDemo } from '../public/BookDemo'
import { PublicCareers } from '../public/Careers'
import { PublicCompanyStory } from '../public/CompanyStory'
import { PublicComparePlans } from '../public/ComparePlans'
import { PublicContact } from '../public/Contact'
import { FindGarage } from '../public/FindGarage'
import { PublicCookiePolicy } from '../public/CookiePolicy'
import { PublicCRM } from '../public/CRM'
import { PublicCustomerPortal } from '../public/CustomerPortalPage'
import { PublicFaq } from '../public/Faq'
import { PublicFeatures } from '../public/Features'
import { PublicFleet } from '../public/Fleet'
import { PublicGettingStarted } from '../public/GettingStarted'
import { PublicIndustries } from '../public/Industries'
import { PublicInsurance } from '../public/Insurance'
import { PublicIntegrations } from '../public/Integrations'
import { PublicLoans } from '../public/Loans'
import { PublicMiniERP } from '../public/MiniERP'
import { PublicPartsAccessories } from '../public/PartsAccessories'
import { PublicDealsOffers } from '../public/DealsOffers'
import { PublicPlatformArchitecture } from '../public/PlatformArchitecture'
import { PublicPricing } from '../public/Pricing'
import { PublicProducts } from '../public/Products'
import { PublicRequestDemo } from '../public/RequestDemo'
import { PublicResources } from '../public/Resources'
import { PublicRoiCalculator } from '../public/RoiCalculator'
import { PublicSecurity } from '../public/Security'
import { PublicServices } from '../public/Services'
import { PublicSolutions } from '../public/Solutions'
import { PublicSpareParts } from '../public/SpareParts'
import { PublicSupplierPortal } from '../public/SupplierPortalPage'
import { PublicSupplyChain } from '../public/SupplyChain'
import { PublicSupport } from '../public/Support'
import { PublicTechnicianPortal } from '../public/TechnicianPortalPage'
import { PublicWorkshop } from '../public/Workshop'
import { PublicPrivacyPolicy } from '../public/PrivacyPolicy'
import { PublicTerms } from '../public/Terms'

const pub = (component: ComponentType): ScreenEntry => ({
  component,
  shell: PublicShell,
  ungated: true,
})

export const SCREENS: DomainScreens = {
  'PublicPortal.Landing': pub(PublicLanding),
  'PublicPortal.About': pub(PublicAbout),
  'PublicPortal.Accounting': pub(PublicAccounting),
  'PublicPortal.AI': pub(PublicAI),
  'PublicPortal.Automation': pub(PublicAutomation),
  'PublicPortal.Blog': pub(PublicBlog),
  'PublicPortal.BookDemo': pub(PublicBookDemo),
  'PublicPortal.Careers': pub(PublicCareers),
  'PublicPortal.CompanyStory': pub(PublicCompanyStory),
  'PublicPortal.ComparePlans': pub(PublicComparePlans),
  'PublicPortal.Contact': pub(PublicContact),
  'PublicPortal.FindGarage': pub(FindGarage),
  'PublicPortal.CRM': pub(PublicCRM),
  'PublicPortal.CustomerPortal': pub(PublicCustomerPortal),
  'PublicPortal.FAQ': pub(PublicFaq),
  'PublicPortal.Features': pub(PublicFeatures),
  'PublicPortal.Fleet': pub(PublicFleet),
  'PublicPortal.GettingStarted': pub(PublicGettingStarted),
  'PublicPortal.Industries': pub(PublicIndustries),
  'PublicPortal.Insurance': pub(PublicInsurance),
  'PublicPortal.Integrations': pub(PublicIntegrations),
  'PublicPortal.Loans': pub(PublicLoans),
  'PublicPortal.MiniERP': pub(PublicMiniERP),
  'PublicPortal.PartsAccessories': pub(PublicPartsAccessories),
  'PublicPortal.DealsOffers': pub(PublicDealsOffers),
  'PublicPortal.Platform': pub(PublicPlatformArchitecture),
  'PublicPortal.Pricing': pub(PublicPricing),
  'PublicPortal.Products': pub(PublicProducts),
  'PublicPortal.RequestDemo': pub(PublicRequestDemo),
  'PublicPortal.Resources': pub(PublicResources),
  'PublicPortal.RoiCalculator': pub(PublicRoiCalculator),
  'PublicPortal.Security': pub(PublicSecurity),
  'PublicPortal.Services': pub(PublicServices),
  'PublicPortal.Solutions': pub(PublicSolutions),
  'PublicPortal.SpareParts': pub(PublicSpareParts),
  'PublicPortal.SupplierPortal': pub(PublicSupplierPortal),
  'PublicPortal.SupplyChain': pub(PublicSupplyChain),
  'PublicPortal.Support': pub(PublicSupport),
  'PublicPortal.TechnicianPortal': pub(PublicTechnicianPortal),
  'PublicPortal.Workshop': pub(PublicWorkshop),
  PrivacyPolicy: pub(PublicPrivacyPolicy),
  TermsConditions: pub(PublicTerms),
  CookiePolicy: pub(PublicCookiePolicy),
}
