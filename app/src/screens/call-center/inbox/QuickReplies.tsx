import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { INBOX_QUICK_REPLIES_LIMIT, INBOX_QUICK_REPLY_MAX_LENGTH, inboxQuickReplyWrite, type InboxQuickReplies, type InboxQuickReply } from '@contract'
import { Button } from '@/components/ui/Button'
import { Field, Form, FormErrorSummary, useZodForm } from '@/components/ui/Form'
import { Icon } from '@/components/ui/Icon'
import { Modal, useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { inboxApi } from '@/data/repository/apis-inbox'
import { fill } from '@/lib/fill'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { repositoryMessage } from '@/screens/registry/writes'
import { KEYS, useWriteFailed } from './shared'

/** The workshop's own ready-made replies. One tap puts the sentence in the
 *  reply box, in the customer's language, for staff to check and send. The
 *  list is empty until a manager writes one. */
export function QuickReplies({ language, onPick }: { language: 'ar' | 'en'; onPick: (text: string) => void }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [editing, setEditing] = useState(false)
  const replies = useQuery({
    queryKey: KEYS.quickReplies,
    queryFn: () => inboxApi!.quickReplies(),
    enabled: inboxApi !== null,
    staleTime: 60_000,
  })
  const rows = replies.data?.rows ?? []
  const manages = replies.isSuccess && can('settings', 'e')
  if (rows.length === 0 && !manages) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {rows.length > 0 ? (
        <ul aria-label={t('Quick replies')} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {rows.map((row) => {
            const text = language === 'ar' ? row.textAr : row.textEn
            return (
              <li key={row.id} className="max-w-full">
                <button
                  type="button"
                  lang={language}
                  dir={language === 'ar' ? 'rtl' : 'ltr'}
                  onClick={() => onPick(text)}
                  className="min-h-9 max-w-full rounded-full border border-border bg-card px-3 py-1 text-start text-xs font-semibold text-heading hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  {text}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      {manages ? (
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Icon name={rows.length > 0 ? 'Pencil' : 'Plus'} size={14} />
          {t(rows.length > 0 ? 'Edit quick replies' : 'Add quick replies')}
        </Button>
      ) : null}
      {editing ? <QuickRepliesModal rows={rows} onClose={() => setEditing(false)} /> : null}
    </div>
  )
}

function QuickRepliesModal({ rows, onClose }: { rows: readonly InboxQuickReply[]; onClose: () => void }) {
  const { t } = usePreferences()
  const client = useQueryClient()
  const toast = useToast()
  const failed = useWriteFailed()
  const { confirm } = useModal()
  const [target, setTarget] = useState<InboxQuickReply | 'new' | null>(rows.length === 0 ? 'new' : null)
  const take = (next: InboxQuickReplies) => client.setQueryData(KEYS.quickReplies, next)
  const remove = useMutation({
    mutationFn: (id: string) => inboxApi!.removeQuickReply(id),
    onSuccess: (next) => {
      take(next)
      toast.show({ title: t('Quick reply deleted') })
    },
    onError: failed,
  })
  const askRemove = async (row: InboxQuickReply) => {
    const yes = await confirm({ title: 'Delete this quick reply?', description: row.textAr, confirmLabel: 'Delete', destructive: true })
    if (yes) remove.mutate(row.id)
  }
  const full = rows.length >= INBOX_QUICK_REPLIES_LIMIT
  return (
    <Modal open onClose={onClose} variant="crud" icon="MessageSquare" title="Quick replies">
      {target ? (
        <ReplyForm
          key={target === 'new' ? 'new' : target.id}
          row={target === 'new' ? null : target}
          onCancel={() => (rows.length === 0 ? onClose() : setTarget(null))}
          onSaved={(next) => {
            take(next)
            setTarget(null)
            toast.show({ title: t('Quick reply saved') })
          }}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[13px] text-muted">
            {t('Everyone who answers customers can use these. The customer’s language decides which wording is used.')}
          </p>
          <ul aria-label={t('Quick replies')} className="m-0 flex list-none flex-col gap-2 p-0">
            {rows.map((row) => (
              <li key={row.id} className="flex items-start justify-between gap-2 rounded-lg border border-border px-3 py-2">
                <span className="flex min-w-0 flex-col gap-0.5 text-sm">
                  <span lang="ar" dir="rtl" className="text-start text-heading">{row.textAr}</span>
                  <span lang="en" dir="ltr" className="text-start text-muted">{row.textEn}</span>
                </span>
                <span className="flex flex-shrink-0 gap-1">
                  <Button variant="ghost" size="sm" className="min-h-11 min-w-11" aria-label={fill(t('Edit “{reply}”'), { reply: row.textAr })} onClick={() => setTarget(row)}>
                    <Icon name="Pencil" size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11 min-w-11"
                    aria-label={fill(t('Delete “{reply}”'), { reply: row.textAr })}
                    disabled={remove.isPending}
                    onClick={() => void askRemove(row)}
                  >
                    <Icon name="Trash2" size={16} />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="self-start" disabled={full} onClick={() => setTarget('new')}>
            <Icon name="Plus" size={16} />
            {t('Add a quick reply')}
          </Button>
          {full ? (
            <p className="m-0 text-[13px] text-muted">
              {fill(t('The list holds {count} quick replies. Delete one to add another.'), { count: INBOX_QUICK_REPLIES_LIMIT })}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  )
}

const written = (missing: string) =>
  z.string().trim().min(1, missing).max(INBOX_QUICK_REPLY_MAX_LENGTH, 'The reply is too long. Shorten it and try again.')

/** The contract's own rule, with what to say when a box breaks it. */
const replyForm = z
  .object({ textAr: written('Write the reply in Arabic.'), textEn: written('Write the reply in English.') })
  .pipe(inboxQuickReplyWrite)

function ReplyForm({
  row,
  onCancel,
  onSaved,
}: {
  row: InboxQuickReply | null
  onCancel: () => void
  onSaved: (next: InboxQuickReplies) => void
}) {
  const { t, rtl } = usePreferences()
  const form = useZodForm({
    schema: replyForm,
    initial: { textAr: row?.textAr ?? '', textEn: row?.textEn ?? '' },
    async onSubmit(values) {
      try {
        onSaved(row ? await inboxApi!.editQuickReply(row.id, values) : await inboxApi!.addQuickReply(values))
      } catch (cause) {
        throw new Error(repositoryMessage(cause, t, rtl) ?? t('Not saved. Try again.'))
      }
    },
  })
  return (
    <Form form={form}>
      <FormErrorSummary />
      <Field name="textAr" label="Reply in Arabic" kind="textarea" required />
      <Field name="textEn" label="Reply in English" kind="textarea" required />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="subtle" onClick={onCancel} disabled={form.pending}>
          {t('Cancel')}
        </Button>
        <Button type="submit" disabled={form.pending}>
          {form.pending ? t('Saving...') : t('Save')}
        </Button>
      </div>
    </Form>
  )
}
