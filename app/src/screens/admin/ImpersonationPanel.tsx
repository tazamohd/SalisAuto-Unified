import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { DATE_TIME, formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RepositoryError } from '@/data/repository'
/* Imported from its own module rather than through `@/data/repository`, which
 * is in the entry chunk: this screen is lazily loaded, so the client belongs
 * in its chunk and not in every first paint. */
import { impersonationApi, type ImpersonationRow } from '@/data/repository/apis-oc07'

/** The ceiling the server enforces (`IMPERSONATION_MAX_MINUTES`). Repeated
 *  here as the form's own bound so the operator is told before the round trip;
 *  the server refuses anything above it regardless, in the schema and again in
 *  a database CHECK. */
const MAX_MINUTES = 240
const DEFAULT_MINUTES = 30

/* Only the brand hues: a live impersonation is the state to act on, so orange;
 * a finished one is ordinary blue. Green and red are forbidden brand-wide. */
const STATE_STYLE: Record<'live' | 'done', readonly [string, string]> = {
  live: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  done: ['var(--tint-blue)', 'var(--salis-blue)'],
}

const startForm = z
  .object({
    userId: z.string().min(1, 'Enter the id of the account to act as.'),
    reason: z.string().min(10, 'Say why this is needed — at least 10 characters.'),
    minutes: z.string().min(1, 'Choose how long.'),
  })
  .refine(
    (values) => {
      const minutes = Number(values.minutes)
      return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES
    },
    { message: `Choose between 1 and ${MAX_MINUTES} minutes.`, path: ['minutes'] },
  )
  .transform((values) => ({
    userId: values.userId.trim(),
    reason: values.reason.trim(),
    minutes: Number(values.minutes),
  }))

type StartFormValues = z.input<typeof startForm>

const EMPTY: StartFormValues = { userId: '', reason: '', minutes: String(DEFAULT_MINUTES) }

/** Support impersonation, from the platform console (OC-07).
 *
 *  Three things, and it is the third that makes the other two mean anything:
 *
 *   1. **Start one.** The account to act as, a reason, and how long. Every
 *      field is required and the reason has a real floor, because the reason is
 *      the only part of the record a reader cannot reconstruct afterwards.
 *   2. **Adopt it.** The server hands back a token pair for a session that runs
 *      *as the tenant user*; this browser becomes that session and lands on the
 *      subject's own home screen with the banner on top. Without this the API
 *      would exist and the feature would be unreachable — which is what a
 *      reviewer found on the first pass.
 *   3. **Read and end them.** The record, both sides named, with a one-click
 *      end on anything still live. The same control is on the banner inside the
 *      impersonated session, so the tenant can stop it too.
 *
 *  Rendered only for a `platform`-scoped role, and only when there is an API to
 *  talk to. Both are display decisions: `requireImpersonationOperator` re-checks
 *  on the server and refuses `owner` and `test` with a 403, so forcing this to
 *  mount buys a control that does not work rather than an authority.
 */
