/** Reference gallery — UI.AdvancedFilters through UI.LoadingStates — filtering,
 *  import/export, form validation, and the empty and loading states.
 *
 *  Re-exported from `./index.tsx`; see there for what these galleries are. */
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Loading, Skeleton, EmptyState } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader, PatternLabel, Section } from './shared'

// ---------------------------------------------------------------------------
// 14. UI.AdvancedFilters
// ---------------------------------------------------------------------------
export function UIAdvancedFilters() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const filters = [
    { label: 'Status', icon: 'Filter', options: ['All', 'Active', 'Pending', 'Completed'] },
    { label: 'Date Range', icon: 'Calendar', options: ['Today', 'This Week', 'This Month', 'Custom'] },
    { label: 'Branch', icon: 'Building', options: ['All Branches', 'Main', 'North', 'Jeddah'] },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('AdvancedFilters Pattern')}>
      <PageHeader icon="SlidersHorizontal" title="AdvancedFilters" subtitle="Complex multi-criteria filtering interface" />
      <Section title="Filter Panel">
        <div className={`flex gap-4 ${isMobile ? 'flex-col' : ''}`}>
          {filters.map(f => (
            <div key={f.label} className="flex-1">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                <Icon name={f.icon} size={12} /> {t(f.label)}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {f.options.map((opt, i) => (
                  <span key={opt} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${i === 0 ? 'border-salis-blue bg-salis-blue/[.08] text-salis-blue' : 'border-border text-body hover:border-salis-blue'}`}>
                    {t(opt)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Active Filters">
        <div className="flex flex-wrap items-center gap-2">
          <Badge background="var(--tint-blue)" color="var(--salis-blue)">
            {t('Status')}: {t('Active')} <span className="ms-1 cursor-pointer opacity-60">&times;</span>
          </Badge>
          <Badge background="var(--tint-orange)" color="var(--salis-orange-ink)">
            {t('Branch')}: {t('Main')} <span className="ms-1 cursor-pointer opacity-60">&times;</span>
          </Badge>
          <Button variant="ghost" size="sm">{t('Clear All')}</Button>
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 15. UI.ImportCenter
// ---------------------------------------------------------------------------
export function UIImportCenter() {
  const { t } = usePreferences()
  const importFormats = [
    { format: 'CSV', icon: 'FileText', desc: 'Comma-separated values' },
    { format: 'Excel', icon: 'FileSpreadsheet', desc: 'XLSX spreadsheet files' },
    { format: 'JSON', icon: 'Braces', desc: 'Structured JSON data' },
  ]
  const history = [
    { file: 'customers_aug.csv', records: 245, status: 'Completed', date: '2026-08-18' },
    { file: 'inventory_q3.xlsx', records: 1200, status: 'Completed', date: '2026-08-15' },
    { file: 'vehicles_bulk.csv', records: 89, status: 'Failed', date: '2026-08-12' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('ImportCenter Pattern')}>
      <PageHeader icon="Upload" title="ImportCenter" subtitle="Bulk data import with validation and mapping" />
      <Section title="Import Source">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {importFormats.map(f => (
            <Card key={f.format} className="cursor-pointer p-4 transition-shadow hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="flex rounded-lg bg-salis-blue/[.08] p-2">
                  <Icon name={f.icon} size={20} className="text-salis-blue" />
                </span>
                <div>
                  <p className="text-sm font-bold text-heading">{t(f.format)}</p>
                  <p className="text-xs text-muted">{t(f.desc)}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </Section>
      <Section title="Import History">
        <div className="flex flex-col divide-y divide-border">
          {history.map(h => (
            <div key={h.file} className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-medium text-heading">{h.file}</p>
                <p className="text-xs text-muted">{h.records} {t('records')} &middot; {h.date}</p>
              </div>
              <Badge
                background={h.status === 'Completed' ? 'var(--tint-blue)' : 'var(--tint-orange)'}
                color={h.status === 'Completed' ? 'var(--salis-blue)' : 'var(--salis-orange)'}
              >{t(h.status)}</Badge>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 16. UI.ExportCenter
// ---------------------------------------------------------------------------
export function UIExportCenter() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const exportOptions = [
    { label: 'PDF Report', icon: 'FileText', desc: 'Formatted PDF with charts' },
    { label: 'Excel Export', icon: 'FileSpreadsheet', desc: 'Raw data in XLSX format' },
    { label: 'CSV Download', icon: 'Download', desc: 'Plain CSV for integration' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('ExportCenter Pattern')}>
      <PageHeader icon="Download" title="ExportCenter" subtitle="Data export with format options and scheduling" />
      <Section title="Export Options">
        <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {exportOptions.map(opt => (
            <Card key={opt.label} className="flex items-center gap-3 p-4">
              <span className="flex rounded-lg bg-salis-gradient p-2.5 text-white">
                <Icon name={opt.icon} size={20} />
              </span>
              <div className="flex-1">
                <p className="text-sm font-bold text-heading">{t(opt.label)}</p>
                <p className="text-xs text-muted">{t(opt.desc)}</p>
              </div>
              <Button variant="outline" size="sm">{t('Export')}</Button>
            </Card>
          ))}
        </div>
      </Section>
      <Section title="Scheduled Exports">
        <div className="flex flex-col gap-2">
          {[
            { name: 'Daily Revenue Report', schedule: 'Every day at 8:00 AM', format: 'PDF' },
            { name: 'Weekly Inventory', schedule: 'Every Sunday at 6:00 AM', format: 'Excel' },
          ].map(s => (
            <div key={s.name} className="flex items-center justify-between rounded-lg border border-border p-3">
              <div className="flex items-center gap-3">
                <Icon name="Clock" size={16} className="text-salis-blue" />
                <div>
                  <p className="text-sm font-medium text-heading">{t(s.name)}</p>
                  <p className="text-xs text-muted">{t(s.schedule)}</p>
                </div>
              </div>
              <PatternLabel text={t(s.format)} />
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 17. UI.FormValidation
// ---------------------------------------------------------------------------
export function UIFormValidation() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('FormValidation Pattern')}>
      <PageHeader icon="FormInput" title="FormValidation" subtitle="Inline validation, error states and field rules" />
      <Section title="Field States">
        <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-default-field" className="text-xs font-medium text-muted">{t('Default Field')}</label>
            <Input id="ref-default-field" placeholder={t('Enter value...')} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-with-value" className="text-xs font-medium text-muted">{t('With Value')}</label>
            <Input id="ref-with-value" defaultValue="Abdullah Al-Salis" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-invalid-field" className="text-xs font-medium text-muted">{t('Invalid Field')}</label>
            <Input id="ref-invalid-field" defaultValue="abc" invalid />
            <span className="text-xs text-salis-orange-ink">{t('Please enter a valid phone number')}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ref-disabled-field" className="text-xs font-medium text-muted">{t('Disabled Field')}</label>
            <Input id="ref-disabled-field" defaultValue="Read-only value" disabled />
          </div>
        </div>
      </Section>
      <Section title="Validation Summary">
        <div className="rounded-lg border border-salis-orange bg-salis-orange/[.06] p-3">
          <div className="flex items-center gap-2">
            <Icon name="AlertCircle" size={16} className="text-salis-orange-ink" />
            <span className="text-sm font-semibold text-heading">{t('Please fix the following errors')}</span>
          </div>
          <ul className="mt-2 flex flex-col gap-1 ps-6">
            <li className="text-xs text-body">{t('Phone number format is invalid')}</li>
            <li className="text-xs text-body">{t('Email address is required')}</li>
            <li className="text-xs text-body">{t('License plate must be 7 characters')}</li>
          </ul>
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 18. UI.EmptyStates
// ---------------------------------------------------------------------------
export function UIEmptyStates() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const examples = [
    { icon: 'Inbox', title: 'No Job Cards', desc: 'Create your first job card to get started.', action: 'New Job Card' },
    { icon: 'Search', title: 'No Results Found', desc: 'Try adjusting your search or filter criteria.', action: 'Clear Filters' },
    { icon: 'FileText', title: 'No Invoices', desc: 'Invoices will appear here once jobs are completed.', action: 'View Jobs' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('EmptyStates Pattern')}>
      <PageHeader icon="Inbox" title="EmptyStates" subtitle="Meaningful placeholders when no data exists" />
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}>
        {examples.map(ex => (
          <Card key={ex.title} className="p-6">
            <EmptyState
              icon={ex.icon}
              title={t(ex.title)}
              description={t(ex.desc)}
              action={<Button variant="outline" size="sm"><Icon name="Plus" size={14} /> {t(ex.action)}</Button>}
            />
          </Card>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 19. UI.LoadingStates
// ---------------------------------------------------------------------------
export function UILoadingStates() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('LoadingStates Pattern')}>
      <PageHeader icon="Loader" title="LoadingStates" subtitle="Progress indicators and skeleton placeholders" />
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <Section title="Linear Progress">
          <Loading label="Loading job cards..." />
        </Section>
        <Section title="Inline Loading">
          <div className="flex flex-col gap-3">
            <Loading label="Fetching data..." inline />
            <Loading label="Saving changes..." inline />
          </div>
        </Section>
      </div>
      <Section title="Skeleton Placeholders">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-[40%]" />
              <Skeleton className="h-3 w-[60%]" />
            </div>
          </div>
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="grid grid-cols-3 gap-3">
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
          </div>
        </div>
      </Section>
    </div>
  )
}
