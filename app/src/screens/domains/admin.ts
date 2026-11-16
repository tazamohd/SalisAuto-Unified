import type { DomainScreens } from '../registry'
import { UsersTeams } from '../admin/UsersTeams'
import { Branches } from '../admin/Branches'
// ── Workshop Flow · settings & HR ──
import { SystemStatus } from '../admin/SystemStatus'
import { Organizations } from '../admin/Organizations'
import { AdvancedSettings } from '../admin/AdvancedSettings'
import { AutomationRules } from '../admin/AutomationRules'
import { Backup } from '../admin/Backup'
import { Subscription } from '../admin/Subscription'
import { Templates } from '../admin/Templates'
import { BrandIdentity } from '../admin/BrandIdentity'
import { WorkflowBuilder } from '../admin/WorkflowBuilder'
import { SuperAdmin } from '../admin/SuperAdmin'
import { DataImportExport } from '../admin/DataImportExport'
import { DocumentManagement } from '../admin/DocumentManagement'
import { OEMIntegrations } from '../admin/OEMIntegrations'
import { SystemIntegrations } from '../admin/SystemIntegrations'
import { MobileDeviceManagement } from '../admin/MobileDeviceManagement'
import { DocumentOCR } from '../admin/DocumentOCR'
import { DataBackup } from '../admin/DataBackup'
import { Tools } from '../admin/Tools'
import { DashboardWidgets } from '../admin/DashboardWidgets'
import { DataRetention } from '../admin/DataRetention'
import { DataSubjectRequests } from '../admin/DataSubjectRequests'
import { SMSIntegration } from '../integrations/SMSIntegration'
import { SalesGuide } from '../integrations/SalesGuide'
/* MVP-26 · C050: the observability posture read. */
import { Observability } from '../admin/Observability'

export const SCREENS: DomainScreens = {
  AdvancedSettings,
  AutomationRules,
  Backup,
  Branches,
  Organizations,
  Subscription,
  SuperAdmin,
  Templates,
  // ── V5-02 ──
  'Brand-Identity': BrandIdentity,
  UsersTeams,
  WorkflowBuilder,
  'Data-Import-Export': DataImportExport,
  'Document-Management': DocumentManagement,
  OEMIntegrations,
  SystemIntegrations,
  'Mobile-Device-Management': MobileDeviceManagement,
  'Document-OCR': DocumentOCR,
  'Data-Backup': DataBackup,
  Tools,
  'Dashboard-Widgets': DashboardWidgets,
  /* V5-04: data retention policies and the last run. */
  'Data-Retention': DataRetention,
  /* OC-03: data-subject erasure requests. */
  'Data-Subject-Requests': DataSubjectRequests,
  'SMS-Integration': SMSIntegration,
  'Sales-Guide': SalesGuide,
  /* MVP-26 · C050: the monitoring posture. */
  Observability,
  // ── Workshop Flow · settings & HR ──
  'System-Status': SystemStatus,
}
