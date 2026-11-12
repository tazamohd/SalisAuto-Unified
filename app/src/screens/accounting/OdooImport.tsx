// Design: project/finance-flow/OdooImport.dc.html
import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { BreadcrumbNav } from '@/components/ui/BreadcrumbNav'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/States'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { useWholeCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AccountingMenu, ACCOUNTING_DASHBOARD_ROUTE } from './AccountingMenu'
import {
  dryRunOdooChart,
  FINDING_ACTION,
  OdooFileError,
  VIEW_TYPE,
  type DryRun,
  type FindingAction,
  type FindingKind,
} from './odoo-coa'
import { downloadCsv, toCsv } from './reporting'

/** Import the chart of accounts from Odoo — the finance-flow board 09
 *  (finance F1-08).
 *
 *  Odoo is a third-party system and this screen never calls it: the reader
 *  exports `account.account` from their own Odoo as CSV and picks that file
 *  here. The board's first three steps are real and run in the browser —
 *  upload, column mapping, and a dry run that judges every row by the same
 *  contract schema the account form submits (`odoo-coa.ts`) and checks the
 *  codes against the chart this organization already holds. Nothing is saved.
 *
 *  **What is absent, and named.** The import itself and the tie-out after it.
 *  The server's bulk import (`POST /data-import/:entity`) takes customers,
 *  vehicles and parts only; the Odoo account entity it needs (F1-08 G1/G2,
 *  with the external IDs that let a re-run update rather than duplicate) is
 *  not built, so "Import" is drawn and refused with the reason, never wired
 *  to a loop of single creates that could stop half-way through a chart.
 *  The tie-out compares balances with Odoo's and needs imported opening
 *  balances, which do not exist yet either. The board's "Odoo default
 *  accounts marked zzzz → Archive" finding is that sample file's own
 *  convention, not a rule Odoo has, so it is not guessed at. An `.xlsx`
 *  export is refused with a pointer to CSV: reading a workbook needs a parser
 *  the app does not ship. */

const STAGES = ['Upload', 'Map columns', 'Dry run', 'Import', 'Tie-out'] as const

const FINDING_LABEL: Readonly<Record<FindingKind, string>> = {
  invalid: 'Refused by the account rules',
  'bad-boolean': 'Allow Reconciliation is not True or False',
  'unknown-type': 'Type not recognised',
  'duplicate-code': 'Same code twice in the file',
  'in-chart': 'Code already in your chart',
  'duplicate-name': 'Duplicate name',
  'posting-at-group-level': 'Posting account at group level',
}

const ACTION_LABEL: Readonly<Record<FindingAction, string>> = {
  fix: 'Fix in file',
  review: 'Review',
  keep: 'Keep as is',
}

const ACTION_TONE: Readonly<Record<FindingAction, StatusTone>> = {
  fix: 'attention',
  review: 'attention',
  keep: 'neutral',
}

/** How many codes a finding row lists before it says how many more. */
const CODES_SHOWN = 8

type Loaded = { name: string; csv: string } | { name: string; refused: string }

