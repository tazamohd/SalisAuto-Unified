import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tab, TabList, Tabs } from '@/components/ui/Tabs'
import type { FltInviteDraft, FltTeam } from '@/data/repository/rows-fleet-partner'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, useUndoToast } from '@/screens/control-room/parts'
import { useFltActions, useFltTeam } from './data'
import { FltBoundary, FltLines, useFltRun, type FltLine } from './parts'
import { useFltText } from './text-fleet'

type TeamTab = 'team' | 'drivers' | 'workshops'

/** «الفريق والحدود» — who asks, who approves, and the drivers who work from a
 *  WhatsApp link rather than an app (FLTSettings.Web). */
export function FleetPartnerSettings() {
  const { t } = usePreferences()
  const team = useFltTeam()
  return (
    <FltBoundary query={team} header={<PageHeader title={t('Team & limits')} titleEn="Team & limits" />}>
      {(data) => <SettingsBody data={data} />}
    </FltBoundary>
  )
}

function SettingsBody({ data }: { data: FltTeam }) {
  const { t } = usePreferences()
  const text = useFltText()
  const say = useUndoToast()
  const { invite } = useFltActions()
  const { busy, run } = useFltRun()
  const [tab, setTab] = useState<TeamTab>('team')
  const [open, setOpen] = useState(false)

  const person = (p: FltTeam['members'][number]): FltLine => ({
    id: p.id,
    title: text.name(p),
    subtitle: text.personCaption(p.caption),
    chip: p.chip ? { label: text.chip(p.chip), tone: p.tone } : undefined,
    action: p.action && p.outcome ? { label: text.action(p.action), outcome: text.outcome(p.outcome) } : undefined,
    done: Boolean(data.outcomes[p.id]),
  })

  const workshops: FltLine[] = data.workshops.map((l) => {
    const w = data.workshopNames.find((x) => x.id === l.workshopId)
    return {
      id: l.id,
      title: w ? text.workshopName(w) : '',
      subtitle: text.linkedCaption(l.caption),
      chip: { label: text.chip(l.chip), tone: l.tone },
      action: l.action && l.outcome ? { label: text.action(l.action), outcome: text.outcome(l.outcome) } : undefined,
      done: Boolean(data.outcomes[l.id]),
    }
  })

  const lines = tab === 'team' ? data.members.map(person) : tab === 'drivers' ? data.drivers.map(person) : workshops

  const send = async (draft: FltInviteDraft) => {
    try {
      const done = await invite.mutateAsync(draft)
      setOpen(false)
      say(t('Invitation sent on WhatsApp'), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <>
      <PageHeader
        title={t('Team & limits')}
        titleEn="Team & limits"
        subtitle={t('Who requests and who approves · drivers work from WhatsApp links, no app')}
        primaryAction={
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Icon name="Plus" size={18} />
            {t('Invite')}
          </Button>
        }
      />

      <Tabs variant="pill" value={tab} onChange={(id) => setTab(id as TeamTab)}>
        <TabList label="View">
          <Tab id="team">{t('Team')}</Tab>
          <Tab id="drivers">{t('Drivers')}</Tab>
          <Tab id="workshops">{t('Linked workshops')}</Tab>
        </TabList>
      </Tabs>

      <CrPanel title={t('Team & limits')}>
        <FltLines lines={lines} onRun={(line) => void run(line)} busy={busy} />
      </CrPanel>

      <InviteDrawer open={open} onClose={() => setOpen(false)} onSubmit={(draft) => void send(draft)} busy={invite.isPending} />
    </>
  )
}

function InviteDrawer({
  open,
  onClose,
  onSubmit,
  busy,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (draft: FltInviteDraft) => void
  busy: boolean
}) {
  const { t } = usePreferences()
  const [who, setWho] = useState<FltInviteDraft['who']>('staff')
  const [mobile, setMobile] = useState('0553 118 204')
  const [role, setRole] = useState<FltInviteDraft['role']>('coordinator')

  return (
    <Drawer open={open} onClose={onClose} title={t('Invite')} width="w-[440px] max-w-full">
      <div className="flex flex-col gap-3.5">
        <span className="text-[13px] font-semibold text-heading">{t('From')}</span>
        <ChipGroup label={t('From')} className="overflow-x-auto">
          <Chip label={t('Staff member')} selected={who === 'staff'} onToggle={() => setWho('staff')} />
          <Chip label={t('A driver')} selected={who === 'driver'} onToggle={() => setWho('driver')} />
          <Chip label={t('A workshop')} selected={who === 'workshop'} onToggle={() => setWho('workshop')} />
        </ChipGroup>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Mobile')}</span>
          <Input size="lg" dir="ltr" value={mobile} onChange={(e) => setMobile(e.target.value)} />
        </label>
        <span className="text-[13px] font-semibold text-heading">{t('Role')}</span>
        <ChipGroup label={t('Role')} className="overflow-x-auto">
          <Chip label={t('Coordinator')} selected={role === 'coordinator'} onToggle={() => setRole('coordinator')} />
          <Chip label={t('Manager')} selected={role === 'manager'} onToggle={() => setRole('manager')} />
          <Chip label={t('Finance')} selected={role === 'finance'} onToggle={() => setRole('finance')} />
        </ChipGroup>
        <Button variant="primary" size="lg" loading={busy} onClick={() => onSubmit({ who, mobile, role })}>
          {t('Send invitation')}
        </Button>
      </div>
    </Drawer>
  )
}
