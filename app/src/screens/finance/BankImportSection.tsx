/** Bringing a bank statement in as a CSV — the import half of bank
 *  reconciliation (Phase 3 of docs/plans/FINANCE_ODOO_PARITY_PLAN.md).
 *
 *  Split out of `BankReconciliation.tsx` because that screen had grown past
 *  the 1000-line ratchet in `app/scripts/check-ux-ratchet.mjs`. The seam is a
 *  real one: importing a statement and matching its lines are two separate
 *  acts, and nothing here is shared with the match queue beyond the `bank`
 *  accessor.
 */
import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Section } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys } from '@/data/useCollection'
import type { BankImportResult } from '@/data/repository'
import { downloadCsv } from '@/screens/accounting/reporting'
import {
  bank,
  bankFailureMessage,
  bankWritable,
  importTemplateCsv,
  isFeedNotConfigured,
} from './bank-api'

/** Bringing a statement in as a CSV.
 *
 *  **Our column set, not a bank's.** Every bank exports a different shape and
 *  there is no standard to code against, so the screen publishes the columns
 *  the server accepts — downloadable as a template — and the accountant
 *  remaps their download onto it. Guessing at a bank's header row is how a
 *  debit gets imported as a credit.
 *
 *  **Check first, then import.** The check is `?dryRun=true`: the server reads
 *  and judges the file and writes nothing, which is how the user sees what a
 *  file would do before it does it. A real import is all-or-nothing — one bad
 *  line refuses the whole file — and the per-line errors come back with the
 *  line number a person sees in their editor.
 *
 *  The file is read in the browser only to get its text; the parsing, the
 *  judging and every refusal are the server's.
 */