export function OdooImport() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const chart = useWholeCollection('chartOfAccounts')
  const [file, setFile] = useState<Loaded | null>(null)

  const existing = useMemo(
    () => (chart.data ?? []).map((account) => ({ code: String(account.code), odooExternalId: account.odooExternalId })),
    [chart.data],
  )

  const outcome = useMemo((): { run: DryRun } | { error: string } | null => {
    if (!file || !('csv' in file)) return null
    try {
      return { run: dryRunOdooChart(file.csv, existing) }
    } catch (error) {
      if (error instanceof OdooFileError) return { error: error.message }
      throw error
    }
  }, [file, existing])

  const run = outcome && 'run' in outcome ? outcome.run : null
  const fileError = file && 'refused' in file ? t(file.refused) : outcome && 'error' in outcome ? outcome.error : null
  const stage: (typeof STAGES)[number] = !file
    ? 'Upload'
    : fileError || !run || run.missing.length > 0
      ? 'Map columns'
      : 'Dry run'

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0]
    if (!picked) {
      setFile(null)
      return
    }
    if (!/\.csv$/i.test(picked.name) && picked.type !== 'text/csv') {
      setFile({ name: picked.name, refused: 'Export the chart from Odoo as CSV and choose that file; a workbook cannot be read here.' })
      return
    }
    void picked.text().then((csv) => setFile({ name: picked.name, csv }))
  }

  function downloadReport() {
    if (!run) return
    const csv = toCsv(
      [t('Finding'), t('Action'), t('Accounts'), t('Line'), t('Detail')],
      run.findings.map((finding) => [
        t(FINDING_LABEL[finding.kind]),
        t(ACTION_LABEL[FINDING_ACTION[finding.kind]]),
        finding.codes.join(' '),
        finding.lines.join(' '),
        finding.detail ?? '',
      ]),
    )
    downloadCsv('odoo-chart-dry-run.csv', csv)
  }

  const actions = (
    <>
      <Button variant="secondary" size="md" disabled={!run || run.missing.length > 0} onClick={downloadReport}>
        <Icon name="FileDown" size={15} />
        {t('Dry-run report')}
      </Button>
      <Button
        variant="primary"
        size="md"
        disabled
        title={t('Importing a chart needs the server import for Odoo accounts, which is not built yet. The dry run saves nothing.')}
      >
        <Icon name="Upload" size={15} />
        {t('Import')}
        {run && run.missing.length === 0 ? (
          <span dir="ltr" className="font-mono">
            {run.importable}
          </span>
        ) : null}
      </Button>
    </>
  )

  const upload = (
    <Card className="flex flex-col gap-3 p-5">
      <label className="flex flex-col gap-1.5 text-copy font-semibold text-heading">
        {t('Odoo export file (CSV)')}
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={pickFile}
          className="text-label font-normal text-body file:me-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border file:border-border file:bg-card file:px-4 file:text-heading"
        />
      </label>
      <p className="m-0 text-label text-muted">
        {t('In Odoo, open Accounting › Configuration › Chart of Accounts, select every account and export it as CSV. Nothing is sent to Odoo and nothing is saved here.')}
      </p>
      {file ? (
        <p className="m-0 text-label text-muted">
          {t('Selected file:')}{' '}
          <span dir="ltr" className="font-mono text-body">
            {file.name}
          </span>
        </p>
      ) : null}
      {fileError ? (
        <Alert variant="error" title={t('The file could not be read')}>
          {fileError}
        </Alert>
      ) : !file ? (
        <EmptyState
          icon="FileUp"
          title={t('Choose your Odoo export')}
          description={t('The dry run reads every row and reports what needs a decision before anything is imported.')}
        />
      ) : null}
      {chart.isError ? (
        <p className="m-0 flex items-start gap-1.5 text-label text-orange-ink">
          <Icon name="AlertTriangle" size={13} className="mt-0.5 flex-shrink-0" />
          {t('Your current chart could not be read, so codes already in it are not checked.')}
        </p>
      ) : null}
    </Card>
  )

  const gap = (
    <p className="m-0 flex items-start gap-1.5 text-label text-muted">
      <Icon name="Info" size={13} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      {t('Import and the tie-out against Odoo need the server import for Odoo accounts and opening balances, which are not built yet. Until then this screen checks a file and saves nothing.')}
    </p>
  )

  const body = run ? <Results run={run} /> : null

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="FileUp" title={t('Import from Odoo')} subtitle={t('Chart of Accounts')} />
        <WorkflowStepper stages={STAGES} current={stage} className="px-4 py-4" />
        {upload}
        <div className="flex flex-wrap gap-2">{actions}</div>
        {body}
        {gap}
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      <AccountingMenu active="configuration" />
      <BreadcrumbNav
        items={[
          { label: 'Accounting', to: ACCOUNTING_DASHBOARD_ROUTE },
          { label: 'Chart of Accounts', to: '/chart-of-accounts' },
          { label: 'Import from Odoo' },
        ]}
      />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 font-display text-title-xl text-heading">{t('Import chart of accounts from Odoo')}</h1>
          <span className="text-copy text-muted">{t('The export file is read as it is')}</span>
        </div>
        <div className="flex flex-wrap gap-2">{actions}</div>
      </header>
      <WorkflowStepper stages={STAGES} current={stage} />
      {upload}
      {body}
      {gap}
    </div>
  )
}

function Count({ label, value, attention = false }: { label: string; value: number; attention?: boolean }) {
  const { t } = usePreferences()
  return (
    <div
      className={cn(
        'flex flex-[1_1_150px] flex-col gap-1 rounded-xl border bg-card px-4 py-3.5',
        attention ? 'border-salis-orange' : 'border-border',
      )}
    >
      <span className="text-label text-body">{t(label)}</span>
      <strong dir="ltr" className={cn('font-mono text-title-sm', attention ? 'text-salis-orange-ink' : 'text-heading')}>
        {value}
      </strong>
    </div>
  )
}

function SectionCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const { t } = usePreferences()
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-col gap-0.5 font-display text-title-md text-heading">
        {t(title)}
        <span className="font-ui text-label font-normal text-muted">{t(subtitle)}</span>
      </h2>
      {children}
    </Card>
  )
}

