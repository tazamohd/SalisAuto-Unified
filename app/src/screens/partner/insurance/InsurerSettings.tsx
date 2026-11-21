import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import type { InsSettings } from '@/data/repository/rows-insurer-portal'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel } from '@/screens/control-room/parts'
import { useInsSettings } from './data'
import { InsStaffDrawer } from './InsInviteDrawers'
import { InsGate, InsHeader, InsRows, InsTabs } from './parts'

/** «الفريق والإعدادات» — the reviewers, the approval limits and the links to
 *  Najm, the bank and the policy system (INSSettings.Web). The orange action
 *  invites a colleague. */
export function InsurerSettings() {
  const { t } = usePreferences()
  const settings = useInsSettings()
  const subtitle = t('Reviewers, approval limits and the links to Najm and the banks')
  return (
    <InsGate query={settings} header={<InsHeader title={t('Team and settings')} subtitle={subtitle} />}>
      {(data) => <SettingsBody data={data} subtitle={subtitle} />}
    </InsGate>
  )
}

function SettingsBody({ data, subtitle }: { data: InsSettings; subtitle: string }) {
  const { t } = usePreferences()
  const [view, setView] = useState('t0')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const tabs = [
    { id: 't0', label: t('Team') },
    { id: 't1', label: t('Authorization limits') },
    { id: 't2', label: t('Connections') },
  ]
  const rows = data.rows.filter((r) => r.tags.includes(view))

  return (
    <>
      <InsHeader
        title={t('Team and settings')}
        subtitle={subtitle}
        action={
          <Button variant="primary" onClick={() => setDrawerOpen(true)}>
            {t('Invite a colleague')}
          </Button>
        }
      />
      <InsTabs label={t('View')} tabs={tabs} value={view} onChange={setView} />
      <CrPanel title={t('Team and settings')}>
        <InsRows board="settings" rows={rows} outcomes={data.outcomes} />
      </CrPanel>
      <InsStaffDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  )
}
