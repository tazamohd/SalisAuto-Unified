import { useState, type FormEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import type { StatusTone } from '@/components/ui/StatusChip'
import { RepositoryError } from '@/data/repository'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import { CR_MAX_COMMISSION_PCT } from '@/data/repository/apis-control-room-tenants'
import type { CrPartnerKind, CrPartnerProgram, CrPartnerRow, CrPartners as CrPartnersData, CrPartnerStatus } from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotServed, useCrPartners, useCrTenantsActions } from './data'
import { crHref } from './nav'
import { CrFilterCards, CrLinkRow, CrMobileActionBar, CrPanel, CrRecordRow, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrText, useCrTenantsText } from './text'

type PartnersFilter = 'all' | 'agents' | 'franchises' | 'due'

const KINDS: readonly CrPartnerKind[] = ['agent', 'franchise', 'technology']
const numbers = (n: number) => n.toLocaleString('en-US')

const STATUS_TONE: Readonly<Record<CrPartnerStatus, StatusTone>> = {
  active: 'done',
  negotiating: 'attention',
  applied: 'attention',
  under_review: 'progress',
  invited: 'neutral',
}

const hasDue = (p: CrPartnerRow) => (p.commissionDueHalalas ?? 0) > 0

/** «الشركاء والوكلاء» — sales agents, franchise groups and technology
 *  partners (CRPartners.Web / .iOS): what each brings, the commission it is
 *  owed, and the programme's terms.
 *
 *  Each line's one action — approve a commission, send a franchise offer, open
 *  an application — becomes its outcome in place with Undo on the toast.
 *  «شريك جديد» opens the drawer that creates a partner and its referral link.
 *  An application's check is the automatic one (CR number format, duplicates),
 *  never a government verification. The live server has no partner routes
 *  yet, so a live build says so. */
