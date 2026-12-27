import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  restaurantApi,
  type RestaurantCreateBranchInput,
  type RestaurantDerived,
  type RestaurantOrderFlow,
} from '@/data/repository'
import {
  CAPABILITY_GROUPS,
  RESTAURANT_TEMPLATES,
  failureText,
  formatCad,
} from './restaurant-bits'

/** Restaurant management · the branch configuration panel.
 *
 *  A branch is a capability set, not a fixed restaurant type. The operator
 *  turns capabilities on and off; the server derives the staffing, the
 *  stations, the ticket routing, the sessions, the payments and the
 *  promotions from that set and answers with the result.
 *
 *  **Who may call.** The restaurant's own operators, behind the restaurant
 *  scope the server applies to the branch.
 *
 *  **What the browser does NOT compute.** Staffing, stations, ticket routing,
 *  sessions, payments, tips and promotions are drawn exactly as they arrive
 *  in the server's `derived` payload. The one thing the browser does alone
 *  is flip the chip that was clicked, so the panel answers the click before
 *  the server has spoken; the server's profile replaces that answer, and a
 *  refusal puts the chip back.
 *
 *  **Money.** Tips are integer cents in CAD, computed by the server. The
 *  shared `<Money>` component renders SAR only, so this vertical formats CAD
 *  itself (`formatCad`). The browser adds and subtracts nothing. */

export interface RestaurantBranchPanelProps {
  restaurantId: string
  branchId?: string | null
  name?: string
  province?: string
}

interface CapabilityToggle {
  capability: string
  enabled: boolean
}

function profileKey(branchId: string | null) {
  return ['restaurant', 'branch-profile', branchId] as const
}

function flowKey(branchId: string | null) {
  return ['restaurant', 'branch-flow', branchId] as const
}

/** How the branch starts: a template the server clones, or an empty set the
 *  operator fills in chip by chip. Both end in the same branch object. */
function StartFromPanel({
  busy,
  onScratch,
  onTemplate,
}: {
  busy: boolean
  onScratch: () => void
  onTemplate: (templateId: string) => void
}) {
  const { t } = usePreferences()
  const [mode, setMode] = useState<'template' | 'scratch'>('template')
  const [templateId, setTemplateId] = useState('')
  const segment = (on: boolean) =>
    cn(
      'min-h-[36px] cursor-pointer rounded-lg border px-3 text-[13px] font-semibold transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
      on ? 'border-2 border-salis-blue text-heading' : 'border border-border text-body hover:bg-row-hover',
    )
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="m-0 text-[15px] font-bold text-heading">{t('Start from')}</h2>
      <div role="radiogroup" aria-label={t('Start from')} className="flex flex-wrap gap-2">
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'template'}
          onClick={() => setMode('template')}
          className={segment(mode === 'template')}
        >
          {t('Template')}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'scratch'}
          disabled={busy}
          onClick={() => {
            setMode('scratch')
            onScratch()
          }}
          className={segment(mode === 'scratch')}
        >
          {t('Scratch')}
        </button>
      </div>
      {mode === 'template' ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Template to clone')}</span>
          <select
            value={templateId}
            disabled={busy}
            onChange={(event) => {
              const chosen = event.target.value
              setTemplateId(chosen)
              if (chosen) onTemplate(chosen)
            }}
            className="min-h-[40px] rounded-lg border border-border bg-card px-3 text-[13px] text-heading"
          >
            <option value="">{t('Choose a template')}</option>
            {RESTAURANT_TEMPLATES.map((template) => (
              <option key={template.id} value={template.id}>{t(template.label)}</option>
            ))}
          </select>
        </label>
      ) : null}
    </section>
  )
}

/** The capability chips. A chip says whether the server has that capability
 *  on for this branch; pressing it asks the server to change it. */
