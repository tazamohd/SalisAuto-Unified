import type { ReactNode } from 'react'
import { Icon } from '@/components/ui/Icon'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { cn } from '@/lib/cn'

/** The finance form view (finance F1-09, H4): Odoo's form layout.
 *
 *  Top to bottom: header action buttons beside a status rail (the workshop
 *  `WorkflowStepper` look), the smart buttons that open related records, the
 *  title, a notebook of tabs, and a chatter slot under it. Each screen fills
 *  the slots with its own record; the form only lays them out, so a journal,
 *  a tax, a payment term and a partner read the same way. */

export interface SmartButton {
  id: string
  icon: string
  /** Already in the viewer's language. */
  label: string
  value?: ReactNode
  onClick?: () => void
}

export interface NotebookPage {
  id: string
  /** Already in the viewer's language. */
  label: string
  content: ReactNode
}

export interface FinanceFormProps {
  title: ReactNode
  subtitle?: ReactNode
  /** English status names in order, and the current one; omitted for a
   *  record with no lifecycle. */
  statuses?: readonly string[]
  status?: string
  actions?: ReactNode
  smartButtons?: SmartButton[]
  pages: NotebookPage[]
  chatter?: ReactNode
  className?: string
}

export function FinanceForm({
  title,
  subtitle,
  statuses,
  status,
  actions,
  smartButtons = [],
  pages,
  chatter,
  className,
}: FinanceFormProps) {
  return (
    <article className={cn('flex flex-col gap-4', className)} data-finance-form>
      {(actions || statuses) && (
        <div className="flex flex-wrap items-center gap-3">
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
          {statuses && status ? (
            <div className="min-w-0 flex-1">
              <WorkflowStepper stages={statuses} current={status} label="Status" />
            </div>
          ) : null}
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        {smartButtons.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2">
            {smartButtons.map((button) => (
              <button
                key={button.id}
                type="button"
                onClick={button.onClick}
                disabled={!button.onClick}
                className="flex min-h-touch cursor-pointer items-center gap-2 rounded-lg border border-border bg-inset px-3 py-1.5 text-start text-label text-heading disabled:cursor-default"
              >
                <Icon name={button.icon} size={16} className="text-salis-blue" aria-hidden />
                <span className="flex flex-col leading-tight">
                  {button.value !== undefined ? <span className="font-bold">{button.value}</span> : null}
                  <span className="text-[11px] text-muted">{button.label}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        <header className="flex flex-col gap-1">
          <h2 className="m-0 text-xl font-bold text-heading">{title}</h2>
          {subtitle ? <p className="m-0 text-[13px] text-muted">{subtitle}</p> : null}
        </header>

        {pages.length > 0 && (
          <Tabs defaultTab={pages[0]!.id}>
            <TabList>
              {pages.map((page) => (
                <Tab key={page.id} id={page.id}>
                  {page.label}
                </Tab>
              ))}
            </TabList>
            {pages.map((page) => (
              <TabPanel key={page.id} id={page.id} className="pt-4">
                {page.content}
              </TabPanel>
            ))}
          </Tabs>
        )}
      </div>

      {chatter ? <aside className="rounded-xl border border-border bg-card p-5">{chatter}</aside> : null}
    </article>
  )
}
