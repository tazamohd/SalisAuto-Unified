import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Field, Form, FormErrorSummary, ServerValidationError, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError } from '@/data/repository'
/* Its own module rather than the `@/data/repository` barrel, as
 * `ImpersonationPanel` does: the client belongs in this lazy chunk. */
import { impersonationApi, type ImpersonationRow } from '@/data/repository/apis-oc07'
import { cn } from '@/lib/cn'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed, useCrTenant } from './data'
import { useActor } from './HealthGroupParts'
import { crHref } from './nav'
import { CrPanel, CrStatRow } from './parts'
import { fill, useCrText } from './text'

/** Shares its prefix with `ImpersonationPanel`'s key, so a start or an end in
 *  either place refreshes both. */
const SUPPORT_SESSIONS_KEY = ['platform', 'impersonation', 'support-recent'] as const
const SUPPORT_SESSIONS_ROOT = ['platform', 'impersonation'] as const

/** The board offers two windows. The server's own ceiling
 *  (`IMPERSONATION_MAX_MINUTES`, 240) is wider and is enforced there. */
const DURATIONS = [
  { value: '30', label: '30 minutes' },
  { value: '60', label: '60 minutes' },
] as const

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

const startForm = z
  .object({
    ticket: z.string().refine((value) => value.trim().length <= 60, 'Keep the ticket reference under 60 characters.'),
    userId: z.string().refine((value) => value.trim().length > 0, 'Enter the id of the account to act as.'),
    reason: z
      .string()
      .refine((value) => value.trim().length >= 10, 'Say why this is needed — at least 10 characters.')
      .refine((value) => value.trim().length <= 400, 'Keep the reason under 400 characters.'),
    minutes: z.string().refine((value) => DURATIONS.some((d) => d.value === value), 'Choose 30 or 60 minutes.'),
  })
  .transform((values) => ({
    ticket: values.ticket.trim(),
    userId: values.userId.trim(),
    reason: values.reason.trim(),
    minutes: Number(values.minutes),
  }))

type StartFormValues = z.input<typeof startForm>

const EMPTY: StartFormValues = { ticket: '', userId: '', reason: '', minutes: '30' }

/** The reason the server stores and the banner prints: the ticket first, when
 *  there is one, so a reader of the record can find the conversation. */
function composeReason(ticket: string, reason: string): string {
  return ticket ? `${ticket} · ${reason}` : reason
}

/** «جلسات الدعم» — start a support session inside a tenant, and read and end
 *  the recent ones (board "6 · جلسة دعم · Support session").
 *
 *  Starting is `POST /platform/impersonation`, exactly as `ImpersonationPanel`
 *  does it: this browser adopts the returned session and lands on the subject's
 *  home screen with the banner on top. Reached from a tenant with
 *  `?tenant=<orgId>`, the account is checked against that tenant after the
 *  server answers — the start body carries no org by design — and a session
 *  opened on an account elsewhere is ended at once, before it is adopted.
 *
 *  With no platform API (`impersonationApi` is null on the fixtures) there is
 *  nothing to start or list, and the screen says so instead of simulating it. */