function CapabilityPanel({
  capabilities,
  disabled,
  onToggle,
}: {
  capabilities: string[]
  disabled: boolean
  onToggle: (capability: string, enabled: boolean) => void
}) {
  const { t } = usePreferences()
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4">
      <h2 className="m-0 text-[15px] font-bold text-heading">{t('Capabilities')}</h2>
      {CAPABILITY_GROUPS.map((group) => (
        <fieldset key={group.id} className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="p-0 text-[13px] font-semibold text-muted">{t(group.label)}</legend>
          <div className="flex flex-wrap gap-2">
            {group.capabilities.map((capability) => {
              const on = capabilities.includes(capability.key)
              return (
                <button
                  key={capability.key}
                  type="button"
                  aria-pressed={on}
                  disabled={disabled}
                  onClick={() => onToggle(capability.key, !on)}
                  className={cn(
                    'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
                    on
                      ? 'border-salis-blue bg-salis-blue text-white'
                      : 'border-border bg-inset text-body hover:bg-row-hover',
                  )}
                >
                  {on ? <Icon name="Check" size={14} strokeWidth={3} /> : null}
                  {t(capability.label)}
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </section>
  )
}

/** The server's tip: a percentage, a Canadian amount, or none. The server's
 *  `tipMode` says which one it is; the browser does not work it out. */
function TipValue({ mode, value }: { mode: RestaurantDerived['tipMode']; value: number | null }) {
  const { t } = usePreferences()
  switch (mode) {
    case 'none':
      return <span className="font-mono text-[13px] text-muted">{t('No tip')}</span>
    case 'percentage':
      return (
        <span className="font-mono text-[13px] text-heading">
          {value === null ? t('Not set') : `${value}%`}
        </span>
      )
    case 'fixed_value':
      return (
        <span className="font-mono text-[13px] text-heading">
          {value === null ? t('Not set') : formatCad(value)}
        </span>
      )
  }
}

/** Everything the server derived for this branch. Nothing here is worked out
 *  in the browser — each panel draws the payload it was given. */
function DerivedPanels({ derived }: { derived: RestaurantDerived }) {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-4">
      {derived.channels.length === 0 ? (
        <EmptyState
          icon="Store"
          title={t('No order channels yet')}
          description={t('This branch takes no orders yet. Turn a channel on above to open it.')}
        />
      ) : null}

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <h3 className="m-0 text-[15px] font-bold text-heading">{t('Staffing')}</h3>
        {derived.staff.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('The server has derived no staff for this branch.')}</p>
        ) : (
          <table aria-label={t('Staffing')} className="w-full text-[13px]">
            <thead>
              <tr className="text-muted">
                <th scope="col" className="text-start font-semibold">{t('Role')}</th>
                <th scope="col" className="text-start font-semibold">{t('Station')}</th>
                <th scope="col" className="text-start font-semibold">{t('Device')}</th>
              </tr>
            </thead>
            <tbody>
              {derived.staff.map((member, index) => (
                <tr
                  key={`${member.role}-${member.station}-${index}`}
                  className="border-t border-border text-heading"
                >
                  <td className="py-1.5">{t(member.role)}</td>
                  <td className="py-1.5">{t(member.station)}</td>
                  <td className="py-1.5">{t(member.device)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <h3 className="m-0 text-[15px] font-bold text-heading">{t('Stations and ticket routing')}</h3>
        {derived.stations.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('The server has routed no station for this branch.')}</p>
        ) : (
          <table aria-label={t('Stations and ticket routing')} className="w-full text-[13px]">
            <thead>
              <tr className="text-muted">
                <th scope="col" className="text-start font-semibold">{t('Station')}</th>
                <th scope="col" className="text-start font-semibold">{t('Ticket')}</th>
                <th scope="col" className="text-start font-semibold">{t('Printer')}</th>
                <th scope="col" className="text-start font-semibold">{t('Items')}</th>
              </tr>
            </thead>
            <tbody>
              {derived.stations.map((station, index) => (
                <tr
                  key={`${station.station}-${index}`}
                  className="border-t border-border text-heading"
                >
                  <td className="py-1.5">{t(station.station)}</td>
                  <td className="py-1.5">{t(station.ticket)}</td>
                  <td className="py-1.5">{t(station.printer)}</td>
                  <td className="py-1.5">{t(station.items)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <h3 className="m-0 text-[15px] font-bold text-heading">{t('Sessions')}</h3>
        {derived.sessions.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('The server has derived no session for this branch.')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {derived.sessions.map((session) => (
              <span
                key={session}
                className="rounded-full border border-border bg-inset px-2.5 py-1 text-[13px] text-heading"
              >
                {t(session)}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <h3 className="m-0 text-[15px] font-bold text-heading">{t('Payments and tips')}</h3>
        {derived.payments.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('The server has derived no payment method for this branch.')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {derived.payments.map((method) => (
              <span
                key={method}
                className="rounded-full border border-border bg-inset px-2.5 py-1 text-[13px] text-heading"
              >
                {t(method)}
              </span>
            ))}
          </div>
        )}
        <dl className="m-0 flex flex-col gap-1 border-t border-border pt-2">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-[13px] text-muted">{t('Tip')}</dt>
            <dd className="m-0">
              <TipValue mode={derived.tipMode} value={derived.tipValue} />
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
        <h3 className="m-0 text-[15px] font-bold text-heading">{t('Promotions')}</h3>
        {derived.promotions.length === 0 ? (
          <p className="m-0 text-[13px] text-muted">{t('The server has derived no promotion for this branch.')}</p>
        ) : (
          <ul className="m-0 flex flex-col gap-2 p-0">
            {derived.promotions.map((promotion, index) => (
              <li
                key={`${promotion.kind}-${index}`}
                className="flex flex-col gap-0.5 rounded-xl border border-border bg-inset p-3"
              >
                <p className="m-0 text-[13px] font-semibold text-heading">{t(promotion.kind)}</p>
                <p className="m-0 text-[13px] text-heading">{t(promotion.effect)}</p>
                <p className="m-0 text-xs text-muted">
                  {t(promotion.scope)} · {t(promotion.frequency)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** The order flow and the tickets it fans out to, as the server routes them
 *  for this branch. The steps are drawn in the order the server sent them. */
function OrderFlowStrip({ flow }: { flow: RestaurantOrderFlow }) {
  const { t } = usePreferences()
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <h3 className="m-0 text-[15px] font-bold text-heading">{t('Order flow')}</h3>
      <ol className="m-0 flex flex-col gap-2 p-0">
        {flow.steps.map((step, index) => (
          <li
            key={step.key}
            className="flex flex-col gap-0.5 border-t border-border pt-2 first:border-t-0 first:pt-0"
          >
            <p className="m-0 text-[13px] font-semibold text-heading">
              <span className="font-mono text-muted">{index + 1}</span> {t(step.label)}
            </p>
            <p className="m-0 text-xs text-muted">{t(step.actor)}</p>
            <p className="m-0 text-[13px] text-muted">{t(step.detail)}</p>
          </li>
        ))}
      </ol>
      {flow.tickets.length === 0 ? null : (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <h4 className="m-0 text-[13px] font-semibold text-heading">{t('Tickets')}</h4>
          {flow.tickets.map((ticket, index) => (
            <p
              key={`${ticket.station}-${index}`}
              className="m-0 font-mono text-[13px] text-muted"
            >
              {t(ticket.station)} → {t(ticket.printer)} · {t(ticket.items)}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}

export function RestaurantBranchPanel({
  restaurantId,
  branchId: initialBranchId,
  name = 'Restaurant branch',
  province = 'ON',
}: RestaurantBranchPanelProps) {
  const { t, language } = usePreferences()
  const queryClient = useQueryClient()
  const api = restaurantApi
  const [branchId, setBranchId] = useState<string | null>(initialBranchId ?? null)
  const [optimistic, setOptimistic] = useState<CapabilityToggle | null>(null)
  const [lastToggle, setLastToggle] = useState<CapabilityToggle | null>(null)
  const [createAttempt, setCreateAttempt] = useState<RestaurantCreateBranchInput | null>(null)

  /* A refusal is the server's answer: show it, and let the operator retry
   * rather than retrying it behind their back. */
  const profile = useQuery({
    queryKey: profileKey(branchId),
    queryFn: async () => {
      if (!api || branchId === null) throw new Error('no branch selected')
      return api.getProfile(branchId)
    },
    enabled: api !== null && branchId !== null,
    retry: false,
  })

  const flow = useQuery({
    queryKey: flowKey(branchId),
    queryFn: async () => {
      if (!api || branchId === null) throw new Error('no branch selected')
      return api.getOrderFlow(branchId)
    },
    enabled: api !== null && branchId !== null,
    retry: false,
  })

  const create = useMutation({
    mutationFn: async (input: RestaurantCreateBranchInput) => {
      if (!api) throw new Error('restaurant api unavailable')
      return api.createBranch(input)
    },
    onSuccess: (created) => setBranchId(created.branchId),
  })

  const toggle = useMutation({
    mutationFn: async (input: CapabilityToggle) => {
      if (!api || branchId === null) throw new Error('no branch selected')
      const next = await api.setCapability(branchId, input.capability, input.enabled)
      return { next, branchId }
    },
    onSuccess: ({ next, branchId: id }) => {
      queryClient.setQueryData(profileKey(id), next)
      setOptimistic(null)
    },
    onError: () => setOptimistic(null),
  })

  const startFromTemplate = (templateId: string) => {
    const input: RestaurantCreateBranchInput = { restaurantId, name, province, templateId }
    setCreateAttempt(input)
    create.mutate(input)
  }

  const startFromScratch = () => {
    const input: RestaurantCreateBranchInput = { restaurantId, name, province, capabilities: [] }
    setCreateAttempt(input)
    create.mutate(input)
  }

  const onToggle = (capability: string, enabled: boolean) => {
    if (toggle.isPending) return
    setOptimistic({ capability, enabled })
    setLastToggle({ capability, enabled })
    toggle.mutate({ capability, enabled })
  }

  /* A build with no API has no branch to show; say nothing rather than a
   * substitute. */
  if (api === null) return null

  const current = profile.data
  const serverCapabilities = current?.capabilities ?? []
  const capabilities = optimistic
    ? optimistic.enabled
      ? serverCapabilities.includes(optimistic.capability)
        ? serverCapabilities
        : [...serverCapabilities, optimistic.capability]
      : serverCapabilities.filter((capability) => capability !== optimistic.capability)
    : serverCapabilities

  return (
    <section aria-labelledby="restaurant-branch-panel" className="flex flex-col gap-4">
      <h1 id="restaurant-branch-panel" className="m-0 text-[15px] font-bold text-heading">
        {t('Branch configuration')}
      </h1>

      {current ? (
        <header className="flex flex-col gap-2 rounded-2xl bg-salis-navy p-4 text-on-navy">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="m-0 text-[15px] font-bold text-on-navy">{t(current.name)}</h2>
              <p className="m-0 text-xs text-on-navy-muted">{t(current.province)}</p>
            </div>
            <span className="shrink-0 rounded-full bg-salis-bright px-2.5 py-1 text-xs font-bold text-salis-navy">
              {t(current.derived.archetype)}
            </span>
          </div>
          <p className="m-0 text-xs text-on-navy-muted">
            {t('Kitchens')} <span className="font-mono">{current.derived.kitchens}</span>
            {' · '}
            {t('Dining tables')} <span className="font-mono">{current.derived.tables}</span>
          </p>
          <MonoId id={current.branchId} className="text-xs font-normal text-on-navy-muted" />
        </header>
      ) : null}

      {branchId !== null && profile.isLoading ? <Loading label={t('Loading...')} /> : null}
      {branchId !== null && profile.isError ? (
        <ErrorState
          description={failureText(profile.error, language, t('The branch could not be loaded.'))}
          onRetry={() => void profile.refetch()}
        />
      ) : null}
      {create.isError ? (
        <ErrorState
          description={failureText(create.error, language, t('The branch could not be created.'))}
          onRetry={() => {
            if (createAttempt) create.mutate(createAttempt)
          }}
        />
      ) : null}

      <StartFromPanel busy={create.isPending} onScratch={startFromScratch} onTemplate={startFromTemplate} />

      {current ? (
        <>
          <CapabilityPanel
            capabilities={capabilities}
            disabled={toggle.isPending}
            onToggle={onToggle}
          />
          {toggle.isError ? (
            <ErrorState
              description={failureText(toggle.error, language, t('The capability could not be changed.'))}
              onRetry={() => {
                if (lastToggle) toggle.mutate(lastToggle)
              }}
            />
          ) : null}
          <DerivedPanels derived={current.derived} />
        </>
      ) : null}

      {flow.data ? <OrderFlowStrip flow={flow.data} /> : null}
      {flow.isError ? (
        <p role="alert" className="m-0 text-xs text-orange-ink">
          {failureText(flow.error, language, t('The order flow could not be loaded.'))}
        </p>
      ) : null}
    </section>
  )
}
