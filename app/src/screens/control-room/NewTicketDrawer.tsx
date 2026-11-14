import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Input } from '@/components/ui/Input'
import { RepositoryError } from '@/data/repository'
import { SLA_HOURS } from '@/data/repository/apis-control-room'
import type { CrChannel, CrPriority, CrRequesterKind, CrStaffRow } from '@/data/repository/rows-control-room'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useControlRoomActions } from './data'
import { useUndoToast } from './parts'
import { fill, useCrText } from './text'

const REQUESTERS: readonly CrRequesterKind[] = ['tenant', 'individual', 'internal']
const PRIORITIES: readonly CrPriority[] = ['P1', 'P2', 'P3']
const CHANNELS: readonly CrChannel[] = ['phone', 'whatsapp', 'email', 'in_app']

/** «تذكرة جديدة» — the new-ticket drawer the home page opens (CRHome.*: a
 *  440 px side panel on the web, a sheet on a phone). The support member with
 *  the fewest open tickets takes it, and its SLA follows the priority. */
export function NewTicketDrawer({
  open,
  onClose,
  staff,
}: {
  open: boolean
  onClose: () => void
  staff: readonly CrStaffRow[]
}) {
  const { t } = usePreferences()
  const text = useCrText()
  const say = useUndoToast()
  const { createTicket } = useControlRoomActions()
  const [subject, setSubject] = useState('')
  const [requesterKind, setRequesterKind] = useState<CrRequesterKind>('tenant')
  const [requester, setRequester] = useState('')
  const [priority, setPriority] = useState<CrPriority>('P2')
  const [channel, setChannel] = useState<CrChannel>('whatsapp')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)

  const reset = () => {
    setSubject('')
    setRequester('')
    setRequesterKind('tenant')
    setPriority('P2')
    setChannel('whatsapp')
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!subject.trim()) return setError({ field: 'subject', message: t('Write what the ticket is about.') })
    if (requesterKind !== 'internal' && !requester.trim()) {
      return setError({ field: 'requester', message: t('Name the tenant or give the mobile number.') })
    }
    setError(null)
    try {
      const created = await createTicket.mutateAsync({ subject, requesterKind, requester, priority, channel })
      const holder = staff.find((s) => s.id === created.ticket.assigneeId)
      const assigned = holder ? fill(t('assigned to {name}'), { name: text.firstName(holder) }) : t('not assigned yet')
      say(
        `${fill(t('{code} created'), { code: created.ticket.code })} · ${assigned} · ${fill(t('SLA {hours} h'), { hours: SLA_HOURS[priority] })}`,
        created.undo,
      )
      reset()
      onClose()
    } catch (cause) {
      /* The server's own message is English; the field it names is enough to
       * point at, and the sentence is the reader's language. */
      setError({
        field: cause instanceof RepositoryError ? cause.field : undefined,
        message: t('The ticket was not created. Try again.'),
      })
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={t('New ticket')} width="w-full desktop:w-[440px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Subject')}</span>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            aria-invalid={error?.field === 'subject' || undefined}
            maxLength={200}
          />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('From')}</span>
        <ChipGroup label={t('From')}>
          {REQUESTERS.map((code) => (
            <Chip key={code} label={text.requester(code)} selected={requesterKind === code} onToggle={() => setRequesterKind(code)} />
          ))}
        </ChipGroup>

        {requesterKind !== 'internal' ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-heading">{t('Tenant or mobile')}</span>
            <Input
              value={requester}
              onChange={(e) => setRequester(e.target.value)}
              aria-invalid={error?.field === 'requester' || undefined}
              maxLength={120}
            />
          </label>
        ) : null}

        <span className="text-[13px] font-semibold text-heading">{t('Priority')}</span>
        <ChipGroup label={t('Priority')}>
          {PRIORITIES.map((code) => (
            <Chip key={code} label={text.priority(code)} selected={priority === code} onToggle={() => setPriority(code)} />
          ))}
        </ChipGroup>

        <span className="text-[13px] font-semibold text-heading">{t('Channel')}</span>
        <ChipGroup label={t('Channel')}>
          {CHANNELS.map((code) => (
            <Chip key={code} label={text.channel(code)} selected={channel === code} onToggle={() => setChannel(code)} />
          ))}
        </ChipGroup>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error.message}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={createTicket.isPending} className="mt-2 w-full">
          {t('Create ticket')}
        </Button>
      </form>
    </Drawer>
  )
}
