# v2_Developer_Pack — Index

The Developer Pack is the engineering onboarding set for SALIS AUTO (engineering branches call it SLIS-GMS). It has two halves. `02_Developer_Pack` is the orientation half: how a new engineer gets productive in the first two weeks, how the React 18 + Vite client and the Node/Express + Drizzle server are laid out, and the conventions the team enforces in review. `Developer_Pack` is the practical companion: how to call the API with a session cookie, how to add a module end to end (schema → storage → route → page → translations), and the checklist that gates a release. Read the orientation half first; keep the practical half open while working. It assumes the vocabulary from `../v1_Foundations`.

| Folder / File | What it covers |
|---|---|
| `02_Developer_Pack/README.md` | Index of the orientation documents |
| `02_Developer_Pack/01_developer_onboarding.md` | First-two-weeks plan, engineering principles, rituals, quality KPIs |
| `02_Developer_Pack/02_codebase_tour.md` | Client and server layout, routing, layouts, data flow, schema and storage layer |
| `02_Developer_Pack/03_local_setup_and_conventions.md` | Local environment, env var names, migrations, production stack shape, coding and review conventions |
| `Developer_Pack/README.md` | Index of the practical companion documents |
| `Developer_Pack/01_api_quickstart.md` | Authentication modes, first calls, pagination, rate limits, WebSocket channels, health endpoints |
| `Developer_Pack/02_module_development_guide.md` | Step-by-step recipe for adding a new module across schema, storage, routes, UI, and i18n |
| `Developer_Pack/03_testing_and_release_checklist.md` | Test pyramid, QA history and known gaps, PR gates, release pipeline, rollback |

See also: `../v1_Foundations` (domain model, roles, tenancy), `../v3_AI_Layer` (AI endpoints and governance), `../05_Product_Architecture_and_Design`, `../07_Quality_Assurance_and_Testing`, `../08_Deployment_Maintenance_DevOps`.
