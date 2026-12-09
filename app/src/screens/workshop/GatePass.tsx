import { useState } from 'react'
import { BackLink } from '@/components/ui/BackLink'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip } from '@/components/ui/StatusChip'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { scanGatePass } from './gate-pass-api'
import { RepositoryError } from '@/data/repository'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'

type Pass = RowOf<'gatePasses'>

/** The barrier — the guard's screen (MM-09).
 *
 *  The delivery sign-off says the customer took the keys; this screen says
 *  when the car actually left. The guard scans the code the customer shows,
 *  and the scan spends the pass: the server moves it from `issued` to `used`
 *  with one conditional `UPDATE`, so a code can release one car and only one
 *  car. A second scan of the same code comes back as a conflict, and this
 *  screen says so rather than looking like a fresh pass.
 *
 *  The list underneath is the barrier's own record of the day — the passes
 *  still waiting to be spent, and the vehicles that have already gone. It
 *  reads the `gatePasses` collection, which is read-only: a pass is issued
 *  at the delivery desk (`WorkshopDelivery.tsx`) and spent here, and nothing
 *  in between can edit it.
 */
export function GatePass() {
  const { t, language, rtl } = usePreferences()
  /* Action-level RBAC (S3-3): issuing and spending a pass are `jobcards:e` on
   * the server. The scanner is hidden, not disabled, from a role without it. */
  const { can } = useSession()
  const mayScan = can('jobcards', 'e')
  const isMobile = useIsMobile()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [scanning, setScanning] = useState(false)
  const [released, setReleased] = useState<Pass | null>(null)

  const passes = useCollection('gatePasses', { pageSize: 25 })
  const rows = (passes.data ?? []) as readonly Pass[]

  async function scan() {
    const trimmed = code.trim()
    if (!trimmed) {
      toast.show({ title: t('Gate pass code required'), error: true })
      return
    }
    setScanning(true)
    try {
      const spent = await scanGatePass(trimmed)
      setReleased(spent)
      setCode('')
      toast.show({
        title: t('Vehicle released'),
        description: `${spent.vehicleLabel ?? t('Vehicle')} — ${spent.jobCardCode ?? ''}`,
      })
      void passes.refetch()
    } catch (error) {
      toast.show({
        title: t('The pass was not accepted'),
        /* The scan refusal keeps the server's own sentence — "already
         * used", "expired" — in the reader's language when it sent both
         * (gate-pass.test.tsx pins the sentence). */
        description:
          error instanceof RepositoryError
            ? refusalMessage(error, rtl)
            : error instanceof Error
              ? error.message
              : t('Unknown error'),
        error: true,
      })
    } finally {
      setScanning(false)
    }
  }

  return (
    <div className="space-y-4">
      <BackLink to="/job-cards" label={t('Back to Job Cards')} />
      <PageHeader
        title="Gate Pass"
        titleEn="Gate Pass"
        subtitle="Scan the pass the customer shows to release their vehicle."
        compact={isMobile}
      />

      {mayScan ? (
        <Card className="p-5">
          <div className="flex items-start gap-2.5">
            <Icon name="ScanLine" size={18} className="mt-0.5 flex-shrink-0 text-link" />
            <div className="min-w-0">
              <p className="font-action text-sm font-semibold text-heading">{t('Scan a gate pass')}</p>
              <p id="gate-pass-help" className="mt-0.5 text-xs text-muted">
                {t('Each pass releases one vehicle. A pass cannot be used twice.')}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void scan()
              }}
              placeholder={t('Gate pass code')}
              aria-label={t('Gate pass code')}
              aria-describedby="gate-pass-help"
              icon="QrCode"
              className="font-mono"
              dir="ltr"
            />
            <Button onClick={() => void scan()} loading={scanning}>
              {t('Release vehicle')}
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-5">
          <p className="m-0 text-sm text-muted">
            {t('This stage cannot be saved from this build: your role does not hold edit on job cards, or no API is configured.')}
          </p>
        </Card>
      )}

      {released ? (
        <Card tint="blue" role="status" className="p-5">
          <div className="flex items-start gap-2.5">
            <Icon name="CircleCheck" size={20} className="mt-0.5 flex-shrink-0 text-blue-ink" />
            <div className="min-w-0">
              <p className="font-action text-sm font-semibold text-heading">{t('Vehicle released')}</p>
              <p className="mt-0.5 text-sm text-body">
                {released.vehicleLabel ?? t('Vehicle')}
                {released.customerName ? ` · ${released.customerName}` : ''}
              </p>
              {released.jobCardCode ? (
                <p className="mt-1">
                  <MonoId id={released.jobCardCode} />
                </p>
              ) : null}
            </div>
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-2.5 border-0 border-b border-solid border-border p-3.5">
          <Icon name="CarFront" size={18} className="flex-shrink-0 text-link" />
          <div className="min-w-0">
            <h2 className="m-0 font-display text-base font-bold text-heading">
              <Bilingual en="Gate passes" />
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {t('Passes issued to vehicles, and the ones that have left the yard.')}
            </p>
          </div>
        </div>

        {passes.isLoading ? (
          <div className="p-4">
            <Loading inline label="Loading gate passes..." />
          </div>
        ) : passes.isError ? (
          <div className="p-4">
            <ErrorState
              title={t("Couldn't load the gate passes")}
              description={passes.error?.message}
              onRetry={() => void passes.refetch()}
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon="QrCode"
              title={t('No gate passes yet')}
              description={t('A pass appears here once an advisor issues one at the delivery desk.')}
            />
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {rows.map((pass, index) => {
              const spent = pass.status === 'used'
              return (
                <li
                  key={pass._id ?? `${pass.jobCardId}-${pass.code}`}
                  className={
                    'flex items-start gap-3 p-3.5 ' +
                    (index ? 'border-0 border-t border-solid border-border ' : '')
                  }
                >
                  <Icon
                    name={spent ? 'CircleCheck' : 'Clock'}
                    size={16}
                    className={'mt-0.5 flex-shrink-0 ' + (spent ? 'text-link' : 'text-muted')}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="m-0 text-sm font-semibold text-heading">
                      {pass.vehicleLabel ?? t('Vehicle')}
                      {pass.customerName ? (
                        <span className="ms-1.5 font-normal text-muted">{pass.customerName}</span>
                      ) : null}
                    </p>
                    <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <MonoId id={pass.jobCardCode ?? pass.jobCardId} />
                      <span dir="ltr" className="font-mono">{pass.code}</span>
                    </p>
                    <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <StatusChip tone={spent ? 'done' : 'progress'}>
                        {spent ? t('Released') : t('Waiting at the gate')}
                      </StatusChip>
                      <span dir="ltr" className="font-mono">
                        {spent
                          ? formatDate(pass.usedAt ?? '', language, DATE_TIME)
                          : `${t('Expires')} ${formatDate(pass.expiresAt, language, DATE_TIME)}`}
                      </span>
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
