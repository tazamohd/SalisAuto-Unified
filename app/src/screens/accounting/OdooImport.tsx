import { useState, type ChangeEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  ACCOUNT_TYPES,
  EXCEL_UPLOAD_REFUSAL,
  ODOO_ACCOUNT_COLUMNS,
  ODOO_FINDING_ACTION_LABELS,
  ODOO_FINDING_KIND_LABELS,
  ODOO_PARTNER_COLUMNS,
  looksLikeExcelUpload,
  odooTieOut,
  type OdooImportFinding,
} from '@contract'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { dataTransferApi, IMPORT_ROW_LIMIT, type OdooImportEntityKey, type OdooImportResult } from '@/data/repository'
import { refusalText } from '@/lib/refusal-text'

/** Import from Odoo (finance F1-08, screen 09).
 *
 *  Reads Odoo's own CSV export — the chart of accounts or the contacts — and
 *  walks five steps: Upload, Map columns, Dry run, Import, Tie-out. The server
 *  does the judging (`POST /data-import/odoo-accounts|odoo-partners`); this
 *  screen only shows what it said. Nothing here calls Odoo: the file is the
 *  only input.
 *
 *  **The column map is fixed, not chosen.** Odoo's export headers are known
 *  (`ODOO_ACCOUNT_COLUMNS`, `ODOO_PARTNER_COLUMNS`), so the map step shows where
 *  each one lands, and which are read but not stored, rather than asking the
 *  user to pair columns the server would pair the same way.
 *
 *  **Dry run first.** "Import" is enabled only after a clean dry run of the
 *  same file, and a real run is all-or-nothing. Re-importing the same file
 *  updates what the first run made and creates nothing new.
 *
 *  **Who.** Checking a file and importing it both need the accounting `c`
 *  grant (or admin `c`), so the accountant completes the migration end to end
 *  (audit O4). The destructive part — the file renaming groups or accounts
 *  that already exist — is opt-in per import instead: the dry run lists each
 *  rename (audit O1), and only the "Apply renames" checkbox, unchecked by
 *  default, lets a real run apply them.
 *
 *  **Excel files.** Odoo exports XLSX by default; an Excel file is refused
 *  here by its name or its ZIP magic bytes, with the export-as-CSV fix, before
 *  it could reach the server as garbled "CSV" (audit O2). */

const TABS: readonly { id: OdooImportEntityKey; label: string }[] = [
  { id: 'odoo-accounts', label: 'Accounts' },
  { id: 'odoo-partners', label: 'Contacts' },
]

const STAGES = ['Upload', 'Map columns', 'Dry run', 'Import', 'Tie-out'] as const

/** Odoo's account type, in the user's language, from the contract's table. */
function typeLabel(type: string, lang: 'en' | 'ar'): string {
  if (type === 'view') return lang === 'ar' ? 'مجموعة' : 'Group'
  const known = ACCOUNT_TYPES.find((entry) => entry.value === type)
  return known ? known[lang] : type
}

interface Checked {
  entity: OdooImportEntityKey
  csv: string
  result: OdooImportResult
}

function ColumnMap({ entity, lang }: { entity: OdooImportEntityKey; lang: 'en' | 'ar' }) {
  const { t } = usePreferences()
  const columns = entity === 'odoo-accounts' ? ODOO_ACCOUNT_COLUMNS : ODOO_PARTNER_COLUMNS
  return (
    <DataTable
      caption="Odoo columns and where each one goes"
      rows={columns}
      rowKey={(column) => column.name}
      columns={[
        { header: 'Odoo column', cell: (column) => <span translate="no" lang="en">{column.name}</span>, code: true },
        { header: 'Becomes', cell: (column) => (column.target ? column.target[lang] : t('Read, not stored')) },
        { header: 'Required', cell: (column) => (column.required ? t('Required') : t('Optional')) },
      ]}
    />
  )
}