export function CRPartners() {
  const { t } = usePreferences()
  const partners = useCrPartners()

  if (partners.isPending) {
    return (
      <>
        <PartnersHeader />
        <Card className="p-6">
          <Loading label={t('Reading the partners…')} />
        </Card>
      </>
    )
  }

  if (partners.isError) {
    return (
      <>
        <PartnersHeader />
        <Card className="p-4">
          {isNotServed(partners.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve partners yet')}
              description={t('Partners and their commissions are read from the platform API. Nothing is shown here rather than invented partners.')}
            />
          ) : (
            <ErrorState title={t('Could not read the partners')} onRetry={() => void partners.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <PartnersBody data={partners.data} />
}

function PartnersHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Partners & resellers')}
      titleEn="Partners & resellers"
      subtitle={t('Sales agents and franchise groups · commissions and the workshops they bring')}
      primaryAction={action}
    />
  )
}

function PartnersBody({ data }: { data: CrPartnersData }) {
  const { t, language, rtl } = usePreferences()
  const text = useCrText()
  const words = useCrTenantsText()
  const say = useUndoToast()
  const { partnerAction } = useCrTenantsActions()
  const [filter, setFilter] = useState<PartnersFilter>('all')
  const [busy, setBusy] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  /* Only the demo store takes these; the live server has no partner route. */
  const demo = controlRoomApi.mode === 'demo'
  const payout = formatDate(data.program.nextPayoutAt, language, { day: 'numeric', month: 'long' })

  const cards = [
    { key: 'all' as const, label: t('Partners'), value: numbers(data.counts.all) },
    { key: 'agents' as const, label: t('Sales agents'), value: numbers(data.counts.agents) },
    { key: 'franchises' as const, label: t('Franchise groups'), value: numbers(data.counts.franchises) },
    { key: 'due' as const, label: t('Commissions due'), value: numbers(data.counts.commissionsDue), attention: true },
  ]

  const shown = data.rows.filter((p) => {
    if (filter === 'agents') return p.kind === 'agent'
    if (filter === 'franchises') return p.kind === 'franchise'
    if (filter === 'due') return hasDue(p)
    return true
  })

  const run = async (partner: CrPartnerRow, result: string) => {
    setBusy(partner.id)
    try {
      const done = await partnerAction.mutateAsync(partner.id)
      say(`${text.name(partner)} · ${result}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  function describe(p: CrPartnerRow): CrActionRowProps {
    const base: CrActionRowProps = {
      title: text.name(p),
      subtitle: [
        /* The line's short kind — «وكيل», «امتياز»; the drawer keeps the full names. */
        words.partnerKindShort(p.kind),
        p.region ? text.name({ name: p.region, nameAr: p.regionAr }) : null,
        p.workshops !== null && p.kind === 'agent' ? fill(t('{count} workshops'), { count: p.workshops }) : null,
        p.branches !== null && p.kind === 'franchise' ? fill(t('{count} branches'), { count: p.branches }) : null,
        p.note ? (rtl ? p.note.textAr || p.note.text : p.note.text) : null,
        p.commissionPct !== null ? fill(t('{pct}% commission'), { pct: p.commissionPct }) : null,
        p.status === 'applied' || p.status === 'under_review'
          ? p.autoChecksPassed
            ? t('Passed the automatic checks')
            : t('Automatic checks need a look')
          : null,
        p.status === 'invited' && p.referralCode ? `${data.program.referralBase}${p.referralCode}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      /* An enterprise-plan partner carries the plan chip «مؤسسات», not a
       * status chip, the way the board writes it. */
      chip:
        p.tenantPlan === 'enterprise'
          ? { label: t('Enterprises'), tone: 'progress' }
          : { label: words.partnerStatus(p.status), tone: STATUS_TONE[p.status] },
      value: hasDue(p)
        ? formatHalalas(p.commissionDueHalalas as number, { bare: true })
        : p.contractHalalas !== null
          ? formatHalalas(p.contractHalalas, { bare: true })
          : undefined,
    }
    const offer = (label: string, result: string) =>
      demo ? { label, busy: busy === p.id, onClick: () => void run(p, result) } : undefined

    if (hasDue(p)) {
      const result = fill(t('Approved · paid out {date}'), { date: payout })
      return p.commissionApprovedAt ? { ...base, outcome: result } : { ...base, action: offer(t('Approve commission'), result) }
    }
    if (p.status === 'negotiating') {
      return p.offerSentAt ? { ...base, outcome: t('Offer sent') } : { ...base, action: offer(t('Send offer'), t('Offer sent')) }
    }
    if (p.status === 'applied') return { ...base, action: offer(t('Open the review'), t('Review opened')) }
    if (p.status === 'under_review') return { ...base, outcome: t('Review opened') }
    return base
  }

  const newPartner = demo ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Plus" size={18} />
      {t('New partner')}
    </Button>
  ) : undefined

  const also = [
    crHref('tenants') ? { to: crHref('tenants') as string, title: t('Tenants'), caption: t('Every workshop on the platform') } : null,
    crHref('billing') ? { to: crHref('billing') as string, title: t('Commission payouts'), caption: t("Paid with the month's invoices") } : null,
  ].filter((x): x is { to: string; title: string; caption: string } => x !== null)

  return (
    <>
      <PartnersHeader action={newPartner ? <span className="hidden desktop:inline-flex">{newPartner}</span> : undefined} />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Partners & resellers')}>
            {shown.length ? (
              shown.map((p) => <CrRecordRow key={p.id} to={p.tenantId ? crHref('tenant', p.tenantId) : null} {...describe(p)} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <ProgramPanel program={data.program} />
          {also.length ? (
            <CrPanel title={t('Also')}>
              {also.map((x) => (
                <CrLinkRow key={x.to} to={x.to} title={x.title} caption={x.caption} />
              ))}
            </CrPanel>
          ) : null}
        </div>
      </div>

      {newPartner ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('New partner')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {demo ? <NewPartnerDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} program={data.program} /> : null}
    </>
  )
}

function ProgramPanel({ program }: { program: CrPartnerProgram }) {
  const { t } = usePreferences()
  return (
    <CrPanel title={t('Partner programme')}>
      <CrStatRow
        label={t('Agent commission')}
        value={fill(t('{first}% the first year · {later}% after'), { first: program.firstYearPct, later: program.laterPct })}
      />
      <CrStatRow
        label={t('Minimum')}
        value={fill(t('{count} workshops in {months} months'), { count: program.minimumWorkshops, months: program.minimumMonths })}
      />
      <CrStatRow label={t('Referral link')} value={`${program.referralBase}…`} mono />
    </CrPanel>
  )
}

/** «شريك جديد» — name, type, commission and region; creates the partner with
 *  its referral code and Undo on the toast. */
function NewPartnerDrawer({ open, onClose, program }: { open: boolean; onClose: () => void; program: CrPartnerProgram }) {
  const { t } = usePreferences()
  const words = useCrTenantsText()
  const say = useUndoToast()
  const { createPartner } = useCrTenantsActions()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CrPartnerKind>('agent')
  const [commission, setCommission] = useState(String(program.firstYearPct))
  const [region, setRegion] = useState('')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)

  const reset = () => {
    setName('')
    setKind('agent')
    setCommission(String(program.firstYearPct))
    setRegion('')
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const pct = Number(commission.trim())
    if (!name.trim()) return setError({ field: 'name', message: t('Write the partner’s name.') })
    if (!commission.trim() || !Number.isInteger(pct) || pct < 0 || pct > CR_MAX_COMMISSION_PCT) {
      return setError({ field: 'commissionPct', message: fill(t('The commission is a whole number from 0 to {max}.'), { max: CR_MAX_COMMISSION_PCT }) })
    }
    if (!region.trim()) return setError({ field: 'region', message: t('Name the region the partner covers.') })
    setError(null)
    try {
      const created = await createPartner.mutateAsync({ name, kind, commissionPct: pct, region })
      say(
        fill(t('{name} created · referral link {link}'), {
          name: created.partner.name,
          link: `${program.referralBase}${created.partner.referralCode ?? ''}`,
        }),
        created.undo,
      )
      reset()
      onClose()
    } catch (cause) {
      setError({
        field: cause instanceof RepositoryError ? cause.field : undefined,
        message: t('The partner was not created. Try again.'),
      })
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('New partner')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Name')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={error?.field === 'name' || undefined} maxLength={120} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Type')}</span>
        <ChipGroup label={t('Type')}>
          {KINDS.map((code) => (
            <Chip key={code} label={words.partnerKind(code)} selected={kind === code} onToggle={() => setKind(code)} />
          ))}
        </ChipGroup>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Commission %')}</span>
          <Input
            dir="ltr"
            inputMode="numeric"
            value={commission}
            onChange={(e) => setCommission(e.target.value)}
            aria-invalid={error?.field === 'commissionPct' || undefined}
            maxLength={2}
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Region')}</span>
          <Input value={region} onChange={(e) => setRegion(e.target.value)} aria-invalid={error?.field === 'region' || undefined} maxLength={80} />
        </label>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={createPartner.isPending} className="mt-2 w-full">
          {t('Create and invite')}
        </Button>
      </form>
    </Drawer>
  )
}
