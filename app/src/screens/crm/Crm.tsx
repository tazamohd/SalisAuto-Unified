/** CRM screens, split by section into sibling modules. This path stays the
 *  barrel the routes and tests import from, so no importer changes. */
export { LeadPipeline, Opportunities } from './pipeline'
export { Campaigns, EmailMarketing, SMSCampaigns, WhatsAppCampaigns, CustomerSegments } from './campaigns'
export { CRMTasks, AgentRegistry, AgentDashboard, ConversationHistory, Integrations } from './tasks-agents'
