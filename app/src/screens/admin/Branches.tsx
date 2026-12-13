import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Input } from '@/components/ui/Input'
import { EmptyState, Loading, ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useCollection } from '@/data/useCollection'
import { isLive, type BranchRow } from '@/data/repository'
import { BranchForm } from './BranchForm'
import { BranchCreateForm } from './BranchCreateForm'

interface FixtureBranch {
  name: string
  city: string
  staff: string
  bays: string
  revenue: string
  revPct: number
  status: 'active' | 'setup'
  tone: 'blue' | 'sky' | 'navy' | 'orange'
}

const STATUS_PILL: Record<string, [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  setup: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
}

const ICON_BG: Record<string, [string, string]> = {
  blue: ['var(--tint-blue)', 'var(--salis-blue)'],
  sky: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
  navy: ['var(--tint-navy)', 'var(--salis-navy)'],
  orange: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
}

const FIXTURE_BRANCHES: FixtureBranch[] = [
  { name: 'Riyadh Main', city: 'Riyadh · Al-Olaya', staff: '12', bays: '6', revenue: '485K SAR', revPct: 85, status: 'active', tone: 'blue' },
  { name: 'Riyadh North', city: 'Riyadh · Al-Nakheel', staff: '8', bays: '4', revenue: '312K SAR', revPct: 65, status: 'active', tone: 'sky' },
  { name: 'Jeddah Branch', city: 'Jeddah · Al-Safa', staff: '10', bays: '5', revenue: '398K SAR', revPct: 72, status: 'active', tone: 'navy' },
  { name: 'Dammam Branch', city: 'Dammam · Al-Faisaliah', staff: '6', bays: '3', revenue: '180K SAR', revPct: 40, status: 'setup', tone: 'orange' },
]

