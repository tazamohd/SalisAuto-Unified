import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { BANK_STATEMENT_IMPORT_HEADER, BANK_STATEMENT_IMPORT_SPEC } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import { downloadCsv } from '@/screens/accounting/reporting'
import { importBankStatement, writeFailureMessage, type BankImportReport } from './api'

/** The server's own per-row refusals, in words this bundle carries.
 *
 *  `POST /bank-statements/import` answers 422 with one entry per refused row,
 *  and its `message` is written for a person rather than for a client. Listed
 *  here, rather than passed straight to `t()`, for two reasons: the Arabic
 *  catalogue is checked against the literals in this source tree, so a string
 *  that exists only on the server would have no Arabic to find; and a message
 *  the server adds that this map does not know still reads correctly in
 *  English instead of rendering a key. */
const ROW_PROBLEM: Record<string, string> = {
  'this statement line is already imported': 'this statement line is already imported',
  'this statement line is already in the file': 'this statement line is already in the file',
  'name the bank account, either in this column or once for the whole file':
    'name the bank account, either in this column or once for the whole file',
}

/** Importing a bank statement (finance F2-10).
 *
 *  The screen's header used to carry a disabled "Import statement" button
 *  whose title said the service was not built. It is built:
 *  `POST /bank-statements/import` takes the statement as a CSV in the column
 *  set the contract publishes (`BANK_STATEMENT_IMPORT_SPEC`), and this panel is
 *  that endpoint's surface.
 *
 *  **There is no live bank feed, and this panel says so rather than implying
 *  one.** `POST /bank-statements/sync` exists and answers 503: no bank or
 *  aggregator is contracted, and no endpoint, host, field name or signing
 *  scheme is guessed anywhere (register row G-21,
 *  `docs/gov-access/bank-feed.md`). So the honest path is the one every bank in
 *  the Kingdom already supports: the accountant downloads their own statement
 *  and imports it.
 *
 *  **Two buttons, because the server has two modes.** "Check the file" is
 *  `dryRun=true`: it validates and reports and writes nothing, and needs only
 *  `accounting:v`. "Import" writes, and needs `accounting:c`. A reader who
 *  holds neither sees the column set and no controls.
 *
 *  **A refused file is not an import.** The server is all-or-nothing: one bad
 *  row refuses the whole file (422) and writes no line. This panel prints that
 *  outcome in those words, with the spreadsheet line number of every refused
 *  row — never "complete" over a file that wrote nothing. */