export function CRSupport() {
  const { t } = usePreferences()
  const [params] = useSearchParams()
  const tenantId = (params.get('tenant') ?? '').trim()
  const tenant = useCrTenant(tenantId)
  const text = useCrText()

  const tenantName = tenant.data ? text.name(tenant.data.tenant) : null
  const tenantHref = tenantId ? crHref('tenant', tenantId) : null
  const tenantMissing = tenant.error instanceof RepositoryError && tenant.error.code === 'not_found'

  return (
    <div className="flex flex-col gap-4 desktop:gap-5">
      <PageHeader
        title={t('Start a support session')}
        titleEn="Start a support session"
        subtitle={t("Enter the tenant's workspace only with a ticket, a reason and a time limit")}
        breadcrumb={
          tenantId
            ? [{ label: tenantName ?? t('Tenant'), to: tenantHref ?? undefined }, { label: t('Support session') }]
            : undefined
        }
      />

      <div className="grid gap-4 desktop:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] desktop:gap-5">
        <StartCard
          tenantId={tenantId}
          tenantName={tenantName}
          tenantLine={
            !tenantId ? (
              <span className="text-muted">{t('No tenant chosen · the account decides where the session opens')}</span>
            ) : tenant.isPending ? (
              <span className="text-muted">{t('Reading the tenant…')}</span>
            ) : tenantMissing ? (
              <span className="text-orange-ink">{t('This tenant was not found')}</span>
            ) : isNotServed(tenant.error) ? (
              <span className="text-muted">{t('This server does not serve tenant profiles yet')}</span>
            ) : tenant.isError ? (
              <span className="text-orange-ink">{t('Could not read the tenant')}</span>
            ) : (
              tenantName
            )
          }
          tenantMissing={tenantMissing}
          people={tenant.data?.people ?? []}
          cancelTo={tenantHref ?? crHref('home') ?? '/control-room'}
        />
      </div>

      <RecentSessions />
    </div>
  )
}

/* ------------------------------------------------------------ start form */