export function Branches() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const [q, setQ] = useState('')
  /* A card opens its branch for editing — address, phone and the pin that
   * lists it on the public map. Keyed on the id so each opens fresh. */
  const [editing, setEditing] = useState<BranchRow | null>(null)
  /* The add action opens a form of its own; the card keeps the edit form. */
  const [creating, setCreating] = useState(false)
  const mayEdit = isLive && can('dashboard', 'e')
  /* Adding a branch is an administration act (`admin:c` on the server, the
   * same grant "Add staff" takes), not a dashboard one — a branch is an
   * organization-level fact. The button appears for the role that holds it
   * and for nobody else; the server refuses the rest either way.
   *
   * A build with no API behind it shows the button disabled rather than
   * saving nothing quietly: there is no server to create the branch in. */
  const mayCreate = can('admin', 'c')

  const liveQuery = useCollection('branches')
  const liveBranches = (liveQuery.data ?? []) as readonly BranchRow[]

  const filteredFixture = useMemo(() => {
    if (!q.trim()) return FIXTURE_BRANCHES
    const lower = q.trim().toLowerCase()
    return FIXTURE_BRANCHES.filter(
      (b) => b.name.toLowerCase().includes(lower) || b.city.toLowerCase().includes(lower),
    )
  }, [q])

  const filteredLive = useMemo(() => {
    if (!q.trim()) return liveBranches
    const lower = q.trim().toLowerCase()
    return liveBranches.filter(
      (b) => b.name.toLowerCase().includes(lower) || b.city.toLowerCase().includes(lower),
    )
  }, [q, liveBranches])

  if (isLive && liveQuery.isLoading) return <Loading label={t('Loading branches...')} />
  if (isLive && liveQuery.isError) {
    return <ErrorState description={liveQuery.error?.message} onRetry={() => void liveQuery.refetch()} />
  }

  const showLive = isLive

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Branches"
        titleEn="Branches"
        subtitle="Administration"
        primaryAction={
          mayCreate ? (
            <Button disabled={!isLive} onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Branch')}
            </Button>
          ) : null
        }
      />

      <Input
        icon="Search"
        inputSize="sm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('Search branches...')}
        className="w-full sm:w-72"
        aria-label={t('Search branches')}
      />

      {showLive ? (
        filteredLive.length === 0 ? (
          <Card className="p-4">
            <EmptyState
              icon="MapPin"
              title={t('No branches found')}
              description={t('No branches match the current search.')}
            />
          </Card>
        ) : (
          <div className={isMobile ? 'flex flex-col gap-4' : 'grid grid-cols-3 gap-5'}>
            {filteredLive.map((b) => (
              <Card
                key={b._id ?? b.name}
                className="p-5 transition-all hover:border-salis-blue"
              >
                <div className="mb-3.5 flex items-center gap-2.5">
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-tint-blue">
                    <Icon name="MapPin" size={18} className="text-salis-blue" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="m-0 text-[15px] font-bold text-heading">{b.name}</h2>
                    <p className="m-0 mt-0.5 text-xs text-muted">{b.city}</p>
                  </div>
                  <Badge
                    background={STATUS_PILL[b.isMain ? 'active' : 'active'][0]}
                    color={STATUS_PILL[b.isMain ? 'active' : 'active'][1]}
                  >
                    {t(b.isMain ? 'Main' : 'Active')}
                  </Badge>
                </div>
                {b.address ? <p className="m-0 mb-2 text-xs text-body">{b.address}</p> : null}
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 text-[11px] text-muted">
                    <Icon name={b.latMicro !== null ? 'MapPin' : 'Map'} size={12} />
                    {t(b.latMicro !== null ? 'On the public map' : 'Not on the map yet')}
                  </span>
                  <span className="flex-1" />
                  {mayEdit ? (
                    <Button variant="subtle" size="sm" onClick={() => setEditing(b)}>
                      <Icon name="Pencil" size={13} />
                      {t('Edit')}
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : filteredFixture.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon="MapPin"
            title={t('No branches found')}
            description={t('No branches match the current search.')}
          />
        </Card>
      ) : (
        <div className={isMobile ? 'flex flex-col gap-4' : 'grid grid-cols-3 gap-5'}>
          {filteredFixture.map((b) => {
            const [iconBg, iconFg] = ICON_BG[b.tone]
            const [stBg, stFg] = STATUS_PILL[b.status]
            return (
              <Card
                key={b.name}
                className="cursor-pointer p-5 transition-all hover:border-salis-blue"
              >
                <div className="mb-3.5 flex items-center gap-2.5">
                  <span
                    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"
                    style={{ background: iconBg }}
                  >
                    <Icon name="MapPin" size={18} style={{ color: iconFg }} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="m-0 text-[15px] font-bold text-heading">{b.name}</h2>
                    <p className="m-0 mt-0.5 text-xs text-muted">{t(b.city)}</p>
                  </div>
                  <Badge background={stBg} color={stFg}>
                    {t(b.status)}
                  </Badge>
                </div>
                <div className="flex gap-4 text-[13px] text-muted">
                  <span className="flex items-center gap-1">
                    <Icon name="Users" size={13} />
                    {b.staff}
                  </span>
                  <span className="flex items-center gap-1">
                    <Icon name="Wrench" size={13} />
                    {b.bays} {t('bays')}
                  </span>
                </div>
                <div className="mt-3">
                  <p className="m-0 mb-1 text-[11px] text-muted">{t('Monthly Revenue')}</p>
                  <div className="h-1 overflow-hidden rounded-full bg-chip">
                    <div
                      className="h-full rounded-full bg-salis-gradient-r"
                      style={{ width: `${b.revPct}%` }}
                    />
                  </div>
                </div>
                <p className="m-0 mt-1.5 font-mono text-sm font-bold text-heading" dir="ltr">
                  {b.revenue}
                </p>
              </Card>
            )
          })}
        </div>
      )}

      {editing ? (
        <BranchForm key={editing._id} open branch={editing} onClose={() => setEditing(null)} />
      ) : null}

      {creating ? <BranchCreateForm open onClose={() => setCreating(false)} /> : null}
    </div>
  )
}