export function ImpersonationPanel() {
  const { t, language, rtl } = usePreferences()
  const { roleMeta, adoptImpersonation } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showHistory, setShowHistory] = useState(false)

  const isPlatform = roleMeta.scope === 'platform'
  const enabled = isPlatform && impersonationApi !== null

  const feed = useQuery<{ rows: ImpersonationRow[] }>({
    queryKey: ['platform', 'impersonation', showHistory],
    /* `activeOnly: false` is sent explicitly rather than omitted, so the
     * history read is the server's documented "everything" rather than a
     * default that might change. */
    queryFn: () => impersonationApi!.list({ limit: 50, activeOnly: !showHistory }),
    enabled,
  })

  const ending = useMutation({
    mutationFn: (id: string) => impersonationApi!.end(id),
    onSuccess: async () => {
      toast.show({ title: t('Impersonation ended') })
      await queryClient.invalidateQueries({ queryKey: ['platform', 'impersonation'] })
    },
    onError: (cause) => {
      toast.show({
        title: t('The impersonation could not be ended.'),
        description: cause instanceof RepositoryError ? cause.message : undefined,
      })
    },
  })

  const form = useZodForm({
    schema: startForm,
    initial: EMPTY,
    async onSubmit(values) {
      const started = await impersonationApi!.start(values)
      /* Becoming the session is the whole point, so it happens before the
       * navigation and before any toast: from here on every request this tab
       * makes is the impersonated one. */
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

  if (!isPlatform) return null

  if (impersonationApi === null) {
    return (
      <Card className="p-4">
        <CardHeader icon="UserCog" title={t('Support Impersonation')} className="mb-3.5" />
        <EmptyState
          icon="UserCog"
          title={t('No platform API in this build')}
          description={t(
            'Acting as a tenant user needs the live API. This build has no server to ask, and nothing is simulated here.',
          )}
        />
      </Card>
    )
  }

  const columns: Column<ImpersonationRow>[] = [
    {
      header: 'Acting as',
      cell: (row) => (
        <div className="min-w-0">
          <p className="m-0 text-[13px] font-medium text-heading">{row.subjectEmail}</p>
          <p className="m-0 text-[11px] text-muted">
            {t(row.subjectRole)} · {row.orgName}
          </p>
        </div>
      ),
    },
    {
      header: 'Operator',
      cell: (row) => <span className="text-[12px] text-muted">{row.actorEmail}</span>,
    },
    {
      header: 'Reason',
      cell: (row) => <span className="text-[12px] text-body">{row.reason}</span>,
    },
    {
      header: 'Window',
      cell: (row) => (
        <span className="whitespace-nowrap text-[12px] text-muted">
          {formatDate(row.startedAt, language, DATE_TIME)} →{' '}
          {formatDate(row.expiresAt, language, DATE_TIME)}
        </span>
      ),
    },
    {
      header: 'State',
      cell: (row) => {
        const tone = STATE_STYLE[row.active ? 'live' : 'done']
        return (
          <Badge background={tone[0]} color={tone[1]}>
            {row.active ? t('Live') : t(row.endedReason ?? 'ended')}
          </Badge>
        )
      },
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
            aria-label={t('End this impersonation now')}
          >
            <Icon name="LogOut" size={13} className={rtl ? 'scale-x-[-1]' : undefined} />
            {t('End now')}
          </Button>
        ) : (
          <span className="text-[12px] text-muted">—</span>
        ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-4">
        <CardHeader icon="UserCog" title={t('Act as a tenant user')} className="mb-3.5" />
        <p className="mb-3.5 text-[13px] text-muted">
          {t(
            'This browser becomes that person’s session for the window you choose. Every action is recorded against both of you, a banner says so for as long as it lasts, and credentials, payments, deletions and account changes are refused throughout.',
          )}
        </p>
        <Form form={form}>
          <FormErrorSummary />
          <Field
            name="userId"
            label="Account to act as"
            required
            hint="The user's id, from the organization's own user list."
          />
          <Field
            name="reason"
            label="Why"
            required
            hint="A ticket reference or the caller's name. Stored on the record and on every audited action."
          />
          <Field
            name="minutes"
            label="For how long (minutes)"
            kind="number"
            required
            /* A literal, not a template carrying MAX_MINUTES: `t()` resolves
             * by exact source string, so an interpolated hint could never
             * have an Arabic entry and would render English in Arabic mode.
             * The ceiling is stated by the validation message instead, which
             * is where it belongs anyway. */
            hint="It ends by itself; you do not have to remember to close it."
          />
          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={form.pending}>
              {form.pending ? t('Starting...') : t('Start acting as this user')}
            </Button>
          </div>
        </Form>
      </Card>

      <Card className="p-4">
        <CardHeader
          icon="History"
          title={t(showHistory ? 'Impersonation history' : 'Live impersonations')}
          action={
            <Button variant="subtle" size="sm" onClick={() => setShowHistory((v) => !v)}>
              {t(showHistory ? 'Show live only' : 'Show all')}
            </Button>
          }
          className="mb-3.5"
        />
        {feed.isLoading ? (
          <Loading />
        ) : feed.isError ? (
          <ErrorState
            title={t('The impersonation record could not be read.')}
            description={feed.error instanceof RepositoryError ? feed.error.message : undefined}
            onRetry={() => void feed.refetch()}
          />
        ) : (feed.data?.rows.length ?? 0) === 0 ? (
          <EmptyState
            icon="UserCog"
            title={t(showHistory ? 'Nobody has been impersonated yet' : 'No live impersonations')}
            description={t('Starting one above adds it here, with both parties named.')}
          />
        ) : (
          <DataTable
            rows={feed.data?.rows ?? []}
            columns={columns}
            rowKey={(row) => row.id}
            caption={t('Impersonations, most recent first')}
          />
        )}
      </Card>
    </div>
  )
}
