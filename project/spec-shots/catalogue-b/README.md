# Catalogue B screen captures

A second capture pass over largely the same screens as the parent directory,
numbered `01`–`120` with lower-case slugs (`07-appointments.png`) instead of
the parent's `001`–`235` with title-case names (`012-Appointments.png`).

**Nothing references these.** `app/src/data/generated/spec-screens.ts` cites
exactly the 232 files in the parent directory, and `master-registry.ts` carries
those paths through as `featureMapSource`. These 106 are kept because they are
genuine captures of a running build and a few show screens the referenced set
caught badly, but no generator, test or gate reads them. Treat them as
reference material, not as the spec shots.

Where the two disagree, the parent directory wins: it is what the registry
points at.

## Provenance

Both sets come from the same archive drop, alongside 356 `*.README.md` screen
specs. Of the 368 images in that drop:

- **24 captured no screen at all** — fifteen show a 404 page reading "Did you
  forget to add the page to the router?", six are blank grey, three blank
  white. Left out of both directories.
- **12 are not screen captures** — a brand palette, entity-relationship
  diagrams, role-assignment scenarios. They belong with the design material,
  not here.
- The remaining **332** are these 106 plus the 226 in the parent directory, of
  which 18 turned out to be the same 404 page (below) and are not restored.

139 of those 226 replaced Git LFS pointer files. The pointers were committed as
content against an endpoint that holds no objects, so those screenshots had
been unreadable since they landed; see the note in `.gitattributes`. Twenty-three
pointers remain: five because the archive's capture of each is a blank page
(`087`, `093`, `173`, `200` and `219`), and eighteen because it is byte-identical
to a generic "404 Page Not Found" screen — a routing failure, not a design of
the screen the file is named for. Those are left as pointers rather than
registered as evidence, since the registry reads every parent-directory file as
that screen's `featureMapSource`.
