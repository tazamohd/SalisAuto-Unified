/** Words for the Fleet Partner portal's codes.
 *
 *  Rows carry codes (`'over_limit'`, `'sign_off'`, `'wisam_october'`); this
 *  turns each into the reader's language. Every label is a literal string
 *  passed to `t`, one per case, so the Arabic-completeness gate checks each of
 *  them — the same shape as `screens/control-room/text.ts`. */
import { useMemo } from 'react'
import { fill } from '@/screens/control-room/text'
import { usePreferences } from '@/providers/PreferencesProvider'
import type {
  FltAction,
  FltChip,
  FltContractRow,
  FltName,
  FltOutcome,
  FltPersonRow,
  FltStatementRow,
  FltVehicleCaption,
  FltVehicleModel,
  FltWorkshopRow,
  FltHomeLineRow,
  FltApprovalRow,
  FltLinkedWorkshopRow,
  FltCostCenterRow,
} from '@/data/repository/rows-fleet-partner'

export { fill }

export function useFltText() {
  const { t, rtl } = usePreferences()

  return useMemo(() => {
    const name = (row: FltName): string => (rtl ? row.nameAr || row.name : row.name)
    const workshopName = (w: FltWorkshopRow): string => (rtl ? w.nameAr || w.name : w.name)
    const workshopShort = (w: FltWorkshopRow): string => (rtl ? w.shortNameAr || w.shortName : w.shortName)

    const model = (code: FltVehicleModel): string => {
      switch (code) {
        case 'camry':
          return t('Camry')
        case 'elantra':
          return t('Elantra')
        case 'patrol':
          return t('Patrol')
        case 'accent':
          return t('Accent')
        case 'yaris':
          return t('Yaris')
        case 'hilux':
          return t('Hilux')
      }
    }

    const chip = (code: FltChip): string => {
      switch (code) {
        case 'approval':
          return t('Approval')
        case 'in_workshop':
          return t('In the workshop')
        case 'workshop':
          return t('In a workshop')
        case 'insurance':
          return t('Insurance')
        case 'due':
          return t('Due')
        case 'document':
          return t('Document')
        case 'over_limit':
          return t('Over the limit')
        case 'outside_insurance':
          return t('Outside insurance')
        case 'auto':
          return t('Automatic')
        case 'outstanding':
          return t('Outstanding')
        case 'paid':
          return t('Paid')
        case 'active':
          return t('Active')
        case 'manager':
          return t('Manager')
        case 'driver_active':
          return t('Active')
        case 'linked':
          return t('Linked')
        case 'invited':
          return t('Invitation')
      }
    }

    const action = (code: FltAction): string => {
      switch (code) {
        case 'review':
          return t('Review')
        case 'book':
          return t('Book')
        case 'book_inspection':
          return t('Book inspection')
        case 'renew':
          return t('Renew')
        case 'sign_off':
          return t('Approve')
        case 'pay':
          return t('Pay')
        case 'assign_vehicle':
          return t('Assign a vehicle')
        case 'remind':
          return t('Remind')
      }
    }

    const outcome = (code: FltOutcome): string => {
      switch (code) {
        case 'review_opened':
          return t('Review opened')
        case 'booked_sun_wisam':
          return t('Booked Sunday 9:30 · Al-Wisam Workshop')
        case 'booked':
          return t('Booked')
        case 'sent_for_renewal':
          return t('Sent for renewal')
        case 'signed_off_repair_started':
          return t('Approved · repair started')
        case 'signed_off':
          return t('Approved')
        case 'sent_for_payment':
          return t('Sent for payment')
        case 'renewal_requested':
          return t('Renewal request sent')
        case 'hilux_assigned':
          return t('Hilux assigned')
        case 'sent':
          return t('Sent')
      }
    }

    const vehicleCaption = (code: FltVehicleCaption): string => {
      switch (code) {
        case 'driver_camry':
          return t('Driver Fahd Al-Otaibi · 59,600 km · service at 60,000')
        case 'at_wisam_ac':
          return t('At Al-Wisam Workshop · air conditioning')
        case 'at_nukhba_jeddah':
          return t('At Al-Nukhba Center · Jeddah')
        case 'inspection_expires_nov5':
          return t('Periodic inspection expires 5 November')
        case 'claim_fahd':
          return t('Insurance claim · Al-Fahd Workshop')
        case 'insurance_expires_nov12':
          return t('Insurance expires 12 November')
        case 'added':
          return t('Added just now')
      }
    }

    const homeCaption = (code: FltHomeLineRow['caption']): string => {
      switch (code) {
        case 'ac_over_limit':
          return t('AC compressor · over the approval limit 1,500')
        case 'waiting_parts_thu':
          return t('Waiting for parts · delivery Thursday')
        case 'claim_aman':
          return t('Insurance claim · Aman Al-Mustaqbal')
        case 'service_due_400':
          return t('60,000 km service due in 400 km')
        case 'inspection_9_days':
          return t('Periodic inspection expires in 9 days')
      }
    }

    const approvalCaption = (code: FltApprovalRow['caption']): string => {
      switch (code) {
        case 'compressor_breakdown':
          return t('Genuine AC compressor 2,380 · gas and oil 180 · labour 890')
        case 'pads_discs_contract':
          return t('Front pads and discs · contract prices')
        case 'wipers_not_covered':
          return t('Item insurance does not cover: wipers')
        case 'service_within_limit':
          return t('60,000 service · within the limit · approved automatically')
      }
    }

    const month = (code: FltStatementRow['month']): string => {
      switch (code) {
        case 'october':
          return t('October')
        case 'september':
          return t('September')
      }
    }

    const statementCaption = (code: FltStatementRow['caption']): string => {
      switch (code) {
        case 'wisam_october':
          return t('9 visits · 6 vehicles · 30 days credit')
        case 'nukhba_october':
          return t('3 visits')
        case 'paid_oct_2':
          return t('Paid 2 October')
      }
    }

    const contractCaption = (code: FltContractRow['caption']): string => {
      switch (code) {
        case 'wisam_terms':
          return t('12% off labour · genuine parts · ends December 2026')
        case 'nukhba_terms':
          return t('Network prices · 30 days credit')
      }
    }

    const costCenter = (code: FltCostCenterRow['label']): string => {
      switch (code) {
        case 'daily_rental':
          return t('Daily rental')
        case 'corporate_monthly':
          return t('Monthly corporate rental')
      }
    }

    const personCaption = (code: FltPersonRow['caption']): string => {
      switch (code) {
        case 'fleet_manager_limit':
          return t('Fleet manager · approves up to 10,000')
        case 'coordinator_requests_only':
          return t('Maintenance coordinator · requests only')
        case 'finance_above_limit':
          return t('Finance manager · above 10,000')
        case 'driver_camry_link':
          return t('Camry RUH 2290 · WhatsApp link for the odometer and photos')
        case 'no_vehicle':
          return t('No vehicle')
      }
    }

    const linkedCaption = (code: FltLinkedWorkshopRow['caption']): string => {
      switch (code) {
        case 'contract_since_march':
          return t('Contract · linked since March')
        case 'linked':
          return t('Linked')
        case 'invited_not_accepted':
          return t('Invited by you · not accepted yet')
      }
    }

    const requestVehicleCaption = (code: 'camry_due' | 'yaris_inspection' | 'hilux_km'): string => {
      switch (code) {
        case 'camry_due':
          return t('59,600 km · service due')
        case 'yaris_inspection':
          return t('Periodic inspection')
        case 'hilux_km':
          return t('22,400 km')
      }
    }

    const slot = (code: NonNullable<FltWorkshopRow['slot']>): string => {
      switch (code) {
        case 'sun_0930':
          return t('Sunday 9:30')
        case 'mon_1000':
          return t('Monday 10:00')
      }
    }

    /** «متعاقدة · 4.6 · 3 كم · الأحد 9:30» — the workshop line of the request. */
    const workshopLine = (w: FltWorkshopRow): string =>
      [
        w.contracted ? t('Contracted') : t('Not contracted'),
        w.rating,
        fill(t('{km} km'), { km: w.distanceKm }),
        w.slot ? slot(w.slot) : null,
      ]
        .filter(Boolean)
        .join(' · ')

    return {
      name,
      workshopName,
      workshopShort,
      model,
      chip,
      action,
      outcome,
      vehicleCaption,
      homeCaption,
      approvalCaption,
      month,
      statementCaption,
      contractCaption,
      costCenter,
      personCaption,
      linkedCaption,
      requestVehicleCaption,
      slot,
      workshopLine,
    }
  }, [t, rtl])
}
