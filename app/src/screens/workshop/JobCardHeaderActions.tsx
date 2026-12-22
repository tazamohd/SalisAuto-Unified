import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { useDelete } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MenuAction } from './StageFrame'
import { railLabelFor, type JobRow, type JobStage } from './stages'

/** The job card's single primary action and its secondary-action menu. */
export function JobCardHeaderActions({
  job,
  next,
  canAdvance,
  mayAdvance,
  mayDelete,
  mayEdit,
  busy,
  onAdvance,
  onEdit,
}: {
  job: JobRow
  next: JobStage | undefined
  /** RBAC controls whether the action is offered at all. */
  canAdvance: boolean
  /** RBAC plus persistence controls whether an offered action can run. */
  mayAdvance: boolean
  mayDelete: boolean
  /** Editing the card's own fields is `jobcards:e`, the same grant the
   *  retired job screen offered. */
  mayEdit: boolean
  busy: boolean
  onAdvance: () => void
  onEdit: () => void
}) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const modal = useModal()
  const toast = useToast()
  const navigate = useNavigate()
  const remove = useDelete('jobs')

  const share = async () => {
    try {
      if (!navigator.clipboard) throw new Error(t('Clipboard access is unavailable.'))
      await navigator.clipboard.writeText(window.location.href)
      toast.show({ title: t('Link copied') })
    } catch (cause) {
      toast.show({ title: t('Could not share the link'), description: cause instanceof Error ? cause.message : String(cause), error: true })
    }
  }

  const cancel = async () => {
    const confirmed = await modal.confirm({
      title: 'Cancel this job card?',
      description: 'The job card will be removed from the active workshop queue.',
      confirmLabel: 'Cancel job',
      destructive: true,
    })
    if (!confirmed) return
    if (!isLive) {
      toast.show({ title: t('This screen needs the live API'), error: true })
      return
    }
    try {
      await remove.mutateAsync({ id: job._id ?? job.id })
      navigate('/job-cards')
    } catch (cause) {
      toast.show({ title: t('Could not cancel the job card'), description: cause instanceof Error ? cause.message : String(cause), error: true })
    }
  }

  return (
    <>
      {next && canAdvance ? (
        <Button
          size="md"
          icon="ArrowRight"
          disabled={!mayAdvance || busy}
          loading={busy}
          loadingLabel="Saving..."
          onClick={onAdvance}
        >
          {t('Advance')}: {t(railLabelFor(next))}
        </Button>
      ) : null}
      {mayEdit ? (
        <Button variant="secondary" size="md" icon="Pencil" onClick={onEdit}>
          {t('Edit')}
        </Button>
      ) : null}
      <div className="relative">
        <Button
          variant="subtle"
          size="md"
          aria-label={t('More actions')}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false)
          }}
        >
          <Icon name="MoreHorizontal" size={16} />
        </Button>
        {open ? (
          <div
            role="menu"
            aria-label={t('More actions')}
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setOpen(false)
            }}
            className="absolute end-0 top-full z-30 mt-2 w-52 rounded-lg border border-border bg-card p-1 shadow-lg"
          >
            <MenuAction icon="Printer" label="Print" onClick={() => { setOpen(false); window.print() }} />
            <MenuAction icon="Share2" label="Share link" onClick={() => { setOpen(false); void share() }} />
            {mayDelete ? <MenuAction icon="XCircle" label="Cancel job" destructive onClick={() => { setOpen(false); void cancel() }} /> : null}
          </div>
        ) : null}
      </div>
    </>
  )
}