const TH = 'border-b border-border px-2 py-2 text-start text-label font-semibold text-muted'
const TD = 'border-b border-border px-2 py-2 align-top text-copy text-body'

function Results({ run }: { run: DryRun }) {
  const { t } = usePreferences()
  const mapped = run.columns.filter((match) => match.header !== null).length

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Count label="Rows" value={run.rows} />
        <Count label="Accounts" value={run.accounts} />
        <Count label="Groups (from View)" value={run.groups} />
        <Count label="Need a decision" value={run.needDecision} attention={run.needDecision > 0} />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <SectionCard title="Column and type mapping" subtitle="Columns found in the file">
          <p className="m-0 text-label text-muted">
            {t('Columns mapped')}{' '}
            <span dir="ltr" className="font-mono text-body">
              {mapped} / {run.columns.length}
            </span>
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <caption className="sr-only">{t('Column mapping')}</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH}>{t('Odoo column')}</th>
                  <th scope="col" className={TH}>{t('SALIS field')}</th>
                </tr>
              </thead>
              <tbody>
                {run.columns.map((match) => (
                  <tr key={match.column.field}>
                    <td className={TD}>
                      {match.header !== null ? (
                        <span dir="ltr" className="font-mono">{match.header}</span>
                      ) : (
                        <span className={match.column.required ? 'font-semibold text-orange-ink' : 'text-muted'}>
                          {match.column.required ? t('Missing — required') : t('Not in file')}
                        </span>
                      )}
                    </td>
                    <td className={TD}>
                      <span dir="ltr" className="font-mono">{match.column.salis}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {run.types.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">{t('Type mapping')}</caption>
                <thead>
                  <tr>
                    <th scope="col" className={TH}>{t('Odoo type')}</th>
                    <th scope="col" className={TH}>{t('SALIS type')}</th>
                    <th scope="col" className={cn(TH, 'text-end')}>{t('Count')}</th>
                  </tr>
                </thead>
                <tbody>
                  {run.types.map((type) => (
                    <tr key={type.odoo}>
                      <td className={TD}>
                        <span dir="auto">{type.odoo}</span>
                      </td>
                      <td className={TD}>
                        {type.mapped === null ? (
                          <span className="font-semibold text-orange-ink">{t('Not recognised')}</span>
                        ) : type.mapped === VIEW_TYPE ? (
                          <>
                            {t('Account group')} ·{' '}
                            <span dir="ltr" className="font-mono">account.group</span>
                          </>
                        ) : (
                          <span dir="ltr" className="font-mono">{type.mapped}</span>
                        )}
                      </td>
                      <td className={cn(TD, 'text-end')}>
                        <span dir="ltr" className="font-mono">{type.count}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard title="Dry-run findings" subtitle="Nothing is saved yet">
          {run.missing.length > 0 ? (
            <Alert variant="error" title={t('Required columns are missing')}>
              {t('Add these columns to the export and choose the file again:')}{' '}
              <span dir="ltr" className="font-mono">
                {run.missing.map((column) => column.headers[0]).join(', ')}
              </span>
            </Alert>
          ) : run.findings.length === 0 ? (
            <p role="status" className="m-0 flex items-center gap-1.5 text-copy font-semibold text-salis-blue">
              <Icon name="CheckCircle2" size={16} />
              {t('Every row passes the account rules')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">{t('Dry-run findings')}</caption>
                <thead>
                  <tr>
                    <th scope="col" className={TH}>{t('Account')}</th>
                    <th scope="col" className={TH}>{t('Finding')}</th>
                    <th scope="col" className={TH}>{t('Action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {run.findings.map((finding, index) => {
                    const action = FINDING_ACTION[finding.kind]
                    const shown = finding.codes.slice(0, CODES_SHOWN)
                    const more = finding.codes.length - shown.length
                    return (
                      <tr key={`${finding.kind}-${index}`}>
                        <td className={TD}>
                          <span dir="ltr" className="font-mono">
                            {shown.map((code) => code || '—').join(' · ')}
                            {more > 0 ? ` +${more}` : ''}
                          </span>
                        </td>
                        <td className={TD}>
                          {t(FINDING_LABEL[finding.kind])}
                          {finding.detail ? (
                            <span dir="ltr" className="block text-label text-muted">
                              {finding.detail}
                            </span>
                          ) : null}
                        </td>
                        <td className={TD}>
                          <StatusChip tone={ACTION_TONE[action]}>{t(ACTION_LABEL[action])}</StatusChip>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  )
}
