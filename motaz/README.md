# Motaz Control

Start from the repository root with `node motaz/dashboard.mjs`, then open http://127.0.0.1:8790.

The dashboard binds to loopback only. It reads Git and release artifacts without running gates or writing application source. Artifact PASS values are not fresh certification.

Questions can be added manually and replies saved centrally in `conductor-state/requests.json`. Replies are local drafts, not delivered messages. Do not enter credentials or secrets. Automated provider collection, delivery, worker dispatch, Sahel and Ruflo adapters are not connected.

Review on 2026-10-09 found HEAD 51285673a, branch sprint/app-integration-owner-f, missing prior conductor and task state, and a release artifact dated 2026-09-02 with 8 PASS / 3 FAIL / 3 UNCHECKABLE. Existing parallel changes were preserved. Restore and reconcile the missing task registry before assigning new workers.

Verification: Node syntax check passed; HTTP status and page endpoints returned 200; unauthorized write returned 403; rendered browser state showed the current HEAD and gate counts. No full release suite was run. No commits or external messages were sent.
