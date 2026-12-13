/** Reference gallery — UI.ActivityFeed through UI.Messages — activity,
 *  comments, attachments, media and messages.
 *
 *  Re-exported from `./index.tsx`; see there for what these galleries are. */
import { Icon } from '@/components/ui/Icon'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader, PatternLabel, Section } from './shared'

// ---------------------------------------------------------------------------
// 9. UI.ActivityFeed
// ---------------------------------------------------------------------------
/** The three tones the feed's icons wear: the blue tint for the ordinary
 *  event, the orange tint for the one that needs attention, the neutral chip
 *  for the rest. A tint and its ink, so the glyph keeps its contrast in both
 *  themes. */
const ACTIVITY_TONES = {
  blue: 'bg-blue-tint text-blue-ink',
  orange: 'bg-orange-tint text-orange-ink',
  neutral: 'bg-chip text-muted',
}

export function UIActivityFeed() {
  const { t } = usePreferences()
  const activities = [
    { icon: 'UserPlus', user: 'Noura Al-Qahtani', action: 'created job card', target: 'JC-2401', time: '2 min ago', tone: 'blue' },
    { icon: 'FileText', user: 'Faisal Al-Harbi', action: 'approved estimate', target: 'EST-1892', time: '15 min ago', tone: 'orange' },
    { icon: 'Wrench', user: 'Saeed Al-Zahrani', action: 'started repair on', target: 'JC-2399', time: '1 hour ago', tone: 'blue' },
    { icon: 'CreditCard', user: 'Hessa Al-Mutairi', action: 'recorded payment', target: 'INV-4521', time: '2 hours ago', tone: 'neutral' },
    { icon: 'CheckCircle', user: 'Majed Al-Otaibi', action: 'completed QC for', target: 'JC-2395', time: '3 hours ago', tone: 'blue' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('ActivityFeed Pattern')}>
      <PageHeader icon="Activity" title="ActivityFeed" subtitle="Real-time event stream for system activity" />
      <Section title="Recent Activity">
        <div className="flex flex-col divide-y divide-border">
          {activities.map((a, i) => (
            <div key={i} className="flex items-start gap-3 py-3">
              <span className={`mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${ACTIVITY_TONES[a.tone as keyof typeof ACTIVITY_TONES]}`}>
                <Icon name={a.icon} size={16} />
              </span>
              <div className="flex-1">
                <p className="text-sm text-body">
                  <span className="font-semibold text-heading">{a.user}</span>{' '}{t(a.action)}{' '}
                  <span className="font-mono text-xs text-salis-blue">{a.target}</span>
                </p>
                <span className="text-xs text-muted">{t(a.time)}</span>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 10. UI.Comments
// ---------------------------------------------------------------------------
export function UIComments() {
  const { t } = usePreferences()
  const comments = [
    { author: 'Faisal Al-Harbi', role: 'Manager', text: 'Customer approved the additional brake work. Please proceed.', time: '10:30 AM', avatar: 'F' },
    { author: 'Saeed Al-Zahrani', role: 'Technician', text: 'Noted. Starting on brake pads now. ETA 2 hours.', time: '10:45 AM', avatar: 'S' },
    { author: 'Noura Al-Qahtani', role: 'Advisor', text: 'Updated the estimate with revised parts cost.', time: '11:15 AM', avatar: 'N' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Comments Pattern')}>
      <PageHeader icon="MessageSquare" title="Comments" subtitle="Threaded discussion and internal notes" />
      <Section title="Job Card Comments">
        <div className="flex flex-col gap-4">
          {comments.map((c, i) => (
            <div key={i} className="flex gap-3">
              <Avatar name={c.avatar} />
              <div className="flex-1 rounded-lg border border-border bg-card p-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-heading">{c.author}</span>
                  <PatternLabel text={t(c.role)} />
                  <span className="ms-auto text-xs text-muted">{c.time}</span>
                </div>
                <p className="mt-1.5 text-sm text-body">{t(c.text)}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 11. UI.Attachments
// ---------------------------------------------------------------------------
export function UIAttachments() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const files = [
    { name: 'inspection_report.pdf', size: '2.4 MB', type: 'PDF', icon: 'FileText', tone: 'blue' },
    { name: 'damage_front_bumper.jpg', size: '1.8 MB', type: 'Image', icon: 'Image', tone: 'orange' },
    { name: 'customer_signature.png', size: '340 KB', type: 'Image', icon: 'Image', tone: 'orange' },
    { name: 'parts_invoice.xlsx', size: '560 KB', type: 'Spreadsheet', icon: 'FileSpreadsheet', tone: 'neutral' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Attachments Pattern')}>
      <PageHeader icon="Paperclip" title="Attachments" subtitle="File upload, preview and management" />
      <Section title="Attached Files">
        <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {files.map(f => (
            <div key={f.name} className="flex items-center gap-3 rounded-lg border border-border p-3">
              <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${ACTIVITY_TONES[f.tone as keyof typeof ACTIVITY_TONES]}`}>
                <Icon name={f.icon} size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-heading">{f.name}</p>
                <p className="text-xs text-muted">{t(f.type)} &middot; {f.size}</p>
              </div>
              <Button variant="ghost" size="sm" aria-label={t('Download')}><Icon name="Download" size={14} /></Button>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Upload Zone">
        <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border py-10">
          <Icon name="Upload" size={32} className="text-muted" />
          <p className="text-sm font-medium text-heading">{t('Drag files here or click to upload')}</p>
          <p className="text-xs text-muted">{t('PDF, JPG, PNG up to 10MB')}</p>
          <Button variant="outline" size="sm"><Icon name="Plus" size={14} /> {t('Browse Files')}</Button>
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 12. UI.MediaGallery
// ---------------------------------------------------------------------------
export function UIMediaGallery() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const images = [
    { id: 1, label: 'Front Bumper Damage', date: '2026-08-20' },
    { id: 2, label: 'Engine Bay Inspection', date: '2026-08-19' },
    { id: 3, label: 'Brake Disc Wear', date: '2026-08-18' },
    { id: 4, label: 'Interior Dashboard', date: '2026-08-17' },
    { id: 5, label: 'Tire Tread Depth', date: '2026-08-16' },
    { id: 6, label: 'Undercarriage View', date: '2026-08-15' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('MediaGallery Pattern')}>
      <PageHeader icon="Image" title="MediaGallery" subtitle="Photo and video gallery with lightbox preview" />
      <Section title="Inspection Photos">
        <div className={`grid gap-3 ${isMobile ? 'grid-cols-2' : 'grid-cols-3'}`}>
          {images.map(img => (
            <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl bg-inset">
              <div className="flex h-full flex-col items-center justify-center gap-2 text-muted">
                <Icon name="Camera" size={24} />
                <span className="text-xs">{t(img.label)}</span>
              </div>
              <div className="absolute inset-x-0 bottom-0 bg-salis-navy/[.7] p-3 opacity-0 transition-opacity group-hover:opacity-100">
                <p className="text-xs font-medium text-white">{t(img.label)}</p>
                <p className="text-[10px] text-white/70">{img.date}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 13. UI.Messages
// ---------------------------------------------------------------------------
export function UIMessages() {
  const { t } = usePreferences()
  const messages = [
    { from: 'customer', name: 'Khalid Al-Amri', text: 'When will my car be ready?', time: '2:30 PM' },
    { from: 'staff', name: 'Noura Al-Qahtani', text: 'We are finishing the brake work now. Should be ready by 5 PM today.', time: '2:35 PM' },
    { from: 'customer', name: 'Khalid Al-Amri', text: 'Great, I will come to pick it up then. Thank you!', time: '2:37 PM' },
  ]
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none" aria-label={t('Messages Pattern')}>
      <PageHeader icon="MessageCircle" title="Messages" subtitle="Real-time chat and messaging interface" />
      <Section title="Conversation">
        <div className="flex flex-col gap-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.from === 'staff' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${m.from === 'staff' ? 'bg-salis-blue text-white' : 'border border-border bg-card'}`}>
                <p className="text-xs font-semibold opacity-90">{m.name}</p>
                <p className="mt-1 text-sm">{t(m.text)}</p>
                <p className={`mt-1 text-[10px] ${m.from === 'staff' ? 'opacity-90' : 'text-muted'}`}>{m.time}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
