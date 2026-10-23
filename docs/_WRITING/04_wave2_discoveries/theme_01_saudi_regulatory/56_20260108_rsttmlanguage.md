# 20260108 Rsttmlanguage

_Wave-2 discovery doc drafted on 2026-06-23 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/technical/20260108_rsttmlanguage.json`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

{ "information_for_contributors": [ "This file has been converted from https://github.com/trond-snekvik/vscode-rst/blob/master/syntaxes/rst.tmLanguage.json", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted there, we are happy to receive an update request." ], "version": "https://github.com/trond-snekvik/vscode-rst/commit/7f2d6bb4e20642b60f2979afcb594cfe4b48117a", "scopeName": "source.rst", "patterns": [ { "include": "#body" } ], "repository": { "body": { "patterns": [ { "include": "#title" }, { "include": "#inline-markup" }, { "include": "#anchor" }, { "include": "#line-block" }, { "include": "#replace-include" }, { "include": "#footnote" }, { "include": "#substitution" }, { "include": "#blocks" }, { "include": "#table" }, { "include": "#simple-table" }, { "include": "#options-list" } ] }, "title": { "match": "^(\\*{3,}|#{3,}|\\={3,}|~{3,}|\\+{3,}|-{3,}|`{3,}|\\^{3,}|:{3,}|\"{3,}|_{3,}|'{3,})$", "name": "marku

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/technical/20260108_rsttmlanguage.json` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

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

- `_ORGANIZED/technical/20260108_rsttmlanguage.json`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