export function BankImportSection() {
  const { t } = usePreferences()
  const { can } = useSession()
  const mayImport = can('accounting', 'c')
  const mayCheck = can('accounting', 'v')
  const toast = useToast()
  const client = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)

  const [bankAccount, setBankAccount] = useState('')
  const [csv, setCsv] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [pending, setPending] = useState<'check' | 'import' | null>(null)
  const [report, setReport] = useState<BankImportReport | null>(null)

  const columns = BANK_STATEMENT_IMPORT_SPEC.columns.map((column) => column.name).join(', ')

  async function run(mode: 'check' | 'import') {
    if (csv.trim() === '') return
    setPending(mode)
    setReport(null)
    try {
      const answer = await importBankStatement({
        csv,
        bankAccount: bankAccount.trim() === '' ? undefined : bankAccount.trim(),
        dryRun: mode === 'check',
      })
      setReport(answer)
      if (mode === 'import' && answer.imported > 0) {
        void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
        void client.invalidateQueries({ queryKey: ['bank-match-queue'] })
        toast.show({
          title: t('Statement imported'),
          description: t('The lines are on the bank side, ready to match.'),
        })
      }
    } catch (error) {
      toast.show({
        title: mode === 'check' ? t('Could not read the file') : t('Could not import the statement'),
        description: writeFailureMessage(error, t('The file was not accepted. Nothing was saved.')),
        error: true,
      })
    } finally {
      setPending(null)
    }
  }

  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <h2 className="m-0 flex flex-col gap-0.5 font-display text-title-md text-heading">
        {t('Import a statement')}
        <span className="font-ui text-label font-normal text-muted">
          {t('The CSV your bank exports, in these columns')}{' '}
          <span dir="ltr" className="font-mono">
            {columns}
          </span>
        </span>
      </h2>

      <p className="m-0 rounded-lg bg-inset px-3.5 py-3 text-label text-muted">
        {t('No bank feed is connected, so lines are not fetched automatically. Import the statement your bank exports instead.')}
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1">
          <span className="text-xs font-medium text-muted">{t('Bank account')}</span>
          <Input
            value={bankAccount}
            onChange={(event) => setBankAccount(event.target.value)}
            placeholder={t('As it appears on the statement')}
            aria-label={t('Bank account')}
          />
        </label>
        <Button
          variant="secondary"
          onClick={() => downloadCsv('bank-statement-template.csv', `${BANK_STATEMENT_IMPORT_HEADER}\n`)}
        >
          <Icon name="Download" size={15} />
          {t('Download the template')}
        </Button>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <Icon name="File" size={15} />
          {t('Choose a file')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          aria-label={t('Choose a file')}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            setFileName(file.name)
            setReport(null)
            void file.text().then(setCsv)
          }}
        />
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted">
          {fileName ? (
            <>
              {t('From the file')}{' '}
              <span dir="ltr" className="font-mono">
                {fileName}
              </span>
            </>
          ) : (
            t('Or paste the rows here')
          )}
        </span>
        <Textarea
          rows={6}
          value={csv}
          onChange={(event) => {
            setCsv(event.target.value)
            setFileName(null)
            setReport(null)
          }}
          dir="ltr"
          className="font-mono"
          aria-label={t('Statement rows as CSV')}
        />
      </label>

      {mayCheck || mayImport ? (
        <div className="flex flex-wrap gap-2">
          {mayCheck ? (
            <Button variant="secondary" disabled={csv.trim() === '' || pending !== null} onClick={() => void run('check')}>
              <Icon name="Search" size={15} />
              {pending === 'check' ? t('Checking…') : t('Check the file')}
            </Button>
          ) : null}
          {mayImport ? (
            <Button variant="primary" disabled={csv.trim() === '' || pending !== null} onClick={() => void run('import')}>
              <Icon name="Upload" size={15} />
              {pending === 'import' ? t('Importing…') : t('Import')}
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="m-0 text-copy text-muted">{t('Importing a statement needs the accountant role.')}</p>
      )}

      {report ? <ImportReport report={report} /> : null}
    </Card>
  )
}

/** What the server said the file did, in the server's own figures.
 *
 *  Three outcomes, each in its own words: a check that found nothing wrong, an
 *  import that wrote its lines, and a file the server refused — which wrote
 *  nothing, whatever the valid count says. */
function ImportReport({ report }: { report: BankImportReport }) {
  const { t } = usePreferences()
  const refused = report.errors.length > 0
  const tone = refused ? 'border-salis-orange' : 'border-salis-blue'

  return (
    <div role="status" className={`flex flex-col gap-2 rounded-lg border bg-card px-3.5 py-3 ${tone}`}>
      <p className="m-0 flex items-center gap-1.5 text-copy font-semibold">
        <Icon
          name={refused ? 'AlertTriangle' : 'CheckCircle2'}
          size={16}
          className={refused ? 'text-salis-orange-ink' : 'text-salis-blue'}
        />
        <span className={refused ? 'text-salis-orange-ink' : 'text-salis-blue'}>
          {refused
            ? t('The file was refused. Nothing was imported.')
            : report.dryRun
              ? t('The file is ready to import.')
              : t('Statement imported.')}
        </span>
      </p>
      <p className="m-0 text-label text-muted">
        <span dir="ltr" className="font-mono">
          {report.rows}
        </span>{' '}
        {t('rows read')}
        {' · '}
        <span dir="ltr" className="font-mono">
          {report.valid}
        </span>{' '}
        {t('rows in order')}
        {' · '}
        <span dir="ltr" className="font-mono">
          {report.imported}
        </span>{' '}
        {t('written')}
      </p>
      {refused ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {report.errors.map((problem) => (
            <li key={`${problem.line}-${problem.column ?? ''}-${problem.message}`} className="text-label text-body">
              {t('Line')}{' '}
              <span dir="ltr" className="font-mono">
                {problem.line}
              </span>
              {problem.column ? (
                <>
                  {' · '}
                  <span dir="ltr" className="font-mono">
                    {problem.column}
                  </span>
                </>
              ) : null}
              {' · '}
              <span dir="auto">{ROW_PROBLEM[problem.message] ? t(ROW_PROBLEM[problem.message]) : problem.message}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
