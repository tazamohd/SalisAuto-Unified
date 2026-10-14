# Environment — evidence-2026-09-30

- **Machine:** owner's Windows 11 workstation (git-bash shell)
- **Git rev:** `2877712a69c6e6f2e95a15e0c1fd53839167f6de`
- **Database:** Docker postgres on localhost:55432 (the repository's docker-compose dev instance); two-role arrangement per server/.env — owner role for migrations, non-superuser application role for the API, verified non-vacuous by the gate runner's RLS role probe (see gates-run.txt)
- **Secrets:** server/.env sourced into the shell for the run only; values are not recorded anywhere in this pack
- **Manual steps by the operator:** none beyond sourcing the environment; the full gate run is `node project-control/release-gates.mjs` with stdout/stderr archived verbatim in gates-run.txt
- **Known deviations:** the run happened on a working tree with uncommitted changes (git status not clean); the git rev above is the last commit, and the uncommitted delta is the release-evidence work itself plus previously reported docs regen artifacts