function StartCard({
  tenantId,
  tenantName,
  tenantLine,
  tenantMissing,
  people,
  cancelTo,
}: {
  tenantId: string
  tenantName: string | null
  tenantLine: ReactNode
  tenantMissing: boolean
  people: readonly { id: string; name: string; nameAr: string }[]
  cancelTo: string
}) {
  const { t } = usePreferences()
  const { adoptImpersonation } = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const actor = useActor()
  const text = useCrText()

  const api = impersonationApi
  const off = api === null

  const form = useZodForm({
    schema: startForm,
    initial: EMPTY,
    async onSubmit(values) {
      if (!api) return
      const started = await api.start({
        userId: values.userId,
        reason: composeReason(values.ticket, values.reason),
        minutes: values.minutes,
      })
      /* The start body names no org (the contract refuses one), so the tenant
       * is checked here, after the fact, and before this browser becomes the
       * session: a session on an account in another tenant is ended unused. */
      if (tenantId && started.user.orgId !== tenantId) {
        try {
          await api.end(started.impersonation.id)
        } catch (cause) {
          await queryClient.invalidateQueries({ queryKey: SUPPORT_SESSIONS_ROOT })
          throw new ServerValidationError(
            {
              userId:
                'This account is not in this tenant, and the session it opened could not be ended. End it from Recent sessions below.',
            },
            cause instanceof Error ? cause.message : undefined,
          )
        }
        await queryClient.invalidateQueries({ queryKey: SUPPORT_SESSIONS_ROOT })
        throw new ServerValidationError({
          userId: 'This account is not in this tenant. The session was ended at once and nothing was done in it.',
        })
      }
      adoptImpersonation({
        accessToken: started.accessToken,
        refreshToken: started.refreshToken,
        expiresIn: started.expiresIn,
        user: {
          id: started.user.id,
          email: started.user.email,
          name: started.user.name,
          role: started.user.role as never,
          baseRole: started.user.baseRole as never,
          orgId: started.user.orgId,
          branchId: started.user.branchId,
        },
      })
      navigate('/dashboard', { replace: true })
    },
  })

  const ticket = String(form.values.ticket ?? '').trim()
  const reason = String(form.values.reason ?? '').trim()
  const minutes = Number(form.values.minutes) || 30
  const disabled = off || tenantMissing

  return (
    <>
      <CrPanel title={t('Session details')}>
        {off ? (
          <EmptyState
            icon="Server"
            title={t('No platform API in this build')}
            description={t(
              'Support sessions are started and listed by the live platform API. This build has no server to ask, so none can be started or listed here, and nothing is simulated.',
            )}
          />
        ) : null}
        <CrStatRow label={t('Tenant')} value={tenantLine} />
        <Form form={form}>
          <FormErrorSummary />
          <Field
            name="ticket"
            label="Ticket reference"
            optional
            disabled={disabled}
            hint="Written at the start of the reason, so the record leads back to the conversation."
          />
          <Field
            name="userId"
            label="Account to act as"
            required
            disabled={disabled}
            hint="The user's id, from the tenant's own user list."
          />
          {people.length > 0 && !disabled ? (
            <div role="group" aria-label={t('People in this tenant')} className="-mt-1 mb-3 flex flex-wrap gap-2">
              {people.map((person) => {
                const name = text.name(person)
                const on = form.values.userId === person.id
                return (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={on}
                    aria-label={fill(t('Act as {name}'), { name })}
                    onClick={() => form.setValue('userId', person.id)}
                    className={cn(
                      'inline-flex h-8 cursor-pointer items-center rounded-full px-3 text-xs font-semibold',
                      FOCUS,
                      on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border border-border bg-card text-body',
                    )}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
          ) : null}
          <Field
            name="reason"
            label="Reason"
            kind="textarea"
            required
            disabled={disabled}
            hint="At least 10 characters. Stored on the record and shown on the banner."
          />
          <Field name="minutes" label="Duration" kind="select" required disabled={disabled} options={DURATIONS} />
          <p className="m-0 mb-3 text-[13px] text-muted">
            {t('Starting replaces your own session in this browser with theirs until it ends.')}
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link
              to={cancelTo}
              className={cn('inline-flex h-11 items-center rounded-md px-4 text-sm font-semibold text-link hover:bg-blue-tint', FOCUS)}
            >
              {t('Cancel')}
            </Link>
            <Button type="submit" size="lg" disabled={disabled || form.pending} loading={form.pending} loadingLabel={t('Starting...')}>
              <Icon name="UserCog" size={16} />
              {t('Start session')}
            </Button>
          </div>
        </Form>
      </CrPanel>

      <div className="flex flex-col gap-4 desktop:gap-5">
        <CrPanel title={t('Preview inside the tenant')}>
          <p className="m-0 text-[13px] text-muted">
            {t('The banner the session carries from its first screen to its last:')}
          </p>
          <div
            role="note"
            aria-label={t('Banner preview')}
            className="flex items-start gap-2.5 rounded-md border border-orange-tint-border bg-orange-tint px-3 py-2.5 text-sm text-orange-ink"
          >
            <Icon name="AlertTriangle" size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p className="m-0">
              <strong className="font-semibold">{t('Acting as your account')}:</strong> {actor.name}.{' '}
              <span className="text-heading">
                {reason ? composeReason(ticket, reason) : t('The reason you give appears here.')}
              </span>{' '}
              {fill(t('Ends in {count} minutes.'), { count: minutes })}
            </p>
          </div>
          <CrStatRow label={t('Tenant')} value={tenantName ?? t('The account’s own tenant')} />
          <CrStatRow label={t('Duration')} value={fill(t('{count} minutes'), { count: minutes })} />
          <CrStatRow label={t('Operator')} value={actor.name} />
        </CrPanel>

        <CrPanel title={t('Guardrails')}>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-sm text-body">
            {[
              t('Every session is recorded with its reason, the operator and the person acted as, and the tenant’s own audit log names you as the actor.'),
              t('The window is time-boxed: the session ends by itself, and the server refuses anything longer than 240 minutes.'),
              t('The session carries a banner the whole time, naming you, the reason and the time left, with a control that ends it.'),
              t('Ending the session signs this browser out; you sign in again as yourself.'),
            ].map((line) => (
              <li key={line} className="flex items-start gap-2 border-t border-border pt-2.5 first:border-t-0 first:pt-0">
                <Icon name="ShieldCheck" size={16} className="mt-0.5 shrink-0 text-salis-blue" aria-hidden="true" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </CrPanel>
      </div>
    </>
  )
}

/* ------------------------------------------------------- recent sessions */

function stateLabel(row: ImpersonationRow, t: (source: string) => string): string {
  if (row.active) return t('Live')
  if (row.endedReason === 'revoked') return t('Revoked')
  if (row.endedReason === 'ended') return t('Ended')
  return t('Expired')
}

function RecentSessions() {
  const { t, language, rtl } = usePreferences()
  const toast = useToast()
  const queryClient = useQueryClient()
  const api = impersonationApi

  const feed = useQuery<{ rows: ImpersonationRow[] }>({
    queryKey: SUPPORT_SESSIONS_KEY,
    queryFn: () => api!.list({ limit: 50, activeOnly: false }),
    enabled: api !== null,
  })

  const ending = useMutation({
    mutationFn: (id: string) => api!.end(id),
    onSuccess: async () => {
      toast.show({ title: t('Support session ended') })
      await queryClient.invalidateQueries({ queryKey: SUPPORT_SESSIONS_ROOT })
    },
    onError: (cause) => {
      toast.show({
        title: t('The support session could not be ended.'),
        description: cause instanceof RepositoryError ? cause.message : undefined,
      })
    },
  })

  const columns: Column<ImpersonationRow>[] = [
    { header: 'Operator', cell: (row) => <span className="text-[13px] text-body">{row.actorEmail}</span> },
    { header: 'Person', cell: (row) => <span className="text-[13px] font-medium text-heading">{row.subjectEmail}</span> },
    { header: 'Tenant', cell: (row) => <span className="text-[13px] text-body">{row.orgName}</span> },
    { header: 'Reason', cell: (row) => <span className="text-[12px] text-body">{row.reason}</span> },
    {
      header: 'Started',
      cell: (row) => <span className="whitespace-nowrap text-[12px] text-muted">{formatDate(row.startedAt, language, DATE_TIME)}</span>,
    },
    {
      header: 'Expires / ended',
      cell: (row) => (
        <span className="whitespace-nowrap text-[12px] text-muted">{formatDate(row.endedAt ?? row.expiresAt, language, DATE_TIME)}</span>
      ),
    },
    {
      header: 'State',
      cell: (row) => <StatusChip tone={row.active ? 'attention' : 'progress'}>{stateLabel(row, t)}</StatusChip>,
    },
    {
      header: 'Actions',
      cell: (row) =>
        row.active ? (
          <Button
            variant="subtle"
            size="sm"
            onClick={() => ending.mutate(row.id)}
            disabled={ending.isPending}
            aria-label={fill(t('End the session on {email}'), { email: row.subjectEmail })}
          >
            <Icon name="LogOut" size={13} className={rtl ? 'scale-x-[-1]' : undefined} />
            {t('End')}
          </Button>
        ) : (
          <span className="text-[12px] text-muted">—</span>
        ),
    },
  ]

  return (
    <CrPanel title={t('Recent sessions')}>
      {api === null ? (
        <EmptyState
          icon="History"
          title={t('No session record in this build')}
          description={t('The record of support sessions is read from the live platform API. Nothing is listed here rather than an invented history.')}
        />
      ) : feed.isPending ? (
        <Card className="p-6">
          <Loading label={t('Reading support sessions…')} />
        </Card>
      ) : feed.isError ? (
        <ErrorState
          title={t('The support session record could not be read.')}
          description={feed.error instanceof RepositoryError ? feed.error.message : undefined}
          onRetry={() => void feed.refetch()}
        />
      ) : feed.data.rows.length === 0 ? (
        <EmptyState
          icon="UserCog"
          title={t('No support sessions yet')}
          description={t('A session started above appears here, with both people named.')}
        />
      ) : (
        <DataTable
          rows={feed.data.rows}
          columns={columns}
          rowKey={(row) => row.id}
          caption={t('Support sessions, most recent first')}
        />
      )}
    </CrPanel>
  )
}
