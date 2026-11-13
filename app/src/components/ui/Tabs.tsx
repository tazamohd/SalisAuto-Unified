import { usePreferences } from '@/providers/PreferencesProvider'
import { createContext, useCallback, useContext, useEffect, useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Chip, ChipGroup } from './Chip'

type TabVariant = 'underline' | 'pill'

interface TabsContextValue {
  activeTab: string
  setActiveTab: (id: string) => void
  baseId: string
  variant: TabVariant
  /** Ids of the `TabPanel`s currently mounted. A tab only claims
   *  `aria-controls` over a panel that exists: `TabBar` renders a bare
   *  tablist whose sections live elsewhere, and an `aria-controls` pointing
   *  at nothing is an invalid ARIA reference (axe: aria-valid-attr-value). */
  panels: ReadonlySet<string>
  registerPanel: (id: string) => () => void
}

const TabsContext = createContext<TabsContextValue | null>(null)

function useTabsContext() {
  const ctx = useContext(TabsContext)
  if (!ctx) throw new Error('Tab* must be used inside <Tabs>')
  return ctx
}

export interface TabsProps {
  defaultTab?: string
  value?: string
  onChange?: (tab: string) => void
  children: ReactNode
  className?: string
  variant?: TabVariant
}

export function Tabs({ defaultTab, value, onChange, children, className, variant = 'underline' }: TabsProps) {
  const [internal, setInternal] = useState(defaultTab ?? '')
  const [panels, setPanels] = useState<ReadonlySet<string>>(() => new Set())
  const baseId = useId()
  /* Stable across renders: `TabPanel` subscribes in an effect keyed on it, and
   * a fresh function each render would unregister and re-register the panel
   * on every commit — each a state change, so a render loop. */
  const registerPanel = useCallback((id: string) => {
    setPanels((current) => (current.has(id) ? current : new Set(current).add(id)))
    return () => {
      setPanels((current) => {
        if (!current.has(id)) return current
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }, [])
  const activeTab = value ?? internal
  const setActiveTab = (id: string) => {
    if (!value) setInternal(id)
    onChange?.(id)
  }
  return (
    <TabsContext.Provider value={{ activeTab, setActiveTab, baseId, variant, panels, registerPanel }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

export interface TabListProps {
  children: ReactNode
  className?: string
  label?: string
}

export function TabList({ children, className, label }: TabListProps) {
  const { variant } = useTabsContext()
  const { t } = usePreferences()
  return (
    <div
      role="tablist"
      aria-label={label ? t(label) : undefined}
      tabIndex={-1}
      className={cn(
        variant === 'pill'
          ? 'flex gap-2 overflow-x-auto'
          : 'flex gap-1 overflow-x-auto border-b border-border',
        className,
      )}
      onKeyDown={(e) => {
        const tabs = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
        )
        const idx = tabs.indexOf(e.target as HTMLButtonElement)
        if (idx < 0) return
        let next = -1
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          next = (idx + 1) % tabs.length
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          next = (idx - 1 + tabs.length) % tabs.length
        } else if (e.key === 'Home') {
          next = 0
        } else if (e.key === 'End') {
          next = tabs.length - 1
        }
        if (next >= 0) {
          e.preventDefault()
          tabs[next].focus()
          tabs[next].click()
        }
      }}
    >
      {children}
    </div>
  )
}

export interface TabProps {
  id: string
  children: ReactNode
  className?: string
  disabled?: boolean
}

export function Tab({ id, children, className, disabled }: TabProps) {
  const { activeTab, setActiveTab, baseId, variant, panels } = useTabsContext()
  const selected = activeTab === id
  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${id}`}
      aria-selected={selected}
      aria-controls={panels.has(id) ? `${baseId}-panel-${id}` : undefined}
      tabIndex={selected ? 0 : -1}
      disabled={disabled}
      onClick={() => setActiveTab(id)}
      className={cn(
        'focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-salis-blue',
        variant === 'pill'
          ? cn(
              // The Workshop Flow status-filter pill: navy when selected, blue
              // on dark where navy vanishes (master §2, dark conversions).
              'inline-flex h-11 flex-shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-pill border px-4',
              'text-sm font-semibold transition-colors duration-200',
              selected
                ? 'border-salis-navy bg-salis-navy text-white dark:border-salis-blue dark:bg-salis-blue'
                : 'border-border bg-card text-heading hover:bg-row-hover',
            )
          : cn(
              // Underline: 44px, active in link blue over a 2px blue rule.
              '-mb-px inline-flex h-11 flex-shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-4 text-sm font-semibold transition-colors duration-200',
              selected
                ? 'border-salis-blue text-link'
                : 'border-transparent text-muted hover:border-border-strong hover:text-heading',
            ),
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      {children}
    </button>
  )
}

export interface TabPanelProps {
  id: string
  children: ReactNode
  className?: string
}

export function TabPanel({ id, children, className }: TabPanelProps) {
  const { activeTab, baseId, registerPanel } = useTabsContext()
  const mounted = activeTab === id
  useEffect(() => (mounted ? registerPanel(id) : undefined), [mounted, id, registerPanel])
  if (!mounted) return null
  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${id}`}
      aria-labelledby={`${baseId}-tab-${id}`}
      tabIndex={0}
      className={className}
    >
      {children}
    </div>
  )
}

export interface FilterChipOption {
  id: string
  /** English source string, translated here. */
  label: string
  /** Records behind the chip, shown after the label. */
  count?: number
}

/** The horizontally scrolling single-choice chip row a list screen filters by
 *  (master §10: "Filter chips scroll horizontally"). A radio group of `Chip`s
 *  on one line that scrolls inside itself instead of wrapping, so a phone
 *  toolbar keeps its height. */
export function FilterChips({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly FilterChipOption[]
  value: string
  onChange: (id: string) => void
  /** English source string naming the group, translated here. */
  label: string
  className?: string
}) {
  const { t } = usePreferences()
  return (
    <ChipGroup label={t(label)} className={cn('flex-nowrap overflow-x-auto pb-1', className)}>
      {options.map((option) => (
        <Chip
          key={option.id}
          label={option.count === undefined ? t(option.label) : `${t(option.label)} ${option.count}`}
          selected={option.id === value}
          onToggle={() => onChange(option.id)}
          className="flex-shrink-0 whitespace-nowrap"
        />
      ))}
    </ChipGroup>
  )
}
