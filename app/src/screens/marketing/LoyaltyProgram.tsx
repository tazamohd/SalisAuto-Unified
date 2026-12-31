import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas, typedHalalas } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import { loyaltyApi, RepositoryError, type LoyaltySettingsView, type LoyaltySummary } from '@/data/repository'
import { ApiRequiredNotice, Note, Points } from './crm-loyalty-ui'

const SETTINGS_KEY = ['crm-loyalty', 'settings'] as const
const SUMMARY_KEY = ['crm-loyalty', 'summary'] as const

/** Loyalty Program (BLK-013 wave 2). Showed an honest `GapCard` naming a
 *  `loyaltyProgram` collection that did not exist; nothing in the schema held
 *  a point.
 *
 *  It now reads the program the server owns (`server/src/routes/loyalty.ts`):
 *  the org's earn rate and tiers (`GET /crm/loyalty/settings`) and whole-program
 *  totals over the append-only points ledger (`GET /crm/loyalty/summary`,
 *  §A10 — counted over every entry, not a page of members). Customer-by-customer
 *  balances live on the Customer Loyalty screen.
 *
 *  **The rate is money, so it is integer halalas.** "Spend per point" is typed
 *  in SAR and stored as halalas; the server computes `floor(paid / rate)` on
 *  each paid invoice — this screen never computes a point.
 *
 *  **Named as absent, not zeroed:** point expiry. Nothing records an expiry
 *  policy, so there is no "expiring soon" tile.
 *
 *  Editing the program is gated on `settings:e` (owner, manager, superadmin),
 *  the module that governs org configuration; viewing on `crm:v`. */
export function LoyaltyProgram() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const header = isMobile ? (
    <MobilePageHeader icon="Award" title={t('Loyalty Program')} subtitle={t('Earn rate, tiers and program totals')} />
  ) : (
    <PageHeader icon="Award" title={t('Loyalty Program')} subtitle={t('Earn rate, tiers and program totals')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const settings = useQuery<LoyaltySettingsView>({
    queryKey: SETTINGS_KEY,
    queryFn: () => loyaltyApi!.settings(),
    enabled: loyaltyApi !== null,
  })
  const summary = useQuery<LoyaltySummary>({
    queryKey: SUMMARY_KEY,
    queryFn: () => loyaltyApi!.summary(),
    enabled: loyaltyApi !== null,
  })

  if (loyaltyApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="Award"
          title="The loyalty program needs the live API"
          description="Points live in a server-side ledger. This build has no API, so no rate, tier or balance is shown rather than an invented one."
          endpoint="crm/loyalty/settings"
        />
      </div>
    )
  }

  if (settings.isLoading || summary.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <Loading label={t('Reading the loyalty program…')} />
        </Card>
      </div>
    )
  }

  if (settings.error || summary.error || !settings.data || !summary.data) {
    const error = settings.error ?? summary.error
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState
            title={t('Could not read the loyalty program')}
            description={error?.message}
            onRetry={() => {
              void settings.refetch()
              void summary.refetch()
            }}
          />
        </Card>
      </div>
    )
  }

  const totals = summary.data
  const kpis = [
    { label: t('Members'), value: totals.members.toLocaleString('en-US'), icon: 'Users' },
    { label: t('Points Outstanding'), value: totals.outstandingPoints.toLocaleString('en-US'), icon: 'Coins' },
    { label: t('Points Earned'), value: totals.earnedPoints.toLocaleString('en-US'), icon: 'Gift' },
    { label: t('Points Redeemed'), value: totals.redeemedPoints.toLocaleString('en-US'), icon: 'Award' },
  ]

  return (
    <div className={shell}>
      {header}
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4'}>
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
        ))}
      </div>
      <Note title="Totals cover the whole ledger">
        {t('Counted by the server over every entry. Point expiry is not tracked — no expiry policy is recorded — so nothing is shown as expiring.')}
      </Note>
      <ProgramSettings settings={settings.data} />
    </div>
  )
}

interface TierDraft {
  name: string
  minLifetimePoints: string
}

