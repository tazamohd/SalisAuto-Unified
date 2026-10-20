# Risk Register

| | |
|---|---|
| **Project** | SALIS AUTO — Enterprise Garage Management System (GMS) |
| **Document ID** | `07_RISK_ISSUES/RISK_REGISTER.md` |
| **Owner** | [Assign Owner] |
| **Status** | Active |
| **Version** | 0.1 |
| **Last Updated** | 2026-09-12 |

---

## Register

| ID | Risk | Workstream | Likelihood | Impact | Mitigation | Owner | Status |
|---|---|---|---|---|---|---|---|
| R-01 | No shell reads real data — production launch blocked until all 9 are wired | Foundation | High | High | Prioritize data-wiring in current sprint | Tazamohd | Open |
| R-02 | Exposed GitHub PATs not confirmed rotated | Security | Medium | High | Rotate immediately, enable secret scanning | Tazamohd | Open |
| R-03 | CSP disabled — XSS/injection exposure | Security | Medium | High | Enable and test CSP before any public launch | Tazamohd | Open |
| R-04 | Single founder — bus-factor risk across product, AI, compliance, and GTM | Team | Medium | High | Document decisions/architecture; plan key hires | Tazamohd | Open |
| R-05 | ZATCA e-invoicing requirements change before certification | Accounting & Finance | Low | High | Monitor ZATCA updates; keep invoicing module modular | Tazamohd | Open |
| R-06 | PDPL/SDAIA compliance gap discovered late | Security | Medium | High | Run a compliance review before onboarding real tenant data | Tazamohd | Open |

