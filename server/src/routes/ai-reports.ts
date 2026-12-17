/** AI assistant usage from what the platform actually records (§A10).
 *
 *  `AIAnalytics` showed an honest GAP state under BLK-013 naming a collection
 *  called `aiAnalytics` that does not exist. Two of the four figures it wanted
 *  still do not: response time and satisfaction are measured nowhere in this
 *  system, and no join produces them. The other two are recorded and were
 *  simply never read here — `conversations` carries a title, the person, a
 *  message count and a date; `aiAgents` carries a status and a task count.
 *
 *  So this reports usage in the narrow sense the data supports: how many
 *  conversations exist, how many messages they hold, how that splits by month,
 *  and how the configured agents divide by status. It does not report query
 *  latency, satisfaction, or a token total, and it says so in the payload
 *  rather than leaving a reader to assume the absence means zero.
 *
 *  Why an endpoint rather than a client sum: message counts across every
 *  conversation is a cross-record aggregate and the list endpoint caps
 *  `pageSize` at 200, so a screen adding up the page it holds would report a
 *  fraction of the history as the whole of it — the §A10 failure these report
 *  endpoints exist to prevent. The month grouping is a second reason: the
 *  collection's `present()` serves `conversationDate` through `dateUS()`, a
 *  display string, so a month can only be derived from the column itself.
 *
 *  **Tokens are deliberately not summed.** `conversations.tokens_label` is a
 *  pre-formatted label (`varchar(24)`, values like `2.4k`), not a number.
 *  Parsing it into arithmetic would invent precision the column never had, so
 *  it is left to the row list to display verbatim and `tokensAggregated:
 *  false` records why no total appears.
 *
 *  Gated on `ai:v` — the module both collections already belong to, so no cell
 *  in the RBAC matrix moves.
 *
 *  The rules live in `modules/ai-reports/ai-reports.service.ts` and the queries
 *  in its repository; this file checks the grant and answers.
 */
import type { FastifyInstance } from 'fastify'
import { withTenant } from '../db/tenant'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import * as aiReports from '../modules/ai-reports/ai-reports.service'

export function registerAiReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/ai/reports/usage-summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'ai', 'v')

    return withTenant(deps.db, principal, (tx) => aiReports.aiUsageSummaryFor(tx))
  })
}
