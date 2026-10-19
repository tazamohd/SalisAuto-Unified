# Formal Documentation

_Wave-2 discovery doc drafted on 2026-06-19 for theme `theme_04_aiml_ops_governance`. Source: `_ORGANIZED/overview/tutorial_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

Tutorial ========= Hello! If you're reading this file, it's because you want to add encryption to one of your PHP projects. My job, as the person writing this documentation, is to help you make sure you're doing the right thing and then show you how to use this library to do it. To help me help you, please read the documentation *carefully* and *deliberately*. A Word of Caution ------------------ Encryption is not magic dust you can sprinkle on a system to make it more secure. The way encryption is integrated into a system's design needs to be carefully thought out.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/tutorial_v2.md` as material that belongs in theme `theme_04_aiml_ops_governance` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

Sometimes, encryption is the wrong thing to use. Other times, encryption needs to be used in a very specific way in order for it to work as intended. Even if you are sure of what you are doing, we strongly recommend seeking advice from an expert. The first step is to think about your application's threat model.

## Connection to the parent theme

Ask yourself the following questions. Who will want to attack my application, and what will they get out of it? Are they trying to steal some information? Trying to alter or destroy some information?

## Differences from existing wave-1 expansions

Or just trying to make the system go down so people can't access it? Then ask yourself how encryption can help combat those threats. If you're going to add encryption to your application, you should have a very clear idea of exactly which kinds of attacks it's helping to secure your application against. Once you have your threat model, think about what kinds of attacks it *does not* cover, and whether or not you should improve your threat model to include those attacks.

## Open questions raised

**This isn't for storing user login passwords:** The most common use of cryptography in web applications is to protect the users' login passwords. If you're trying to use this library to "encrypt" your users' passwords, you're in the wrong place. Passwords shouldn't be *encrypted*, they should be *hashed* with a slow computation-heavy function that makes password guessing attacks more expensive. See [How to Safely Store Your Users' Passwords in 2016](https://paragonie.com/blog/2016/02/how-safely-store-password-in-2016).

## Recommended next steps

**This isn't for encrypting network communication:** Likewise, if you're trying to encrypt messages sent between two parties over the Internet, you don't want to be using this library. For that, set up a TLS connection between the two points, or, if it's a chat app, use the [Signal Protocol](https://whispersystems.org/blog/advanced-ratcheting/). What this library provides is symmetric encryption for "data at rest." This means it is not suitable for use in building protocols where "data is in motion" (i.e. moving over a network) except in limited set of cases.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_04_aiml_ops_governance` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/tutorial_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_04_aiml_ops_governance/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_04_aiml_ops_governance/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
