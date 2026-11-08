/** Reference gallery — UI.ListView through UI.Charts (the ways a collection is
 *  laid out: list, table, cards, timeline, calendar, kanban, map, charts), then
 *  the six UI.Modals.* dialog galleries.
 *
 *  The dialogs sit here rather than in a file of their own on purpose:
 *  `build-registry.mjs` reads the mobile and tablet facts per file, and in the
 *  original single file the dialog galleries carried them from their
 *  neighbours. A file of dialogs alone would silently drop both.
 *
 *  Re-exported from `./index.tsx`; see there for what these galleries are. */
import { Card, CardHeader } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Timeline, type TimelineStep } from '@/components/ui/Timeline'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { CHART_COLORS } from '@/components/ui/Charts'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader, Section } from './shared'

// ---------------------------------------------------------------------------
// 1. UI.ListView
// ---------------------------------------------------------------------------
export function UIListView() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const items = [
    { id: 'JC-2401', title: 'Oil Change Service', status: 'In Progress', date: '2026-08-20' },
    { id: 'JC-2402', title: 'Brake Pad Replacement', status: 'Pending', date: '2026-08-19' },
    { id: 'JC-2403', title: 'Engine Diagnostics', status: 'Completed', date: '2026-08-18' },
  ]
  const statusColors: Record<string, [string, string]> = {
    'In Progress': ['var(--tint-blue)', 'var(--salis-blue)'],
    Pending: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
    Completed: ['var(--tint-neutral)', 'var(--text-muted)'],
  }
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('ListView Pattern')}>
      <PageHeader icon="List" title="ListView" subtitle="Vertical item lists with status indicators" />
      <Section title="Basic List">
        <ul className="flex flex-col divide-y divide-border" role="list">
          {items.map(item => (
            <li key={item.id} className={`flex ${isMobile ? 'flex-col gap-2' : 'items-center justify-between'} py-3`}>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-muted">{item.id}</span>
                <span className="text-sm font-medium text-heading">{t(item.title)}</span>
              </div>
              <div className="flex items-center gap-3">
                <Badge background={statusColors[item.status]?.[0] ?? ''} color={statusColors[item.status]?.[1] ?? ''}>
                  {t(item.status)}
                </Badge>
                <span className="text-xs text-muted">{item.date}</span>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Compact List">
        <ul className="flex flex-col gap-2" role="list">
          {items.map(item => (
            <li key={item.id} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
              <Icon name="FileText" size={16} className="text-salis-blue" />
              <span className="flex-1 text-sm text-body">{t(item.title)}</span>
              <Icon name="ChevronRight" size={14} className="text-muted" />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 2. UI.TableView
// ---------------------------------------------------------------------------
export function UITableView() {
  const { t } = usePreferences()
  type Row = { id: string; customer: string; vehicle: string; amount: number; status: string }
  const rows: Row[] = [
    { id: 'INV-001', customer: 'Abdullah Al-Salis', vehicle: 'Toyota Camry', amount: 2500, status: 'Paid' },
    { id: 'INV-002', customer: 'Faisal Al-Harbi', vehicle: 'Honda Accord', amount: 1800, status: 'Pending' },
    { id: 'INV-003', customer: 'Noura Al-Qahtani', vehicle: 'Hyundai Tucson', amount: 3200, status: 'Overdue' },
  ]
  const cols: Column<Row>[] = [
    { header: 'Invoice', cell: r => r.id, code: true },
    { header: 'Customer', cell: r => r.customer },
    { header: 'Vehicle', cell: r => r.vehicle },
    { header: 'Amount', cell: r => `${r.amount.toLocaleString()} SAR` },
    {
      header: 'Status', cell: r => {
        const colors: Record<string, [string, string]> = {
          Paid: ['var(--tint-neutral)', 'var(--text-muted)'],
          Pending: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
          Overdue: ['var(--tint-blue)', 'var(--salis-blue)'],
        }
        const [bg, fg] = colors[r.status] ?? ['var(--tint-neutral)', 'var(--text-muted)']
        return <Badge background={bg} color={fg}>{t(r.status)}</Badge>
      },
    },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('TableView Pattern')}>
      <PageHeader icon="Table" title="TableView" subtitle="Tabular data with sorting, filtering and pagination" />
      <Section title="Standard Table">
        <DataTable
          caption="Sample tabular data"
          columns={cols}
          rows={rows}
          rowKey={r => r.id}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.id} code trailing={
                (() => {
                  const colors: Record<string, [string, string]> = {
                    Paid: ['var(--tint-neutral)', 'var(--text-muted)'],
                    Pending: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
                    Overdue: ['var(--tint-blue)', 'var(--salis-blue)'],
                  }
                  const [bg, fg] = colors[r.status] ?? ['var(--tint-neutral)', 'var(--text-muted)']
                  return <Badge background={bg} color={fg}>{t(r.status)}</Badge>
                })()
              } />
              <MobileCardRow label={t('Customer')} value={r.customer} />
              <MobileCardRow label={t('Vehicle')} value={r.vehicle} />
              <MobileCardRow label={t('Amount')} value={`${r.amount.toLocaleString()} SAR`} />
            </>
          )}
        />
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3. UI.CardView
// ---------------------------------------------------------------------------
export function UICardView() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const cards = [
    { id: 1, title: 'Oil Filter', sku: 'OIL-001', qty: 45, icon: 'Package' },
    { id: 2, title: 'Brake Pads', sku: 'BRK-042', qty: 12, icon: 'Disc' },
    { id: 3, title: 'Air Filter', sku: 'AIR-019', qty: 28, icon: 'Wind' },
    { id: 4, title: 'Spark Plugs', sku: 'SPK-008', qty: 60, icon: 'Zap' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('CardView Pattern')}>
      <PageHeader icon="LayoutGrid" title="CardView" subtitle="Grid layout with cards for visual scanning" />
      <Section title="Item Cards">
        <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-4'}`}>
          {cards.map(c => (
            <Card key={c.id} className="flex flex-col items-center gap-3 p-5 text-center">
              <span className="flex rounded-xl bg-salis-gradient p-3 text-white shadow-[0_10px_15px_-3px_rgba(10,94,215,.25)]">
                <Icon name={c.icon} size={24} />
              </span>
              <h2 className="text-sm font-bold text-heading">{t(c.title)}</h2>
              <span className="font-mono text-xs text-muted">{c.sku}</span>
              <span className="text-2xl font-black text-salis-blue">{c.qty}</span>
              <span className="text-xs text-muted">{t('in stock')}</span>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 4. UI.TimelineView
// ---------------------------------------------------------------------------
export function UITimelineView() {
  const { t } = usePreferences()
  const steps: TimelineStep[] = [
    { icon: 'ClipboardCheck', label: 'Check-In', time: '09:00 AM', done: true },
    { icon: 'Search', label: 'Inspection', time: '09:30 AM', done: true },
    { icon: 'FileText', label: 'Estimate Sent', time: '10:15 AM', done: true },
    { icon: 'Wrench', label: 'Repair Started', time: '11:00 AM', done: false },
    { icon: 'CheckCircle', label: 'Quality Check', done: false },
    { icon: 'Car', label: 'Delivery', done: false },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('TimelineView Pattern')}>
      <PageHeader icon="GitBranch" title="TimelineView" subtitle="Sequential progress through workflow stages" />
      <Section title="Job Card Timeline">
        <Timeline steps={steps} />
      </Section>
      <Section title="Horizontal Timeline">
        <div
          role="region"
          aria-label={t('Timeline')}
          tabIndex={0}
          className="flex items-center gap-1 overflow-x-auto py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
        >
          {steps.map((s, i) => (
            <div key={s.label} className="flex items-center gap-1">
              <div className={`flex flex-col items-center gap-1 rounded-lg px-3 py-2 ${s.done ? 'bg-salis-blue/[.08]' : 'bg-inset'}`}>
                <Icon name={s.icon} size={16} className={s.done ? 'text-salis-blue' : 'text-muted'} />
                <span className={`whitespace-nowrap text-xs font-medium ${s.done ? 'text-salis-blue' : 'text-muted'}`}>{t(s.label)}</span>
              </div>
              {i < steps.length - 1 && <Icon name="ChevronRight" size={14} className="flex-shrink-0 text-muted" />}
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 5. UI.CalendarView
// ---------------------------------------------------------------------------
export function UICalendarView() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const events: Record<number, { label: string; color: string }[]> = {
    3: [{ label: 'Oil Change', color: 'var(--salis-blue)' }],
    7: [{ label: 'Brake Service', color: 'var(--salis-orange-ink)' }],
    12: [{ label: 'Engine Tune', color: 'var(--salis-blue)' }, { label: 'Inspection', color: 'var(--text-muted)' }],
    18: [{ label: 'AC Repair', color: 'var(--salis-orange-ink)' }],
    24: [{ label: 'Full Service', color: 'var(--salis-blue)' }],
  }
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('CalendarView Pattern')}>
      <PageHeader icon="Calendar" title="CalendarView" subtitle="Date-based scheduling and event visualization" />
      <Section title="Month View">
        <div className={`grid ${isMobile ? 'grid-cols-7 gap-1' : 'grid-cols-7 gap-2'}`}>
          {days.map(d => (
            <div key={d} className="py-1 text-center text-xs font-semibold text-muted">{t(d)}</div>
          ))}
          {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
            <div key={day} className="flex min-h-[48px] flex-col rounded-lg border border-border p-1">
              <span className="text-xs text-body">{day}</span>
              {events[day]?.map(ev => (
                <span key={ev.label} className="mt-0.5 truncate rounded px-1 text-[10px] font-medium text-white" style={{ background: ev.color }}>
                  {isMobile ? '' : t(ev.label)}
                </span>
              ))}
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 6. UI.KanbanView
// ---------------------------------------------------------------------------
export function UIKanbanView() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const columns = [
    { title: 'To Do', icon: 'Circle', items: ['Diagnose Engine Light', 'Order Brake Pads'] },
    { title: 'In Progress', icon: 'Clock', items: ['Oil Change - Toyota Camry', 'AC Repair - Honda'] },
    { title: 'Review', icon: 'Eye', items: ['QC Check - BMW X5'] },
    { title: 'Done', icon: 'CheckCircle', items: ['Tire Rotation - Ford', 'Filter Replace - Kia'] },
  ]
  const colColors = ['rgba(10,94,215,.08)', 'rgba(249,115,22,.08)', 'rgba(100,116,139,.08)', 'rgba(10,94,215,.05)']
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('KanbanView Pattern')}>
      <PageHeader icon="Columns" title="KanbanView" subtitle="Drag-and-drop board for workflow management" />
      <div className={`flex gap-4 ${isMobile ? 'flex-col' : 'overflow-x-auto'}`}>
        {columns.map((col, ci) => (
          <Card key={col.title} className="flex min-w-[220px] flex-1 flex-col p-4" style={{ background: colColors[ci] }}>
            <div className="mb-3 flex items-center gap-2">
              <Icon name={col.icon} size={16} className="text-salis-blue" />
              <h2 className="text-sm font-bold text-heading">{t(col.title)}</h2>
              <Badge background="var(--tint-blue)" color="var(--salis-blue)">{col.items.length}</Badge>
            </div>
            <div className="flex flex-col gap-2">
              {col.items.map(item => (
                <Card key={item} className="cursor-pointer p-3 transition-shadow hover:shadow-md">
                  <p className="text-sm text-body">{t(item)}</p>
                </Card>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 7. UI.MapView
// ---------------------------------------------------------------------------
export function UIMapView() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const locations = [
    { name: 'Main Branch', address: 'King Fahd Road, Riyadh', status: 'Open', jobs: 12 },
    { name: 'North Branch', address: 'Prince Sultan St, Riyadh', status: 'Open', jobs: 8 },
    { name: 'Jeddah Branch', address: 'Tahlia Street, Jeddah', status: 'Closed', jobs: 0 },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('MapView Pattern')}>
      <PageHeader icon="Map" title="MapView" subtitle="Geographic visualization of locations and assets" />
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}>
        <Card className="col-span-1 flex flex-col gap-3 p-4 lg:col-span-2">
          <CardHeader icon="MapPin" title={t('Service Locations')} />
          <div className="flex aspect-video items-center justify-center rounded-xl bg-inset">
            <div className="flex flex-col items-center gap-2 text-muted">
              <Icon name="Map" size={48} />
              <span className="text-sm">{t('Map view placeholder')}</span>
              <span className="text-xs">{t('Interactive map renders with API key')}</span>
            </div>
          </div>
        </Card>
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="text-sm font-bold text-heading">{t('Locations')}</h2>
          {locations.map(loc => (
            <div key={loc.name} className="flex flex-col gap-1 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-heading">{t(loc.name)}</span>
                <Badge
                  background={loc.status === 'Open' ? 'var(--tint-blue)' : 'var(--tint-neutral)'}
                  color={loc.status === 'Open' ? 'var(--salis-blue)' : 'var(--text-muted)'}
                >{t(loc.status)}</Badge>
              </div>
              <span className="text-xs text-muted">{loc.address}</span>
              <span className="text-xs text-body">{t('Active Jobs')}: {loc.jobs}</span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 8. UI.Charts
// ---------------------------------------------------------------------------
export function UICharts() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const barData = [
    { label: 'Engine', value: 45 },
    { label: 'Brakes', value: 32 },
    { label: 'Electrical', value: 28 },
    { label: 'Suspension', value: 19 },
    { label: 'AC/Heating', value: 15 },
  ]
  const max = Math.max(...barData.map(d => d.value))
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Charts Pattern')}>
      <PageHeader icon="BarChart3" title="Charts" subtitle="Data visualization components for analytics" />
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <Section title="Horizontal Bar Chart">
          <div className="flex flex-col gap-3">
            {barData.map((d, i) => (
              <div key={d.label} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="text-body">{t(d.label)}</span>
                  <span className="font-semibold text-heading">{d.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-inset">
                  <div className="h-full rounded-full" style={{ width: `${(d.value / max) * 100}%`, background: CHART_COLORS[i] }} />
                </div>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Donut Chart">
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-[180px] w-[180px]">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                {barData.reduce<{ offset: number; elements: React.ReactNode[] }>((acc, d, i) => {
                  const pct = (d.value / barData.reduce((s, x) => s + x.value, 0)) * 100
                  const circumference = 2 * Math.PI * 35
                  const dash = (pct / 100) * circumference
                  acc.elements.push(
                    <circle key={d.label} cx="50" cy="50" r="35" fill="none"
                      stroke={CHART_COLORS[i]} strokeWidth="12"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={-acc.offset * circumference / 100}
                      strokeLinecap="round" />
                  )
                  acc.offset += pct
                  return acc
                }, { offset: 0, elements: [] }).elements}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-heading">{barData.reduce((s, d) => s + d.value, 0)}</span>
                <span className="text-xs text-muted">{t('Total')}</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {barData.map((d, i) => (
                <div key={d.label} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i] }} />
                  <span className="text-xs text-body">{t(d.label)}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>
      </div>
      <Section title="KPI Tiles">
        <div className={`grid gap-4 ${isMobile ? 'grid-cols-2' : 'grid-cols-4'}`}>
          {[
            { label: 'Revenue', value: '125K SAR', icon: 'TrendingUp', delta: '+12%' },
            { label: 'Jobs', value: '284', icon: 'Wrench', delta: '+8%' },
            { label: 'Avg Time', value: '2.4h', icon: 'Clock', delta: '-15%' },
            { label: 'Satisfaction', value: '4.8', icon: 'Star', delta: '+3%' },
          ].map(k => (
            <Card key={k.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">{t(k.label)}</span>
                <Icon name={k.icon} size={16} className="text-salis-blue" />
              </div>
              <p className="mt-2 font-display text-xl font-black text-heading">{k.value}</p>
              <span className="text-xs font-medium text-salis-blue">{k.delta}</span>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 20. UI.Modals.CRUD
// ---------------------------------------------------------------------------
export function UIModalsCRUD() {
  const { t } = usePreferences()
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('CRUD Modals Pattern')}>
      <PageHeader icon="PlusCircle" title="Modals: CRUD" subtitle="Create, read, update and delete dialog patterns" />
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { title: 'Add Customer', icon: 'UserPlus', fields: ['Full Name', 'Phone Number', 'Email', 'National ID'] },
          { title: 'Edit Vehicle', icon: 'Car', fields: ['Make', 'Model', 'Year', 'License Plate'] },
        ].map(modal => (
          <Card key={modal.title} className="flex flex-col">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <Icon name={modal.icon} size={18} className="text-salis-blue" />
                <h2 className="text-base font-bold text-heading">{t(modal.title)}</h2>
              </div>
              <Icon name="X" size={16} className="cursor-pointer text-muted" />
            </div>
            <div className="flex flex-col gap-3 p-5">
              {modal.fields.map(f => {
                const fieldId = `ref-${modal.title.toLowerCase().replace(/\s+/g, '-')}-${f.toLowerCase().replace(/\s+/g, '-')}`
                return (
                  <div key={f} className="flex flex-col gap-1">
                    <label htmlFor={fieldId} className="text-xs font-medium text-muted">{t(f)}</label>
                    <Input id={fieldId} placeholder={`${t('Enter')} ${t(f).toLowerCase()}...`} inputSize="md" />
                  </div>
                )
              })}
            </div>
            <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
              <Button variant="ghost" size="sm">{t('Cancel')}</Button>
              <Button variant="primary" size="sm">{t('Save')}</Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 21. UI.Modals.Lifecycle
// ---------------------------------------------------------------------------
export function UIModalsLifecycle() {
  const { t } = usePreferences()
  const stages = [
    { label: 'Check-In', from: 'New', to: 'Checked In', icon: 'ClipboardCheck' },
    { label: 'Start Work', from: 'Approved', to: 'In Progress', icon: 'Play' },
    { label: 'Complete', from: 'In Progress', to: 'Completed', icon: 'CheckCircle' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Lifecycle Modals Pattern')}>
      <PageHeader icon="RotateCcw" title="Modals: Lifecycle" subtitle="Status transitions and workflow stage dialogs" />
      <Section title="Stage Transition Cards">
        <div className="grid gap-4 sm:grid-cols-3">
          {stages.map(s => (
            <Card key={s.label} className="p-5 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-salis-gradient text-white">
                <Icon name={s.icon} size={24} />
              </span>
              <h2 className="mt-3 text-sm font-bold text-heading">{t(s.label)}</h2>
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted">
                <Badge background="var(--tint-neutral)" color="var(--text-muted)">{t(s.from)}</Badge>
                <Icon name="ArrowRight" size={12} />
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t(s.to)}</Badge>
              </div>
              <Button variant="outline" size="sm" className="mt-3">{t('Confirm Transition')}</Button>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 22. UI.Modals.Status
// ---------------------------------------------------------------------------
export function UIModalsStatus() {
  const { t } = usePreferences()
  const statusModals = [
    { title: 'Operation Successful', desc: 'The job card has been created.', icon: 'CheckCircle', color: 'var(--salis-blue)', bg: 'var(--tint-blue)' },
    { title: 'Warning', desc: 'This action cannot be undone.', icon: 'AlertTriangle', color: 'var(--salis-orange-ink)', bg: 'var(--tint-orange)' },
    { title: 'Session Expiring', desc: 'Your session will expire in 5 minutes.', icon: 'Clock', color: 'var(--text-muted)', bg: 'var(--tint-neutral)' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Status Modals Pattern')}>
      <PageHeader icon="Info" title="Modals: Status" subtitle="Confirmation, success and warning dialog patterns" />
      <div className="grid gap-4 sm:grid-cols-3">
        {statusModals.map(m => (
          <Card key={m.title} className="flex flex-col items-center p-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: m.bg }}>
              <Icon name={m.icon} size={28} style={{ color: m.color }} />
            </span>
            <h2 className="mt-3 text-base font-bold text-heading">{t(m.title)}</h2>
            <p className="mt-1 text-sm text-muted">{t(m.desc)}</p>
            <Button variant="primary" size="sm" className="mt-4">{t('OK')}</Button>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 23. UI.Modals.Actions
// ---------------------------------------------------------------------------
export function UIModalsActions() {
  const { t } = usePreferences()
  const actions = [
    { title: 'Assign Technician', icon: 'UserPlus', desc: 'Select a technician to assign to this job.' },
    { title: 'Send Notification', icon: 'Bell', desc: 'Notify the customer about their vehicle status.' },
    { title: 'Print Report', icon: 'Printer', desc: 'Generate and print the service report.' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Actions Modals Pattern')}>
      <PageHeader icon="Zap" title="Modals: Actions" subtitle="Task-specific action dialogs and confirmations" />
      <Section title="Action Cards">
        <div className="grid gap-3 sm:grid-cols-3">
          {actions.map(a => (
            <Card key={a.title} className="flex flex-col p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-salis-gradient text-white">
                  <Icon name={a.icon} size={20} />
                </span>
                <h2 className="text-sm font-bold text-heading">{t(a.title)}</h2>
              </div>
              <p className="mt-2 flex-1 text-xs text-muted">{t(a.desc)}</p>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="ghost" size="sm">{t('Cancel')}</Button>
                <Button variant="primary" size="sm">{t('Confirm')}</Button>
              </div>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 24. UI.Modals.Data
// ---------------------------------------------------------------------------
export function UIModalsData() {
  const { t } = usePreferences()
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Data Modals Pattern')}>
      <PageHeader icon="Database" title="Modals: Data" subtitle="Data preview, detail view and selection dialogs" />
      <Section title="Record Preview">
        <Card className="max-w-md">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-base font-bold text-heading">{t('Vehicle Details')}</h2>
            <Icon name="X" size={16} className="cursor-pointer text-muted" />
          </div>
          <div className="flex flex-col gap-3 p-5">
              {[
                ['Make', 'Toyota'], ['Model', 'Camry'], ['Year', '2024'],
                ['License Plate', 'ABC 1234'], ['VIN', '1HGCG5655WA044216'], ['Color', 'Silver'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-xs text-muted">{t(label)}</span>
                  <span className="text-sm font-medium text-heading">{t(value)}</span>
                </div>
              ))}
          </div>
        </Card>
      </Section>
      <Section title="Selection List">
        <Card className="max-w-md">
          <div className="border-b border-border px-4 py-3">
            <Input placeholder={t('Search...')} icon={<Icon name="Search" size={16} className="text-muted" />} inputSize="sm" />
          </div>
          <div className="flex flex-col divide-y divide-border">
            {['Main Warehouse', 'North Branch Store', 'Jeddah Parts Center'].map((item, i) => (
              <div key={item} className={`flex cursor-pointer items-center gap-3 px-4 py-3 ${i === 0 ? 'bg-salis-blue/[.05]' : 'hover:bg-inset'}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${i === 0 ? 'border-salis-blue bg-salis-blue' : 'border-border'}`}>
                  {i === 0 && <Icon name="Check" size={12} className="text-white" />}
                </span>
                <span className="text-sm text-body">{t(item)}</span>
              </div>
            ))}
          </div>
        </Card>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 25. UI.Modals.Capture
// ---------------------------------------------------------------------------
export function UIModalsCapture() {
  const { t } = usePreferences()
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Capture Modals Pattern')}>
      <PageHeader icon="Camera" title="Modals: Capture" subtitle="Photo capture, signature and barcode scanning dialogs" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Section title="Photo Capture">
          <Card className="p-5">
            <div className="flex aspect-video flex-col items-center justify-center rounded-xl bg-inset">
              <Icon name="Camera" size={40} className="text-muted" />
              <p className="mt-2 text-sm text-muted">{t('Camera preview area')}</p>
            </div>
            <div className="mt-4 flex justify-center gap-3">
              <Button variant="outline" size="sm"><Icon name="RotateCcw" size={14} /> {t('Retake')}</Button>
              <Button variant="primary" size="sm"><Icon name="Camera" size={14} /> {t('Capture')}</Button>
            </div>
          </Card>
        </Section>
        <Section title="Signature Pad">
          <Card className="p-5">
            <div className="flex aspect-video flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-card">
              <Icon name="PenTool" size={32} className="text-muted" />
              <p className="mt-2 text-sm text-muted">{t('Sign here')}</p>
            </div>
            <div className="mt-4 flex justify-between">
              <Button variant="ghost" size="sm"><Icon name="Eraser" size={14} /> {t('Clear')}</Button>
              <Button variant="primary" size="sm"><Icon name="Check" size={14} /> {t('Accept')}</Button>
            </div>
          </Card>
        </Section>
      </div>
      <Section title="Barcode Scanner">
        <Card className="mx-auto max-w-sm p-5 text-center">
          <div className="flex aspect-square flex-col items-center justify-center rounded-xl bg-inset">
            <Icon name="ScanLine" size={48} className="text-salis-blue" />
            <p className="mt-2 text-sm text-muted">{t('Position barcode in frame')}</p>
          </div>
          <p className="mt-3 text-xs text-muted">{t('Supports QR, Code128, EAN-13')}</p>
        </Card>
      </Section>
    </div>
  )
}
