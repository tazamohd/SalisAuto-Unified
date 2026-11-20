# Repository cleanup log — 2026-11-20

Session: repository cleanup (branch `chore/repo-cleanup-2026-11-20`, PR to `main`).
Every file below was checked before deletion; all deleted files were **0 bytes** (no content).

## Root junk files deleted (untracked, all 0 bytes)

Shell-fragment names created by mis-quoted commands:

- `'`
- `(await`
- `(data.activeIncident`
- `({`
- `,`
- `expect(within(line).getByRole('button'`
- `flagResult(next.kind`
- `fs.readFileSync(f`
- `k.startsWith('check')`
- `p.path+'`
- `path.relative(APP`
- `void`
- `workflow`
- `{,`
- `{,+`
- `{console.log('smoke`
- `ÏÏ¿ÏúÏ¬` (mojibake name, bytes `\303\217\302\277\303\217\302\273...`)
- `┘àÏ¬Ï¿┘é┘è` (mojibake name, bytes `\342\224\230\303\240...`)
- `358`
- `a33fbf0cc7`
- `b.raw`
- `(rtl`
- `console.log(x.Fingerprint))`
- `w.id`
- `withRefresh(await`
- `Ï¿Ï»ÏúÏ¬` (second mojibake name)

Note: other concurrently running agent sessions are still producing these
zero-byte shell-fragment files (several appeared during this cleanup); the
root may need a re-sweep once those sessions end.

## Tracked junk files removed via `git rm` (all 0 bytes)

- `ÔÇö` (mojibake name, bytes `\303\224\303\207\303\266`)
- `i`
- `a.wave`

## Root one-off scripts moved to `tools/archive/` (git mv; nothing imports them — verified by repo-wide grep)

- `analyze-drizzle.mjs`, `analyze-drizzle2.mjs`, `analyze-drizzle3.mjs`, `analyze-drizzle4.mjs`
- `analyze-remote.mjs`, `analyze5.mjs`
- `fix-appointment.mjs`, `fix-drizzle.mjs`, `fix-drizzle2.mjs`, `fix-drizzle3.mjs`
- `resolve-ar.mjs`, `resolve-ar2.mjs`
- `chain.mjs`

## .gitignore entries added

`.blitz-worktree/`, `.fleet-worktrees/`, `.zwork/`, `.claude-flow/`, `.manus/`,
`_quarantine-*/`, `_review-scratch/`, `firebase-debug.log`, `audit-*/logs/`

## Committed

- `audit-2026-11-18/00-MVP-ACCEPTANCE-AUDIT.md` (baseline audit; its `logs/` dir stays ignored/uncommitted)
- This log file.

## Remote branches archive-tagged then deleted

(filled in by the branch-cleanup step; every deleted branch gets tag `archive/<branch-name>` on its tip first)

<!-- BRANCHES -->

## Worktrees removed

(filled in by the worktree-cleanup step)

<!-- WORKTREES -->

## Preserved work (nothing lost)

- `stash@{0}` — "cleanup-2026-11-20: pre-pull WIP (103 modified files)": uncommitted WIP (Control Room design alignment + auth-lane WIP) stashed before fast-forwarding `docs/message-deliveries-rls-notes` from 5e52fa2a12 to a4667771ce. Conflicts with origin's ar-overrides shard split (d66a15a92c); the "control room" session will restore and resolve it.
- Untracked local `app/src/data/ar-overrides-4.ts` (differed from the incoming committed version) backed up to the session scratchpad as `ar-overrides-4.ts.local`.
