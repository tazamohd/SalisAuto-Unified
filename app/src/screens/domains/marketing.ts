import type { DomainScreens } from '../registry'
import { MarketingHub } from '../marketing/MarketingHub'
import { MarketingAutomation } from '../marketing/MarketingAutomation'
import { LoyaltyProgram } from '../marketing/LoyaltyProgram'
import { GoogleMyBusiness } from '../marketing/GoogleMyBusiness'
import { SocialMediaIntegration } from '../marketing/SocialMediaIntegration'
import { SocialMediaMonitoring } from '../marketing/SocialMediaMonitoring'
import { EmailMarketingCampaigns } from '../marketing/EmailMarketingCampaigns'
// ── BLK-013 wave 2 · pack AG ──
import { CustomerLoyalty } from '../marketing/CustomerLoyalty'
import { ReferralProgram } from '../marketing/ReferralProgram'
// ── MM-11: promotions and discount codes ──
import { DiscountCodes } from '../marketing/DiscountCodes'

export const SCREENS: DomainScreens = {
  'Marketing-Hub': MarketingHub,
  'Marketing-Automation': MarketingAutomation,
  'Loyalty-Program': LoyaltyProgram,
  'Google-My-Business': GoogleMyBusiness,
  'Social-Media-Integration': SocialMediaIntegration,
  'Social-Media-Monitoring': SocialMediaMonitoring,
  'Email-Marketing-Campaigns': EmailMarketingCampaigns,
  // ── BLK-013 wave 2 · pack AG ──
  // Graduated from declarative FeatureDefs onto the loyalty ledger and referrals.
  'Customer-Loyalty': CustomerLoyalty,
  'Referral-Program': ReferralProgram,
  // ── MM-11 · N32 ──
  // The running offers, read from the server route that owns the caps.
  'Discount-Codes': DiscountCodes,
}