function FindingsTable({ findings, lang }: { findings: readonly OdooImportFinding[]; lang: 'en' | 'ar' }) {
  const { t } = usePreferences()
  return (
    <DataTable
      caption="Findings from the dry run"
      rows={findings}
      rowKey={(finding, index) => `${finding.line}-${finding.kind}-${index}`}
      empty={<span className="text-[13px] text-muted">{t('Nothing to review.')}</span>}
      columns={[
        { header: 'Line', cell: (finding) => finding.line, code: true },
        { header: 'Reference', cell: (finding) => finding.ref, code: true },
        { header: 'Finding', cell: (finding) => ODOO_FINDING_KIND_LABELS[finding.kind][lang] },
        {
          header: 'Action',
          cell: (finding) => {
            const needsEyes = finding.action === 'archive' || finding.action === 'review'
            return (
              <span
                className={
                  needsEyes
                    ? 'inline-flex items-center gap-1 rounded-full border border-salis-orange px-2 py-0.5 text-[11px] font-semibold text-salis-orange-ink'
                    : 'inline-flex items-center gap-1 rounded-full border border-salis-blue px-2 py-0.5 text-[11px] font-semibold text-salis-blue'
                }
              >
                <Icon name={needsEyes ? 'CircleAlert' : 'Check'} size={11} />
                {ODOO_FINDING_ACTION_LABELS[finding.action][lang]}
              </span>
            )
          },
        },
        { header: 'Message', cell: (finding) => finding.message[lang] },
      ]}
    />
  )
}

