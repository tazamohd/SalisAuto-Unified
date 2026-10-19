# Filesystem State 1776765871

_Wave-2 discovery doc drafted on 2026-06-23 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/technical/filesystem_state_1776765871.json`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

{"file_contents":{"client/src/components/ui/calendar.tsx":{"content":"import * as React from \"react\"\nimport { ChevronLeft, ChevronRight } from \"lucide-react\"\nimport { DayPicker } from \"react-day-picker\"\n\nimport { cn } from \"@/lib/utils\"\nimport { buttonVariants } from \"@/components/ui/button\"\n\nexport type CalendarProps = React.ComponentProps<typeof DayPicker>\n\nfunction Calendar({\n className,\n classNames,\n showOutsideDays = true,\n ...props\n}: CalendarProps) {\n return (\n <DayPicker\n showOutsideDays={showOutsideDays}\n className={cn(\"p-3\", className)}\n classNames={{\n months: \"flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0\",\n month: \"space-y-4\",\n caption: \"flex justify-center pt-1 relative items-center\",\n caption_label: \"text-sm font-medium\",\n nav: \"space-x-1 flex items-center\",\n nav_button: cn(\n buttonVariants({ variant: \"outline\" }),\n \"h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100\"\n ),\n nav_button_previous: \"a

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/technical/filesystem_state_1776765871.json` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

_(Pending - source document exhausted; revisit when more discovery sources are routed.)_

## Connection to the parent theme

_(Pending - source document exhausted; revisit when more discovery sources are routed.)_

## Differences from existing wave-1 expansions

_(Pending - source document exhausted; revisit when more discovery sources are routed.)_

## Open questions raised

_(Pending - source document exhausted; revisit when more discovery sources are routed.)_

## Recommended next steps

_(Pending - source document exhausted; revisit when more discovery sources are routed.)_

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/technical/filesystem_state_1776765871.json`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
