import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Drawer } from '@/components/ui/Drawer'
import { useToast } from '@/components/ui/Toast'
import { RepositoryError } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { refusalMessage } from '@/screens/accounting/AccountFormModal'

/** The side panel a Configuration list opens a record in (finance F1-09, H6):
 *  the record's `FinanceForm`, and Save/Cancel when it can be edited. The
 *  server's refusal sentence is shown as it is; nothing closes on a failure. */
export function RecordDrawer({
  open,
  title,
  onClose,
  onSave,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  /** Absent for a read-only record. */
  onSave?: () => Promise<void>
  children: ReactNode
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (!onSave) return
    setSaving(true)
    try {
      await onSave()
      toast.show({ title: t('Saved'), description: title })
      onClose()
    } catch (cause) {
      const description = cause instanceof RepositoryError ? refusalMessage(cause, rtl) : cause instanceof Error ? cause.message : ''
      toast.show({ title: t('Could not save'), description, error: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={title} width="min(720px, 100vw)">
      <div className="flex flex-col gap-4">
        {children}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          {onSave ? (
            <Button onClick={() => void save()} disabled={saving}>
              {t('Save changes')}
            </Button>
          ) : null}
        </div>
      </div>
    </Drawer>
  )
}

/** One labelled field of a record form. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}