function ProgramSettings({ settings }: { settings: LoyaltySettingsView }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const canEdit = can('settings', 'e')

  const [spendSar, setSpendSar] = useState('')
  const [tiers, setTiers] = useState<TierDraft[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setSpendSar(settings.earnHalalasPerPoint == null ? '' : String(fromHalalas(settings.earnHalalasPerPoint)))
    setTiers(settings.tiers.map((tier) => ({ name: tier.name, minLifetimePoints: String(tier.minLifetimePoints) })))
  }, [settings])

  const rateHalalas = typedHalalas(spendSar)
  const parsedTiers = tiers.map((tier) => ({ name: tier.name.trim(), minLifetimePoints: Number(tier.minLifetimePoints) }))
  const tiersValid = parsedTiers.every((tier) => tier.name && Number.isInteger(tier.minLifetimePoints) && tier.minLifetimePoints >= 0)
  const canSave = canEdit && rateHalalas !== null && rateHalalas > 0 && tiersValid && !saving

  const save = async () => {
    if (!loyaltyApi || rateHalalas === null) return
    setSaving(true)
    try {
      await loyaltyApi.saveSettings({ earnHalalasPerPoint: rateHalalas, tiers: parsedTiers })
      void client.invalidateQueries({ queryKey: ['crm-loyalty'] })
      toast.show({ title: t('Loyalty program saved') })
    } catch (cause) {
      toast.show({
        title: t('Could not save the loyalty program'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="rounded-2xl p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden>
          <Icon name="Settings" size={16} />
        </span>
        <h2 className="text-sm font-semibold text-heading">{t('Program Settings')}</h2>
      </div>

      {!settings.configured ? (
        <p className="mb-4 text-[13px] text-muted">
          {t('No earn rate is set yet, so no invoice can earn points until one is.')}
        </p>
      ) : (
        <p className="mb-4 text-[13px] text-body">
          {t('One point for every')}{' '}
          <span dir="ltr" className="font-mono">{fromHalalas(settings.earnHalalasPerPoint ?? 0).toFixed(2)} SAR</span>{' '}
          {t('of paid spend, rounded down.')}
        </p>
      )}

      <div className="grid gap-4">
        <label className="grid gap-1 text-[13px]">
          <span className="font-medium text-heading">{t('Paid spend per point (SAR)')}</span>
          <Input
            value={spendSar}
            invalid={isUnreadableAmount(spendSar)}
            aria-describedby={isUnreadableAmount(spendSar) ? 'loyalty-spend-error' : undefined}
            onChange={(event) => setSpendSar(event.target.value)}
            inputMode="decimal"
            disabled={!canEdit}
            aria-label={t('Paid spend per point (SAR)')}
            inputSize="sm"
            className="max-w-[200px]"
            dir="ltr"
          />
          <AmountError id="loyalty-spend-error" text={spendSar} />
        </label>

        <div className="grid gap-2">
          <p className="text-[13px] font-medium text-heading">{t('Tiers by lifetime points')}</p>
          {tiers.length === 0 ? <p className="text-[13px] text-muted">{t('No tiers defined.')}</p> : null}
          {tiers.map((tier, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <Input
                value={tier.name}
                onChange={(event) =>
                  setTiers((all) => all.map((row, i) => (i === index ? { ...row, name: event.target.value } : row)))
                }
                disabled={!canEdit}
                placeholder={t('Tier name')}
                aria-label={t('Tier name')}
                inputSize="sm"
                className="min-w-[140px] flex-1"
                maxLength={64}
              />
              <Input
                value={tier.minLifetimePoints}
                onChange={(event) =>
                  setTiers((all) =>
                    all.map((row, i) => (i === index ? { ...row, minLifetimePoints: event.target.value } : row)),
                  )
                }
                disabled={!canEdit}
                inputMode="numeric"
                placeholder={t('From points')}
                aria-label={t('From points')}
                inputSize="sm"
                className="w-[130px]"
                dir="ltr"
              />
              {canEdit ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTiers((all) => all.filter((_, i) => i !== index))}
                  aria-label={t('Remove tier')}
                >
                  <Icon name="Trash2" size={14} />
                </Button>
              ) : null}
            </div>
          ))}
          {canEdit ? (
            <Button
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() => setTiers((all) => [...all, { name: '', minLifetimePoints: '' }])}
            >
              <Icon name="Plus" size={14} /> {t('Add tier')}
            </Button>
          ) : null}
        </div>

        {canEdit ? (
          <Button onClick={() => void save()} disabled={!canSave} className="justify-self-start">
            {saving ? <Loading inline label={t('Saving…')} /> : t('Save Program')}
          </Button>
        ) : (
          <p className="text-[12px] text-muted">{t('Changing the program needs the settings edit permission.')}</p>
        )}
        {settings.tiers.length ? (
          <ul className="grid gap-1 text-[12.5px] text-muted">
            {settings.tiers.map((tier) => (
              <li key={tier.id}>
                {tier.name} — <Points value={tier.minLifetimePoints} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  )
}