export function ImportSection() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  /* Action-level RBAC (S3-3): the import is `accounting:c` and a dry run is
   * `accounting:v` (`server/src/routes/bank.ts`). The controls a role cannot
   * use are hidden, not disabled. */
  const mayCheck = can('accounting', 'v')
  const mayImport = can('accounting', 'c')
  const toast = useToast()
  const client = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)

  const [csv, setCsv] = useState('')
  const [fileName, setFileName] = useState('')
  const [account, setAccount] = useState('')
  const [result, setResult] = useState<BankImportResult | null>(null)

  const run = useMutation({
    mutationFn: ({ dryRun }: { dryRun: boolean }) =>
      bank.importStatement({ csv, bankAccount: account || undefined }, { dryRun }),
    onSuccess: (outcome) => {
      setResult(outcome)
      if (outcome.dryRun) {
        toast.show({
          title: t('File checked'),
          description: `${outcome.valid} ${t('of')} ${outcome.rows} ${t('lines can be imported.')}`,
          error: outcome.errors.length > 0,
        })
        return
      }
      if (outcome.imported === 0) {
        toast.show({
          title: t('Nothing was imported'),
          description: t('The file was refused as a whole. Fix the lines listed and try again.'),
          error: true,
        })
        return
      }
      void client.invalidateQueries({ queryKey: queryKeys.all('bankStatements') })
      void client.invalidateQueries({ queryKey: ['bank-match-queue'] })
      setCsv('')
      setFileName('')
      if (fileInput.current) fileInput.current.value = ''
      toast.show({
        title: t('Statement imported'),
        description: `${outcome.imported} ${t('statement lines were added.')}`,
      })
    },
    onError: (err) => {
      setResult(null)
      toast.show({
        title: t('Could not import the statement'),
        description: bankFailureMessage(err, t('The file was not imported. Nothing was saved.'), language),
        error: true,
      })
    },
  })

  const feed = useMutation({
    mutationFn: () => bank.sync(),
    onError: (err) => {
      toast.show({
        title: isFeedNotConfigured(err) ? t('No bank feed is connected') : t('Could not reach the bank feed'),
        description: bankFailureMessage(
          err,
          t('No bank feed is connected. Import the statement your bank exports as a CSV instead.'),
          language,
        ),
        error: true,
      })
    },
  })

  if (!mayCheck) return null

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    setFileName(file.name)
    setResult(null)
    setCsv(await file.text())
  }

  return (
    <Section
      title={t('Import a statement')}
      subtitle={t('The CSV your bank exports, remapped onto the columns below')}
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-[11px] text-muted">
          <span>{t('Statement file (CSV)')}</span>
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            aria-label={t('Statement file (CSV)')}
            onChange={(event) => void pickFile(event.target.files?.[0])}
            className="text-[12px] text-body"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-muted">
          <span>{t('Bank account on this statement')}</span>
          <input
            type="text"
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            aria-label={t('Bank account on this statement')}
            placeholder={t('Current account')}
            className="rounded-md border border-divider bg-surface px-2 py-1 text-[12px] text-body"
          />
        </label>
        <Button
          variant="subtle"
          size="md"
          disabled={csv === '' || run.isPending || !bankWritable}
          onClick={() => run.mutate({ dryRun: true })}
        >
          <Icon name="ListChecks" size={15} />
          {run.isPending && run.variables?.dryRun ? t('Checking…') : t('Check the file')}
        </Button>
        {mayImport ? (
          <Button
            variant="primary"
            size="md"
            disabled={csv === '' || run.isPending || !bankWritable}
            onClick={() => run.mutate({ dryRun: false })}
          >
            <Icon name="FileUp" size={15} />
            {run.isPending && run.variables?.dryRun === false ? t('Importing…') : t('Import the statement')}
          </Button>
        ) : null}
        <Button
          variant="subtle"
          size="md"
          onClick={() => downloadCsv('bank-statement-template.csv', importTemplateCsv())}
        >
          <Icon name="Download" size={15} />
          {t('Download the template')}
        </Button>
        <Button variant="subtle" size="md" disabled={feed.isPending} onClick={() => feed.mutate()}>
          <Icon name="Landmark" size={15} />
          {feed.isPending ? t('Checking…') : t('Check for a bank feed')}
        </Button>
      </div>

      {fileName ? (
        <p className="text-[11px] text-muted">
          <span className="font-mono" dir="ltr">
            {fileName}
          </span>
        </p>
      ) : null}

      {!bankWritable ? (
        <p className="flex items-start gap-1.5 text-[11px] text-salis-orange-ink">
          <Icon name="AlertTriangle" size={12} className="mt-0.5 flex-shrink-0" />
          {t('This build has no API configured, so no statement can be imported.')}
        </p>
      ) : null}

      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t(
          'Amounts are whole halalas and the direction carries the sign: SAR 18.40 into the account is 1840 credit. Checking the file writes nothing; importing refuses the whole file if any line is wrong.',
        )}
      </p>

      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Scale" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t(
          'There is no direct connection to any bank. A live feed needs an agreement nobody has made yet, so this imports the statement your bank already gives you.',
        )}
      </p>

      {result ? <ImportOutcome result={result} /> : null}
    </Section>
  )
}

function ImportOutcome({ result }: { result: BankImportResult }) {
  const { t } = usePreferences()
  const refused = result.errors.length > 0
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-start gap-1.5 text-[12px]">
        <Icon
          name={refused ? 'AlertTriangle' : 'CircleCheck'}
          size={13}
          className={refused ? 'mt-0.5 flex-shrink-0 text-salis-orange-ink' : 'mt-0.5 flex-shrink-0 text-salis-blue'}
        />
        <span className={refused ? 'text-salis-orange-ink' : 'text-salis-blue'}>
          {result.dryRun
            ? `${t('Checked only — nothing was written.')} ${result.valid} ${t('of')} ${result.rows} ${t('lines can be imported.')}`
            : result.imported > 0
              ? `${result.imported} ${t('statement lines were added.')}`
              : `${t('Nothing was written.')} ${result.rows} ${t('lines were read and the file was refused as a whole.')}`}
        </span>
      </p>
      {refused ? (
        <ul className="flex flex-col gap-1 text-[11px] text-salis-orange-ink">
          {result.errors.map((problem) => (
            <li key={`${problem.line}-${problem.column ?? 'row'}-${problem.message}`}>
              <span dir="ltr">
                {t('Line')} {problem.line}
                {problem.column ? ` · ${problem.column}` : ''}
              </span>
              {' — '}
              {problem.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
