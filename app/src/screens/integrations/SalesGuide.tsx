import { useId, useMemo, useState } from 'react'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MAX_PAGE_SIZE, usePagedCollection, type RowOf } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { PLAYBOOK_CATEGORY_OPTIONS, PlaybookEntryFormModal } from './PlaybookEntryFormModal'

/** Sales Guide (BLK-013). Was an honest gap naming a `salesGuide` collection
 *  that did not exist. It now reads and writes `salesPlaybookEntries`
 *  (`/sales-playbook`, gated on `crm`): the organization's own guidance for
 *  its advisors — how to open, what to ask, how to answer an objection, when
 *  to suggest the next service — in Arabic or English, in the order the
 *  author set.
 *
 *  Advisors read the **published** entries; a role that may edit also sees
 *  drafts. No win rate, conversion figure or score is shown for any entry:
 *  nothing records which advice an advisor followed on which sale, so any such
 *  number would be invented. */
type Entry = RowOf<'salesPlaybookEntries'>

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(PLAYBOOK_CATEGORY_OPTIONS.map((o) => [o.value, o.label]))

export function SalesGuide() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const mayCreate = can('crm', 'c')
  const mayEdit = can('crm', 'e')
  const localeId = useId()
  const [locale, setLocale] = useState<'all' | 'ar' | 'en'>(language === 'ar' ? 'ar' : 'en')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)

  /* An advisor asks the server for published entries only; an editor sees
   * drafts too, so what they are about to publish is visible to them. */
  const query = useMemo(
    () => ({
      pageSize: MAX_PAGE_SIZE,
      sort: 'position:asc',
      filter: {
        ...(mayEdit ? {} : { published: true }),
        ...(locale === 'all' ? {} : { locale }),
      },
    }),
    [mayEdit, locale],
  )
  const { data, isLoading, isError, error, refetch } = usePagedCollection('salesPlaybookEntries', query)
  const rows = data?.rows ?? []

  const addButton = mayCreate ? (
    <Button size="md" onClick={() => setCreating(true)}>
      <Icon name="Plus" size={16} />
      {t('New guide entry')}
    </Button>
  ) : null

  const filter = (
    <label htmlFor={localeId} className="flex items-center gap-2 text-[12px] font-medium text-muted">
      {t('Language')}
      <Select id={localeId} value={locale} onChange={(e) => setLocale(e.target.value as 'all' | 'ar' | 'en')}>
        <option value="all">{t('All languages')}</option>
        <option value="ar">{t('Arabic')}</option>
        <option value="en">{t('English')}</option>
      </Select>
    </label>
  )

  const list = isLoading ? (
    <Card className="p-6">
      <Loading />
    </Card>
  ) : isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : rows.length === 0 ? (
    <Card className="p-4">
      <EmptyState
        icon="BookOpen"
        title={t('No guide entries yet')}
        description={(mayCreate ? t('Write the first entry for your advisors.') : t('Entries appear here once they are published.'))}
      />
    </Card>
  ) : (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((entry, index) => (
        <li key={rowId(entry) ?? index}>
          <Card className="flex flex-col gap-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-[15px] font-semibold text-heading" dir={entry.locale === 'ar' ? 'rtl' : 'ltr'}>
                {entry.title}
              </h2>
              <div className="flex items-center gap-2">
                <Badge background="var(--tint-blue)" color="var(--salis-blue)">{t(CATEGORY_LABEL[entry.category] ?? entry.category)}</Badge>
                {!entry.published ? (
                  <Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Draft')}</Badge>
                ) : null}
                {mayEdit ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(entry)} aria-label={t('Edit guide entry')}>
                    <Icon name="Pencil" size={13} />
                  </Button>
                ) : null}
              </div>
            </div>
            <p className="m-0 whitespace-pre-wrap text-[13.5px] text-body" dir={entry.locale === 'ar' ? 'rtl' : 'ltr'}>
              {entry.body}
            </p>
          </Card>
        </li>
      ))}
    </ol>
  )

  const modals = (
    <>
      <PlaybookEntryFormModal open={creating} onClose={() => setCreating(false)} />
      <PlaybookEntryFormModal open={Boolean(editing)} onClose={() => setEditing(null)} existingRecord={editing ?? undefined} />
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="BookOpen" title={t('Sales Guide')} subtitle={t('Your organization’s playbook for advisors')} />
        {addButton}
        {modals}
        {filter}
        {list}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader icon="BookOpen" title={t('Sales Guide')} subtitle={t('Your organization’s playbook for advisors')} />
        {addButton}
      </div>
      {modals}
      {filter}
      {list}
    </div>
  )
}
