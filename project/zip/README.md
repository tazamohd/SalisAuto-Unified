# zip — Index

This folder is the staging area for packaged documentation bundles. A bundle is assembled here from the PROJECT folders (chiefly the `g/` library, the approved documents in `2/`, and the data templates), checked against the mandatory checklist, archived under the naming convention `salisauto_<Bundle>_<YYYYMMDD>.zip`, and then delivered. Nothing in this folder is a source document; edit the originals in their home folders and rebuild the bundle. The PMO, documentation owners, customer success and partner managers use it.

| File | What it covers |
|---|---|
| `01_packaging_procedure.md` | Naming convention, standard bundle layout, ten-step assembly procedure, exclusion sweep for secrets and personal data, mandatory checklist, versioning rules |
| `02_bundle_catalog.md` | Numbered bundles and their feeder folders, section-level bundles from the g library, stage packs, classification and disclosure rules, build log |

Working rules:

- Staging folders and archives are temporary; delete the staging folder after the archive is verified.
- Never place environment files, keys, credentials or customer personal data here, even briefly.
- Record every build in the catalog's build log.

See also:

- `../g/9-Documentation Index/` — master index and documentation standards
- `../salisauto_Full_20_Bundles_MasterPack/` and the other `../salisauto_*` folders — bundle staging areas at the PROJECT root
- `../Stages/` — stage packs that can be bundled the same way
- `../vehicle_data_templates/` — templates shipped in the Integration Suite and customer migration bundles
