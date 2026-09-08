# Packaging Procedure for Documentation Bundles

| | |
|---|---|
| **Audience** | PMO, documentation owners, customer success and partner managers who ship bundles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [README.md](README.md) · [02_bundle_catalog.md](02_bundle_catalog.md) · `../g/9-Documentation Index/01_master_documentation_index.md` · `../g/9-Documentation Index/02_documentation_standards_and_naming.md` |

## Summary

This procedure describes how to assemble a documentation bundle from the PROJECT folders into a single archive in `zip/`, how to name it, what must be inside, and what must never be inside. Bundles are what customers, partners, auditors and investors receive, so the checklist at the end is mandatory. The `zip/` folder is a staging area only; long-term storage is the release record or the shared drive named in the PMO register.

## Naming convention

```
salisauto_<Bundle>_<YYYYMMDD>.zip
```

| Part | Rule | Example |
|---|---|---|
| `salisauto` | Fixed prefix, lowercase | `salisauto` |
| `<Bundle>` | Bundle name in PascalCase or the numbered bundle label, no spaces | `Training_Academy_Bundle16`, `Technical`, `Partner_Enablement_Bundle19` |
| `<YYYYMMDD>` | Build date, Gregorian | `20260905` |
| Extension | `.zip` only | |

Examples: `salisauto_Training_Academy_Bundle16_20260905.zip`, `salisauto_Core_Project_Documents_20260905.zip`. A rebuilt bundle on the same day appends `_v2`, `_v3`.

## Standard bundle layout

```
salisauto_<Bundle>_<YYYYMMDD>/
  README.md              bundle index: purpose, audience, version label, contents, contact
  VERSION.md             version label, build date, source commit or folder snapshot, builder
  01_.../                one folder per section copied from PROJECT, numbering preserved
  02_.../
  assets/                images or PDFs referenced by the documents (optional)
```

Keep the PROJECT numbering so cross-links between documents still resolve. Do not flatten folders; several documents link to siblings with relative paths.

## Assembly procedure

1. **Choose the bundle** from the catalog in [02_bundle_catalog.md](02_bundle_catalog.md) and note which PROJECT folders feed it.
2. **Create a staging folder** in `zip/` named exactly as the archive will be named, without the extension.
3. **Copy the source folders** from PROJECT (for example `g/3-User and Training Guides_`) into the staging folder. Quote every path; folder names contain spaces and `&`.
4. **Write `README.md`** in the staging folder: bundle purpose, intended audience, the version label, a table of contents listing every file with a one-line description, and the support contact `support@salisauto.app`.
5. **Write `VERSION.md`**: version label (for example `v1.0`), build date, the PROJECT snapshot or commit used, and the builder's name.
6. **Run the exclusion sweep** (next section) and remove anything that fails.
7. **Check links** by opening each README and following every relative link inside the staging folder.
8. **Create the archive** from the staging folder so the top-level entry inside the zip is the bundle folder itself:

   ```bash
   cd "/c/Users/Salisco/OneDrive/Desktop/PROJECT/zip"
   zip -r "salisauto_<Bundle>_<YYYYMMDD>.zip" "salisauto_<Bundle>_<YYYYMMDD>"
   ```

   On Windows PowerShell, `Compress-Archive -Path ".\salisauto_<Bundle>_<YYYYMMDD>" -DestinationPath ".\salisauto_<Bundle>_<YYYYMMDD>.zip"` produces the same layout.

9. **Record the build** in the bundle catalog table (date, version, builder, recipient).
10. **Deliver** through the approved channel and delete the staging folder once the archive is verified; the archive may stay in `zip/` until the release record takes it.

## Exclusion sweep

Before archiving, search the staging folder for anything in the left column and act as shown.

| Never include | Action |
|---|---|
| Environment files, `.env*`, `*.pem`, `*.key`, keystores | Delete |
| API keys, tokens, passwords, connection strings, account credentials in any file | Delete or redact; variables may be named, never valued |
| Customer personal data (names, phones, national IDs, plates tied to people) | Replace with the synthetic examples from `vehicle_data_templates/` |
| Internal-only material (compensation, legal matters, security incident detail, banking) | Remove unless the bundle is explicitly internal |
| Build artefacts, `node_modules`, `dist`, lock files | Delete |
| Machine-named bulk exports (for example uncurated `visuals/` PNGs) | Remove or curate and rename |
| Superseded document versions | Remove; keep only the current status |

A useful sweep in Git Bash:

```bash
grep -rniE "api[_-]?key|secret|password|token|BEGIN (RSA|PRIVATE)|postgres://|mongodb://" "salisauto_<Bundle>_<YYYYMMDD>" || echo "clean"
```

Any hit must be reviewed by hand before the archive is built.

## Mandatory checklist

- [ ] Archive name follows `salisauto_<Bundle>_<YYYYMMDD>.zip`
- [ ] Bundle `README.md` present with purpose, audience, version label, contents table, support contact
- [ ] `VERSION.md` present with version label, build date, snapshot reference, builder
- [ ] No secrets: exclusion sweep run and hits resolved
- [ ] No customer personal data; examples are synthetic
- [ ] Every document in the bundle has status Draft, In review or Approved; none Superseded
- [ ] Relative links resolve inside the bundle
- [ ] Folder numbering preserved from PROJECT
- [ ] Arabic versions included where the bundle is customer-facing, or their absence stated in the README
- [ ] Build recorded in the bundle catalog

## Versioning rules

- Version label lives in `VERSION.md` and in the bundle README; it is the version of the bundle, not of the individual documents.
- Bump the minor version when documents are updated without structural change (v1.0 → v1.1); bump the major version when sections are added or removed (v1.x → v2.0).
- The build date in the filename is always the date of assembly; two versions on one day use the `_v2` suffix.
- Superseded bundles are deleted from `zip/` once the release record holds them.

## Open items

- Confirm the release record location that holds delivered bundles long-term.
- Decide whether PDF renderings of the Markdown are required for customer-facing bundles.
- Assign a bundle owner per catalog entry.