function Counts({ result, lang }: { result: OdooImportResult; lang: 'en' | 'ar' }) {
  const { t } = usePreferences()
  const isAccounts = result.entity === 'odoo-accounts'
  const cells: [string, number][] = [
    [t('Rows read'), result.rows],
    [result.dryRun ? t('Would be created') : t('Created'), result.created],
    ...(isAccounts ? ([[t('Groups created'), result.groupsCreated]] as [string, number][]) : []),
    [result.dryRun ? t('Would be updated') : t('Updated'), result.updated],
    [t('Unchanged'), result.unchanged],
    [t('Skipped'), result.skipped],
    ...(isAccounts ? ([[t('Archived'), result.archived]] as [string, number][]) : []),
    [t('Problems'), result.errors.length],
  ]
  return (
    <div className="flex flex-col gap-3">
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {cells.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border px-3 py-2">
            <dt className="text-[11.5px] text-muted">{label}</dt>
            <dd className="m-0 font-mono text-[15px] font-semibold text-heading" dir="ltr">{value}</dd>
          </div>
        ))}
      </dl>
      {isAccounts && result.typeCounts.length > 0 ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Account types in the file:')}{' '}
          {result.typeCounts.map((entry, index) => (
            <span key={entry.type}>
              {index > 0 ? ' · ' : ''}
              {typeLabel(entry.type, lang)}{' '}
              <span dir="ltr" className="font-mono text-body">{entry.count}</span>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  )
}

function RowErrors({ result }: { result: OdooImportResult }) {
  return (
    <DataTable
      caption="Rows with problems"
      rows={result.errors}
      rowKey={(error, index) => `${error.line}-${error.column}-${index}`}
      columns={[
        { header: 'Line', cell: (error) => error.line, code: true },
        { header: 'Column', cell: (error) => error.column ?? '—', code: true },
        { header: 'Problem', cell: (error) => error.message },
      ]}
    />
  )
}

function TieOut({ result }: { result: OdooImportResult }) {
  const { t } = usePreferences()
  const { accounted, balanced } = odooTieOut(result)
  const lines: [string, number][] = [
    [t('Created'), result.created],
    ...(result.entity === 'odoo-accounts'
      ? ([
          [t('Groups created'), result.groupsCreated],
          [t('Archived'), result.archived],
        ] as [string, number][])
      : []),
    [t('Updated'), result.updated],
    [t('Unchanged'), result.unchanged],
    [t('Skipped'), result.skipped],
  ]
  return (
    <div className="flex flex-col gap-2" role="status">
      <p className="m-0 text-[13px] font-semibold text-heading">{t('Tie-out')}</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-body">
        {lines.map(([label, value]) => (
          <li key={label} className="flex items-center justify-between gap-3 border-b border-border py-1">
            <span>{label}</span>
            <span dir="ltr" className="font-mono">{value}</span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 py-1 font-semibold text-heading">
          <span>{t('Accounted for')}</span>
          <span dir="ltr" className="font-mono">{accounted} / {result.rows}</span>
        </li>
      </ul>
      <p className={balanced ? 'm-0 flex items-center gap-1.5 text-[13px] text-salis-blue' : 'm-0 flex items-center gap-1.5 text-[13px] text-salis-orange-ink'}>
        <Icon name={balanced ? 'CircleCheck' : 'CircleAlert'} size={14} />
        {balanced ? t('Every row in the file is accounted for.') : t('The rows do not add up to the file. Do not rely on this import.')}
      </p>
    </div>
  )
}

function ImportPanel({ entity }: { entity: OdooImportEntityKey }) {
  const { t, rtl } = usePreferences()
  const lang: 'en' | 'ar' = rtl ? 'ar' : 'en'
  const { can } = useSession()
  /* Audit O4: committing takes the same grants as checking — the accountant
   * (accounting:c) completes the migration; admin:c also opens it. */
  const mayCommit = can('accounting', 'c') || can('admin', 'c')
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileProblem, setFileProblem] = useState<string | null>(null)
  const [csv, setCsv] = useState<string | null>(null)
  const [checked, setChecked] = useState<Checked | null>(null)
  const [committed, setCommitted] = useState<OdooImportResult | null>(null)
  /* Audit O1: whether the real run may rename groups and accounts that already
   * exist. Off for every new file; the dry run lists what it would rename. */
  const [applyRenames, setApplyRenames] = useState(false)

  const dryRun = useMutation({
    mutationFn: (input: { csv: string }) => dataTransferApi!.importOdoo(entity, input.csv, true),
    onSuccess: (result, input) => {
      setChecked({ entity, csv: input.csv, result })
      setCommitted(null)
      setApplyRenames(false)
    },
  })
  const commit = useMutation({
    mutationFn: (input: { csv: string; applyRenames: boolean }) =>
      dataTransferApi!.importOdoo(entity, input.csv, false, { applyRenames: input.applyRenames }),
    onSuccess: (result) => {
      setCommitted(result)
      setChecked(null)
    },
  })

  const live = dataTransferApi !== null
  const clean = checked !== null && checked.csv === csv && checked.result.errors.length === 0
  const renameFindings = clean
    ? checked.result.findings.filter((f) => f.kind === 'group_renamed' || f.kind === 'account_renamed')
    : []
  const stage = committed ? 'Tie-out' : clean ? 'Import' : checked ? 'Dry run' : csv !== null ? 'Map columns' : 'Upload'

  /** The server's bilingual pair when it sent one (the Excel refusal does),
   *  else the catalogue line for the code — never the raw English sentence. */
  const failureText = (error: Error): string => refusalText(error, t, rtl)

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setChecked(null)
    setCommitted(null)
    setApplyRenames(false)
    setFileProblem(null)
    if (!file) {
      setFileName(null)
      setCsv(null)
      return
    }
    setFileName(file.name)
    setCsv(null)
    /* Audit O2: Odoo exports XLSX by default. An Excel file — by its name, or
     * by its ZIP magic / NUL bytes once read — never becomes the "CSV". */
    if (/\.xlsx?$/i.test(file.name)) {
      setFileProblem(rtl ? EXCEL_UPLOAD_REFUSAL.ar : EXCEL_UPLOAD_REFUSAL.en)
      return
    }
    void file.text().then((text) => {
      if (looksLikeExcelUpload(text)) setFileProblem(rtl ? EXCEL_UPLOAD_REFUSAL.ar : EXCEL_UPLOAD_REFUSAL.en)
      else setCsv(text)
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <WorkflowStepper current={stage} stages={STAGES} />

      <Card className="flex flex-col gap-3 p-4">
        <p className="m-0 font-display text-sm font-bold text-heading">{t('1 · Upload the Odoo export')}</p>
        <p className="m-0 text-[12px] text-muted">
          {entity === 'odoo-accounts'
            ? t('Export the chart of accounts from Odoo as CSV, with the Code, Account Name and Type columns.')
            : t('Export the contacts from Odoo as CSV, with at least the Name column.')}{' '}
          {t('Up to this many rows per file:')} <span dir="ltr" className="font-mono">{IMPORT_ROW_LIMIT}</span>
        </p>
        <label className="flex flex-col gap-1 text-[12.5px] text-body">
          {t('CSV file')}
          <input
            type="file"
            accept=".csv"
            onChange={pickFile}
            className="text-[12.5px] text-body file:me-3 file:cursor-pointer file:rounded file:border file:border-border file:bg-card file:px-3 file:py-1.5 file:text-heading"
          />
        </label>
        {fileName ? (
          <p className="m-0 text-[12px] text-muted">
            {t('Selected file:')} <span dir="ltr" className="font-mono text-body">{fileName}</span>
          </p>
        ) : null}
        {fileProblem ? (
          <p className="m-0 flex items-start gap-1.5 text-[12.5px] text-salis-orange-ink" role="alert">
            <Icon name="CircleAlert" size={14} className="mt-0.5 flex-shrink-0" />
            {fileProblem}
          </p>
        ) : null}
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <p className="m-0 font-display text-sm font-bold text-heading">{t('2 · Map columns')}</p>
        <p className="m-0 text-[12px] text-muted">
          {t('Odoo’s own column names are recognised as they are, so there is nothing to pair by hand. This is where each one goes.')}
        </p>
        <ColumnMap entity={entity} lang={lang} />
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <p className="m-0 font-display text-sm font-bold text-heading">{t('3 · Dry run')}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!live || csv === null || dryRun.isPending}
            onClick={() => csv !== null && dryRun.mutate({ csv })}
          >
            <Icon name="SearchCheck" size={15} />
            {t('Check file (dry run)')}
          </Button>
        </div>
        {dryRun.isPending ? (
          <Loading label={t('Checking file…')} />
        ) : dryRun.error ? (
          <ErrorState
            title={t('Import failed')}
            description={failureText(dryRun.error)}
            onRetry={() => csv !== null && dryRun.mutate({ csv })}
          />
        ) : checked ? (
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[13px] text-heading">{t('Dry run — nothing was written.')}</p>
            <Counts result={checked.result} lang={lang} />
            {checked.result.errors.length > 0 ? <RowErrors result={checked.result} /> : null}
            {checked.result.findings.length > 0 ? <FindingsTable findings={checked.result.findings} lang={lang} /> : null}
          </div>
        ) : (
          <EmptyState
            icon="FileUp"
            title={t('Select a CSV file to check')}
            description={t('Choose a file, run a dry run, then import if the check is clean.')}
          />
        )}
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <p className="m-0 font-display text-sm font-bold text-heading">{t('4 · Import')}</p>
        {renameFindings.length > 0 ? (
          <div className="flex flex-col gap-2 rounded-lg border border-salis-orange p-3">
            <p className="m-0 flex items-start gap-1.5 text-[12.5px] font-semibold text-salis-orange-ink">
              <Icon name="CircleAlert" size={14} className="mt-0.5 flex-shrink-0" />
              {t('The file renames groups or accounts that already exist. They keep their current names unless you apply the renames below.')}
            </p>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[12px] text-body">
              {renameFindings.map((finding, index) => (
                <li key={`${finding.line}-${index}`} className="flex items-start gap-2">
                  <span dir="ltr" className="font-mono text-muted">{finding.ref}</span>
                  <span>{finding.message[lang]}</span>
                </li>
              ))}
            </ul>
            <label className="flex items-center gap-2 text-[12.5px] text-heading">
              <input
                type="checkbox"
                checked={applyRenames}
                onChange={(event) => setApplyRenames(event.target.checked)}
              />
              {t('Apply the renames listed above')}
            </label>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!live || !clean || !mayCommit || commit.isPending || (checked?.result.commitAvailable === false)}
            onClick={() => csv !== null && commit.mutate({ csv, applyRenames })}
          >
            <Icon name="Upload" size={15} />
            {t('Import')}
          </Button>
        </div>
        <p className="m-0 text-[12px] text-muted">
          {mayCommit
            ? t('Import is enabled only after a dry run of the same file finds no problems. It is all-or-nothing: if any row fails, nothing is imported.')
            : t('You can check a file, but importing needs the accounting or admin create permission.')}{' '}
          {t('Importing the same file again updates what the first run made and creates nothing new.')}
        </p>
        {/* P0-1 (O1): the server refuses to commit while the importer's group
         *  matching is being reworked; the dry run it just ran says so, so the
         *  refusal is stated here rather than left for the click to discover.
         *  Both languages, because the owner reading it may read either. */}
        {clean && checked.result.commitAvailable === false ? (
          <p className="m-0 flex items-start gap-1.5 rounded-xl border border-border bg-inset px-3.5 py-3 text-[12px] text-body">
            <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
            <span>
              <Bilingual en="Import is temporarily disabled while we improve it." ar="الاستيراد معطّل مؤقتًا أثناء تحسينه." inline />{' '}
              {t('You can still check a file; nothing is committed until it is enabled again.')}
            </span>
          </p>
        ) : null}
        {commit.isPending ? (
          <Loading inline label={t('Importing…')} />
        ) : commit.error ? (
          <ErrorState
            title={t('Import failed')}
            description={failureText(commit.error)}
            onRetry={() => csv !== null && commit.mutate({ csv, applyRenames })}
          />
        ) : null}
      </Card>

      {committed ? (
        <Card className="flex flex-col gap-3 p-4">
          <p className="m-0 font-display text-sm font-bold text-heading">{t('5 · Tie-out')}</p>
          <p className="m-0 text-[13px] text-heading">{t('Import complete.')}</p>
          <TieOut result={committed} />
        </Card>
      ) : null}
    </div>
  )
}

export function OdooImport() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const [tab, setTab] = useState<OdooImportEntityKey>('odoo-accounts')
  const live = dataTransferApi !== null

  const liveNote = live ? null : (
    <Card className="p-4">
      <p className="m-0 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        <Icon name="Info" size={14} className="flex-shrink-0 text-salis-blue" />
        {t('Import and export run on the server, and this build has no API connected:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">data-import</span>
      </p>
    </Card>
  )

  const mayCheck = can('accounting', 'c') || can('admin', 'c')
  const body = !mayCheck ? (
    <EmptyState icon="Lock" title={t('Not available for your role')} description={t('Checking an Odoo file needs the accounting create permission.')} />
  ) : (
    <Tabs value={tab} onChange={(next) => setTab(next as OdooImportEntityKey)} variant="pill">
      <TabList label="What to import from Odoo">
        {TABS.map((entry) => (
          <Tab key={entry.id} id={entry.id}>
            {t(entry.label)}
          </Tab>
        ))}
      </TabList>
      {TABS.map((entry) => (
        <TabPanel key={entry.id} id={entry.id}>
          <ImportPanel entity={entry.id} />
        </TabPanel>
      ))}
    </Tabs>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="FileUp" title={t('Import from Odoo')} subtitle={t('Chart of accounts and contacts from an Odoo CSV export')} />
        {liveNote}
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="FileUp" title={t('Import from Odoo')} subtitle={t('Chart of accounts and contacts from an Odoo CSV export')} />
      {liveNote}
      {body}
    </div>
  )
}
