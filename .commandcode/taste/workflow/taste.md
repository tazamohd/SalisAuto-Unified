# Workflow preferences

- Prefers live persistence tests — driving the real API against a real database — over mocked or fixture-only tests for critical flows. Confidence: 0.7
- Wants persistence verified directly in the database under RLS (row-level security / tenant isolation), not only through API responses. Confidence: 0.7
- Tracks revenue-critical flows as named "golden paths" (e.g., "the money path") and expects each to have a dedicated end-to-end test. Confidence: 0.6
- Consults the owner before choosing a third-party provider, and reads the codebase first so the question is well-informed (e.g., offered vendor options with a recommendation). Confidence: 0.8
- Expects integrations to be proven on staging, not just locally; when deployment access is unavailable, provides exact step-by-step verification. Confidence: 0.8
- Prefers contract tests that stub global `fetch` and assert the exact outbound request shape instead of calling real third-party APIs. Confidence: 0.6
- For legal/compliance document changes, expects a formal counsel handoff package (before/after summary, rationale, review items, and sign-off checklist). Confidence: 0.6
- After a milestone, builds mobile artifacts against staging and smoke-tests a critical flow (e.g., login) to confirm environment wiring. Confidence: 0.5
- Expects compliance/verification passes (e.g., ZATCA sandbox signing/clearance) to be backed by recorded evidence. Confidence: 0.6
- Preserves existing work and does not commit or push changes unless explicitly asked. Confidence: 0.8
