# Salisauto General Document Salisauto Nextgen Postm

_Wave-2 discovery doc drafted on 2026-06-23 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/technical/salisauto_general_document_salisauto_nextgen_postman_collection_v001_20251010.json`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

{ "info": { "_postman_id": "f1db8d2a-aaaa-bbbb-cccc-1234567890ab", "name": "SalisAuto Next\u2011Gen APIs", "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json" }, "item": [ { "name": "Telemetry Ingest", "item": [ { "name": "POST /v1/telemetry", "request": { "method": "POST", "header": [ { "key": "X-Device-Key", "value": "<device-key>" }, { "key": "Content-Type", "value": "application/json" } ], "url": { "raw": "https://ingest.salisauto.com/v1/telemetry", "protocol": "https", "host": [ "ingest.salisauto.com" ], "path": [ "v1", "telemetry" ] }, "body": { "mode": "raw", "raw": "{\n \"vehicleId\": \"KSA-12345\",\n \"deviceId\": \"dev-001\",\n \"readings\": [\n {\n \"ts\": \"2025-10-07T10:12:44.191839Z\",\n \"sensorType\": \"temp_c\",\n \"value\": 92.1,\n \"unit\": \"C\"\n }\n ],\n \"signature\": \"<hmac>\",\n \"tsClient\": \"2025-10-07T10:12:44.191839Z\"\n}" } } } ] }, { "name": "Feature Store", "item": [ { "name": "GET signals", "request": { "method": "GET", "h

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/technical/salisauto_general_document_salisauto_nextgen_postman_collection_v001_20251010.json` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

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

- `_ORGANIZED/technical/salisauto_general_document_salisauto_nextgen_postman_collection_v001_20251010.json`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
