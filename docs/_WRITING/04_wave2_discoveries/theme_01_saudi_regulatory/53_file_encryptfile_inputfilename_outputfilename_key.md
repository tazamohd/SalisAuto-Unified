# File Encryptfile Inputfilename Outputfilename Key

_Wave-2 discovery doc drafted on 2026-06-19 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/class_defuse_crypto_file_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

Class: Defuse\Crypto\File ========================== Instance Methods ----------------- This class has no instance methods. Static Methods --------------- **Description:** Encrypts a file using a secret key. `$inputFilename` is the path to a file containing the plaintext to encrypt. `$outputFilename` is the path to save the ciphertext file. `$key` is an instance of `Key` containing the secret key for encryption. **Behavior:** Encrypts the contents of the input file, writing the result to the output file.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/class_defuse_crypto_file_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

If the output file already exists, it is overwritten. **Return value:** Does not return a value. **Exceptions:** - `Defuse\Crypto\Exception\IOException` is thrown if there is an I/O error. - `Defuse\Crypto\Exception\EnvironmentIsBrokenException` is thrown either when the platform the code is running on cannot safely perform encryption for some reason (e.g.

## Connection to the parent theme

it lacks a secure random number generator), or the runtime tests detected a bug in this library. **Side-effects and performance:** None. **Cautions:** The ciphertext output by this method is decryptable by anyone with knowledge of the key `$key`. It is the caller's responsibility to keep `$key` secret.

## Differences from existing wave-1 expansions

Where `$key` should be stored is up to the caller and depends on the threat model the caller is designing their application under. If you are unsure where to store `$key`, consult with a professional cryptographer to get help designing your application. Please note that **encryption does not, and is not intended to, hide the *length* of the data being encrypted.** For example, it is not safe to encrypt a field in which only a small number of different-length values are possible (e.g. "male" or "female") since it would be possible to tell what the plaintext is by looking at the length of the ciphertext.

## Open questions raised

In order to do this safely, it is your responsibility to, before encrypting, pad the data out to the length of the longest string that will ever be encrypted. This way, all plaintexts are the same length, and no information about the plaintext can be gleaned from the length of the ciphertext. **Description:** Decrypts a file using a secret key. `$inputFilename` is the path to a file containing the ciphertext to decrypt.

## Recommended next steps

`$outputFilename` is the path to save the decrypted plaintext file. `$key` is an instance of `Key` containing the secret key for decryption. **Behavior:** Decrypts the contents of the input file, writing the result to the output file. If the output file already exists, it is overwritten.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/class_defuse_crypto_file_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
