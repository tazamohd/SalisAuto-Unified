# known-flakes

- This repository has a documented history of GitHub Actions `startup_failure` with zero jobs registered, on every workflow and every branch, unrelated to the YAML (noted 2026-10-20 and again 2026-11-20 in `.github/workflows/ci.yml`). The October remedy was touching the workflow file. If runs still fail to start after that, the cause is account-level (Actions minutes or a spending limit) and no repository change fixes it. Report this; do not edit workflow YAML chasing it.
- The `app` test step takes ~10 minutes on a fast runner and 16-18 on a slow one. The build job timeout is 30 minutes for that reason. A job cancelled at the timeout with no failing test is a slow host, not a broken test.
