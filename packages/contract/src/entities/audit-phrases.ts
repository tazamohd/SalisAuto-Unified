/** What an audit entry reads as, in both languages.
 *
 *  The audit screen shows these words and `GET /audit-log?q=` matches them, so
 *  both take them from here: a phrase known to only one side would be on the
 *  screen and impossible to find. */
export interface AuditPhrase {
  en: string
  ar: string
}

/** The verb for each recorded action; an action with none reads as itself. */
export const AUDIT_VERBS: Readonly<Record<string, AuditPhrase>> = {
  create: { en: 'created', ar: 'أنشأ' },
  update: { en: 'updated', ar: 'حدّث' },
  delete: { en: 'deleted', ar: 'حذف' },
  restore: { en: 'restored', ar: 'استعاد' },
  bulk_update: { en: 'bulk-updated', ar: 'حدّث جماعيًا' },
  bulk_delete: { en: 'bulk-deleted', ar: 'حذف جماعيًا' },
  transition: { en: 'moved', ar: 'نقل' },
  cancel: { en: 'cancelled', ar: 'ألغى' },
  close: { en: 'closed', ar: 'أغلق' },
  override: { en: 'made an exception on', ar: 'أجاز استثناءً على' },
  escalate: { en: 'escalated', ar: 'صعّد' },
  assign: { en: 'assigned', ar: 'أسند' },
  approve: { en: 'approved', ar: 'اعتمد' },
  reject: { en: 'rejected', ar: 'رفض' },
  decline: { en: 'declined', ar: 'اعتذر عن' },
  post: { en: 'posted', ar: 'رحّل' },
  issue: { en: 'issued', ar: 'أصدر' },
  pay: { en: 'recorded payment on', ar: 'سجّل دفعة على' },
  movement: { en: 'recorded a stock movement on', ar: 'سجّل حركة مخزون على' },
  receive: { en: 'received', ar: 'استلم' },
  reserve: { en: 'reserved', ar: 'حجز' },
  release: { en: 'released', ar: 'حرّر' },
  command: { en: 'sent a command to', ar: 'أرسل أمرًا إلى' },
  export: { en: 'exported', ar: 'صدّر' },
  seed: { en: 'seeded', ar: 'أضاف بيانات أولية إلى' },
}

/** Whole sentences for a `session` entry, by action. */
export const AUDIT_SESSION_PHRASES: Readonly<Record<string, AuditPhrase>> = {
  create: { en: 'logged in', ar: 'سجّل الدخول' },
  delete: { en: 'logged out', ar: 'سجّل الخروج' },
  reject: { en: 'had a session revoked for reuse', ar: 'تم إبطال جلسة بسبب إعادة استخدام رمز' },
  update: { en: 'refreshed a session', ar: 'جدَّد جلسة' },
}

/** The sentence for every `password_reset` entry. */
export const AUDIT_PASSWORD_RESET_PHRASE: AuditPhrase = {
  en: 'requested a password reset',
  ar: 'طلب إعادة تعيين كلمة المرور',
}

/** Who an entry with no human actor is shown as. */
export const AUDIT_SYSTEM_ACTOR: AuditPhrase = { en: 'System', ar: 'النظام' }

/** The sentence an entry reads as, after its actor's name. */
export function auditSentence(entry: { action: string; entity: string }, language: keyof AuditPhrase): string {
  if (entry.entity === 'password_reset') return AUDIT_PASSWORD_RESET_PHRASE[language]
  const session = entry.entity === 'session' ? AUDIT_SESSION_PHRASES[entry.action] : undefined
  if (session) return session[language]
  return `${AUDIT_VERBS[entry.action]?.[language] ?? entry.action} ${entry.entity.replace(/_/g, ' ')}`
}
