import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Textarea } from '@/components/ui/Textarea'
import { EmptyState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { auditLogApi, dataTransfer, type AuditLogEntry, type ImportReport } from '@/data/repository'
import { Pill } from '../compliance/shared'
import { AdminPage, Instant, LiveOnlyNotice, errorMessage } from './admin-shared'
import { ExportCard } from './backup-shared'

/** Data Import / Export (BLK-013 wave 2, pack AH).
 *
 *  Was an honest GAP: the export half was real but unwired, and no import
 *  endpoint existed, so a history mixing real exports with invented imports
 *  would have been half fiction. Both halves are real now:
 *
 *  - **Export** — the audited `GET /{collection}/export` CSV, one button per
 *    collection the role may export.
 *  - **Import** — customers, from CSV: a dry run first
 *    (`POST /import/customers?mode=dry-run`) that validates every line with
 *    the same schema the customer form uses and reports each problem by line
 *    and field, then a commit that re-checks everything and writes all rows
 *    or none. The commit button is offered only for a file whose dry run was
 *    clean and has not changed since. One collection on purpose: other
 *    imports would need their own decisions about what an imported record
 *    means, and are not offered.
 *  - **Activity** — the recent export and import events from the audit log,
 *    for roles that may read it; nothing is counted or invented beside them. */
export function DataImportExport() {
  const isMobile = useIsMobile()
  const { t } = usePreferences()
  const { can } = useSession()
  const canAudit = can('audit', 'v') && auditLogApi !== null
  const exportsLog = useQuery({
    queryKey: ['audit-log', 'export'],
    queryFn: () => auditLogApi!.list({ q: 'export', limit: 10 }),
    enabled: canAudit,
  })
  const importsLog = useQuery({
    queryKey: ['audit-log', 'import'],
    queryFn: () => auditLogApi!.list({ q: 'import', limit: 10 }),
    enabled: canAudit,
  })

  if (dataTransfer === null) {
    return (
      <AdminPage isMobile={isMobile} icon="ArrowUpDown" title={t('Data Import / Export')} subtitle={t('Import and export data operations')}>
        <LiveOnlyNotice icon="ArrowUpDown" title={t('Import and export need the live API')} source="POST /import/customers" />
      </AdminPage>
    )
  }

  const events: AuditLogEntry[] = [...(exportsLog.data ?? []), ...(importsLog.data ?? [])]
    .filter((e) => e.action === 'export' || e.action === 'import')
    .sort((a, b) => (a.at < b.at ? 1 : -1))

  return (
    <AdminPage isMobile={isMobile} icon="ArrowUpDown" title={t('Data Import / Export')} subtitle={t('Import and export data operations')}>
      {can('customers', 'c') ? <ImportCard /> : null}
      <ExportCard />
      {canAudit ? (
        <Card className="flex flex-col gap-3 p-5">
          <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
            <Icon name="History" size={16} className="text-salis-blue" /> {t('Recent imports and exports')}
          </h2>
          {exportsLog.isLoading || importsLog.isLoading ? (
            <Loading inline label={t('Reading the audit log…')} />
          ) : events.length === 0 ? (
            <EmptyState icon="History" title={t('No imports or exports recorded yet')} />
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <Pill tone={e.action === 'import' ? 'orange' : 'blue'}>{e.action === 'import' ? t('Import') : t('Export')}</Pill>
                  <span className="font-mono text-body" dir="ltr">{e.entity}</span>
                  <span className="text-muted">{e.actorName ?? e.actorRole ?? '—'}</span>
                  <Instant value={e.at} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </AdminPage>
  )
}

function ImportCard() {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [csv, setCsv] = useState('')
  const [checked, setChecked] = useState<{ csv: string; report: ImportReport } | null>(null)
  const [busy, setBusy] = useState<'dry-run' | 'commit' | null>(null)
  const [done, setDone] = useState<ImportReport | null>(null)

  const run = async (mode: 'dry-run' | 'commit') => {
    if (!dataTransfer || !csv.trim()) return
    setBusy(mode)
    setDone(null)
    try {
      const report = await dataTransfer.importCustomers(csv, mode)
      if (mode === 'dry-run') setChecked({ csv, report })
      else {
        setDone(report)
        setChecked(null)
        setCsv('')
        await client.invalidateQueries()
        toast.show({ title: t('Customers imported'), description: String(report.created) })
      }
    } catch (cause) {
      toast.show({ title: mode === 'commit' ? t('Nothing was imported') : t('Could not check the file'), description: errorMessage(cause), error: true })
    } finally {
      setBusy(null)
    }
  }

  const readFile = async (file: File | undefined) => {
    if (!file) return
    setCsv(await file.text())
    setChecked(null)
  }

  const report = checked && checked.csv === csv ? checked.report : null
  const canCommit = report !== null && report.errors.length === 0 && report.validRows > 0

  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-heading">
        <Icon name="FileUp" size={16} className="text-salis-blue" /> {t('Import customers from CSV')}
      </h2>
      <p className="m-0 text-[12.5px] text-muted">
        {t('The first line names the columns:')}{' '}
        <code dir="ltr" className="font-mono text-body">name, phone, email, type, notes</code>
        {' — '}
        {t('name and phone are required; type is individual or fleet.')}
      </p>
      <input type="file" accept=".csv,text/csv" aria-label={t('CSV file')} onChange={(e) => void readFile(e.target.files?.[0])} className="text-[13px] text-body" />
      <Textarea
        value={csv}
        onChange={(e) => {
          setCsv(e.target.value)
          setDone(null)
        }}
        rows={6}
        dir="ltr"
        className="font-mono text-[12px]"
        aria-label={t('CSV contents')}
        placeholder={t('Paste CSV here, or choose a file above')}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void run('dry-run')} disabled={!csv.trim() || busy !== null}>
          {busy === 'dry-run' ? <Loading inline label={t('Checking…')} /> : t('Check file')}
        </Button>
        <Button onClick={() => void run('commit')} disabled={!canCommit || busy !== null}>
          {busy === 'commit' ? <Loading inline label={t('Importing…')} /> : t('Import customers')}
        </Button>
      </div>
      {report ? (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-inset px-4 py-3 text-[12.5px]" data-import-report>
          <p className="m-0 flex flex-wrap gap-x-4 text-heading">
            <span>{t('Rows')}: <strong>{report.totalRows}</strong></span>
            <span>{t('Ready to import')}: <strong>{report.validRows}</strong></span>
            <span>{t('Problems')}: <strong className={report.errors.length ? 'text-salis-orange' : ''}>{report.errors.length}</strong></span>
          </p>
          {report.unknownColumns.length > 0 ? (
            <p className="m-0 text-muted">
              {t('Ignored columns:')} <span dir="ltr" className="font-mono">{report.unknownColumns.join(', ')}</span>
            </p>
          ) : null}
          {report.errors.length > 0 ? (
            <ul className="m-0 grid list-none gap-1 p-0">
              {report.errors.map((e, i) => (
                <li key={`${e.line}-${i}`} className="flex flex-wrap gap-2">
                  <span className="font-semibold text-salis-orange">{t('CSV line')} {e.line}</span>
                  {e.field ? <span dir="ltr" className="font-mono text-muted">{e.field}</span> : null}
                  <span className="text-body">{e.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 font-medium text-salis-blue">{t('No problems found. Importing writes every row or none.')}</p>
          )}
        </div>
      ) : null}
      {done ? (
        <p role="status" className="m-0 font-medium text-salis-blue">
          {t('Imported customers:')} {done.created}
        </p>
      ) : null}
    </Card>
  )
}
