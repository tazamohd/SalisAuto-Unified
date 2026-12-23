import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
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

/** Moves the card to its next stage. The primary action on a desk; on a phone
 *  the bottom bar holds the one primary, so it is drawn secondary there. */
export function AdvanceButton({
  next,
  canAdvance,
  mayAdvance,
  busy,
  onAdvance,
  secondary,
}: {
  next: JobStage | undefined
  /** RBAC controls whether the action is offered at all. */
  canAdvance: boolean
  /** RBAC plus persistence controls whether an offered action can run. */
  mayAdvance: boolean
  busy: boolean
  onAdvance: () => void
  secondary?: boolean
}) {
  const { t, rtl } = usePreferences()
  if (!next || !canAdvance) return null
  return (
    <Button
      variant={secondary ? 'secondary' : 'primary'}
      size="md"
      icon={rtl ? 'ArrowLeft' : 'ArrowRight'}
      disabled={!mayAdvance || busy}
      loading={busy}
      loadingLabel="Saving..."
      onClick={onAdvance}
    >
      {t('Advance')}: {t(railLabelFor(next))}
    </Button>
  )
}

/** The card's other actions: print it, share its link, cancel it. */
export function JobCardMenu({ job, mayDelete }: { job: JobRow; mayDelete: boolean }) {
  const { t } = usePreferences()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]

  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onMenuKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      setOpen(false)
      opener.current?.focus()
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLElement)
    const to =
      event.key === 'ArrowDown' ? (at + 1) % all.length
      : event.key === 'ArrowUp' ? (at - 1 + all.length) % all.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? all.length - 1
      : -1
    if (to < 0) return
    event.preventDefault()
    all[to]?.focus()
  }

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
    <div className="relative" ref={root}>
      <Button
        ref={opener}
        variant="subtle"
        size="md"
        aria-label={t('More actions')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="MoreHorizontal" size={16} />
      </Button>
      {open ? (
        <div
          role="menu"
          aria-label={t('More actions')}
          tabIndex={-1}
          onKeyDown={onMenuKey}
          className="absolute end-0 top-full z-30 mt-2 w-52 rounded-lg border border-border bg-card p-1 shadow-lg"
        >
          {/* The job card's own A4 sheet, not a picture of this screen. */}
          <MenuAction
            icon="Printer"
            label="Print"
            onClick={() => {
              setOpen(false)
              window.open(`/job-card-print?id=${encodeURIComponent(job.id)}`, '_blank')
            }}
          />
          <MenuAction icon="Share2" label="Share link" onClick={() => { setOpen(false); void share() }} />
          {mayDelete ? <MenuAction icon="XCircle" label="Cancel job" destructive onClick={() => { setOpen(false); void cancel() }} /> : null}
        </div>
      ) : null}
    </div>
  )
}
