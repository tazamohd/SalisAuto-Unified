// AUTHORED FILE, the source of truth: edit it directly. It began as a port of
// project/gms-data.js, which is stale; nothing regenerates this file.
import type { NavGroup } from '../types'

/** Sidebar structure. Filter with navFor(role) before rendering. */
export const NAV: readonly NavGroup[] = [
  {
    "label": "Overview",
    "icon": "Home",
    "items": [
      {
        "label": "Dashboard",
        "key": "dashboard",
        "screen": "Dashboard",
        "route": "/dashboard"
      }
    ]
  },
  {
    "label": "Operations",
    "icon": "Wrench",
    "items": [
      {
        "label": "Job Cards",
        "key": "job-cards",
        "screen": "JobCards",
        "route": "/job-cards"
      },
      {
        "label": "Floor Board",
        "key": "floor-board",
        "screen": "Floor-Board",
        "route": "/floor-board"
      },
      {
        "label": "Reception Queue",
        "key": "reception-queue",
        "screen": "Reception-Queue",
        "route": "/reception-queue"
      },
      {
        "label": "Blocked Work",
        "key": "blocked-work",
        "screen": "Blocked-Work",
        "route": "/blocked-work"
      },
      {
        "label": "Gate Pass",
        "key": "gate-pass",
        "screen": "GatePass",
        "route": "/gate-pass"
      },
      {
        "label": "Appointments",
        "key": "appointments",
        "screen": "Appointments",
        "route": "/appointments"
      },
      {
        "label": "Appointment Calendar",
        "key": "appointment-calendar",
        "screen": "AppointmentCalendar",
        "route": "/appointment-calendar"
      },
      {
        "label": "Estimates",
        "key": "estimates",
        "screen": "Estimates",
        "route": "/estimates"
      },
      {
        "label": "Customer Approval",
        "key": "customer-approval",
        "screen": "CustomerApproval",
        "route": "/customer-approval"
      },
      {
        "label": "Declined Jobs",
        "key": "declined-jobs",
        "screen": "DeclinedJobs",
        "route": "/declined-jobs"
      }
    ]
  },
  {
    "label": "Customers & Vehicles",
    "icon": "Users",
    "items": [
      {
        "label": "Customers",
        "key": "customers",
        "screen": "Customers",
        "route": "/customers"
      },
      {
        "label": "Vehicles",
        "key": "vehicles",
        "screen": "Vehicles",
        "route": "/vehicles"
      },
      {
        "label": "Customer Feedback",
        "key": "customer-feedback",
        "screen": "CustomerFeedback",
        "route": "/customer-feedback"
      },
      {
        "label": "Fleet Management",
        "key": "fleet-management",
        "screen": "FleetManagement",
        "route": "/fleet-management"
      }
    ]
  },
  {
    "label": "Inventory",
    "icon": "Package",
    "items": [
      {
        "label": "Inventory",
        "key": "inventory",
        "screen": "Inventory",
        "route": "/inventory"
      },
      {
        "label": "Parts Supply Network",
        "key": "parts-supply-network",
        "screen": "PartsSupplyNetwork",
        "route": "/parts-supply-network"
      },
      {
        "label": "Parts Network",
        "key": "parts-network",
        "screen": "PartsNetwork",
        "route": "/parts-network"
      }
    ]
  },
  {
    "label": "Team",
    "icon": "HardHat",
    "items": [
      {
        "label": "Technicians",
        "key": "technicians",
        "screen": "Technicians",
        "route": "/technicians"
      },
      {
        "label": "Technician Schedule",
        "key": "technician-schedule",
        "screen": "TechnicianSchedule",
        "route": "/technician-schedule"
      },
      {
        "label": "HR & Payroll",
        "key": "hr-payroll",
        "screen": "HRPayroll",
        "route": "/hrpayroll"
      },
      {
        "label": "HR Reports",
        "key": "hr-reports",
        "screen": "HRReports",
        "route": "/hr-reports"
      },
      {
        "label": "Technician Knowledge Base",
        "key": "technician-kb",
        "screen": "TechnicianKB",
        "route": "/technician-kb"
      }
    ]
  },
  {
    "label": "Finance",
    "icon": "CreditCard",
    "items": [
      {
        "label": "Invoices",
        "key": "invoices",
        "screen": "Invoices",
        "route": "/invoices"
      },
      {
        "label": "Payments",
        "key": "payments",
        "screen": "Payments",
        "route": "/payments"
      },
      {
        "label": "Daily close",
        "key": "daily-close",
        "screen": "Daily-Close",
        "route": "/daily-close"
      },
      {
        "label": "Quotations",
        "key": "quotes",
        "screen": "Quotes",
        "route": "/quotes"
      },
      {
        "label": "Reports",
        "key": "reports",
        "screen": "Reports",
        "route": "/reports"
      },
      {
        "label": "Reports & Analytics",
        "key": "reports-analytics",
        "screen": "ReportsAnalytics",
        "route": "/reports-analytics"
      },
      {
        "label": "Vehicle Cost Report",
        "key": "vehicle-cost-report",
        "screen": "Vehicle-Cost-Report",
        "route": "/vehicle-cost-report"
      }
    ]
  },
  {
    "label": "System",
    "icon": "Settings",
    "items": [
      {
        "label": "Subscription",
        "key": "subscription",
        "screen": "Subscription",
        "route": "/subscription"
      },
      {
        "label": "Notifications",
        "key": "notification-center",
        "screen": "NotificationCenter",
        "route": "/notification-center"
      },
      {
        "label": "Global Search",
        "key": "global-search",
        "screen": "GlobalSearch",
        "route": "/global-search"
      },
      {
        "label": "Settings",
        "key": "settings",
        "screen": "Settings",
        "route": "/settings"
      },
      {
        "label": "Advanced Settings",
        "key": "advanced-settings",
        "screen": "AdvancedSettings",
        "route": "/advanced-settings"
      },
      {
        "label": "Backup & Export",
        "key": "backup",
        "screen": "Backup",
        "route": "/backup"
      },
      {
        "label": "Profile",
        "key": "profile",
        "screen": "Profile",
        "route": "/profile"
      },
      {
        "label": "Approval Inbox",
        "key": "approval-inbox",
        "screen": "ApprovalInbox",
        "route": "/approval-inbox"
      },
      {
        "label": "OBD Diagnostics",
        "key": "obd",
        "screen": "OBDDiagnostics",
        "route": "/obddiagnostics"
      },
      {
        "label": "Diagnostic Report",
        "key": "diag-report",
        "screen": "DiagnosticReport",
        "route": "/diagnostic-report"
      },
      {
        "label": "OEM Diagnostic Software",
        "key": "oem",
        "screen": "OEMIntegrations",
        "route": "/oemintegrations"
      },
      {
        "label": "System Integrations",
        "key": "sys-int",
        "screen": "SystemIntegrations",
        "route": "/system-integrations"
      }
    ]
  },
  {
    "label": "CRM & Marketing",
    "icon": "Target",
    "items": [
      {
        "label": "Lead Pipeline",
        "key": "lead-pipeline",
        "screen": "LeadPipeline",
        "route": "/lead-pipeline"
      },
      {
        "label": "Opportunities",
        "key": "opportunities",
        "screen": "Opportunities",
        "route": "/opportunities"
      },
      {
        "label": "Campaigns",
        "key": "campaigns",
        "screen": "Campaigns",
        "route": "/campaigns"
      },
      {
        "label": "Customer Segments",
        "key": "customer-segments",
        "screen": "CustomerSegments",
        "route": "/customer-segments"
      },
      {
        "label": "CRM Tasks",
        "key": "crm-tasks",
        "screen": "CRMTasks",
        "route": "/crmtasks"
      },
      {
        "label": "Email Marketing",
        "key": "email-marketing",
        "screen": "EmailMarketing",
        "route": "/email-marketing"
      },
      {
        "label": "SMS Campaigns",
        "key": "sms-campaigns",
        "screen": "SMSCampaigns",
        "route": "/smscampaigns"
      },
      {
        "label": "WhatsApp Campaigns",
        "key": "whatsapp-campaigns",
        "screen": "WhatsAppCampaigns",
        "route": "/whats-app-campaigns"
      },
      {
        "label": "CRM Calendar",
        "key": "crm-calendar",
        "screen": "CRMCalendar",
        "route": "/crmcalendar"
      }
    ]
  },
  {
    "label": "Accounting",
    "icon": "Calculator",
    "items": [
      {
        "label": "Accounts Receivable",
        "key": "accounts-receivable",
        "screen": "Accounts-Receivable",
        "route": "/accounts-receivable",
        "section": "tabCustomers"
      },
      {
        "label": "Refund Management",
        "key": "refund-management",
        "screen": "Refund-Management",
        "route": "/refund-management",
        "section": "tabCustomers"
      },
      {
        "label": "Accounts Payable",
        "key": "accounts-payable",
        "screen": "Accounts-Payable",
        "route": "/accounts-payable",
        "section": "tabVendors"
      },
      {
        "label": "Journal Entries",
        "key": "journal-entries",
        "screen": "JournalEntries",
        "route": "/journal-entries",
        "section": "tabAccounting"
      },
      {
        "label": "Budget Management",
        "key": "budget-management",
        "screen": "Budget-Management",
        "route": "/budget-management",
        "section": "tabAccounting"
      },
      {
        "label": "Cost Centers",
        "key": "cost-centers",
        "screen": "Cost-Centers",
        "route": "/cost-centers",
        "section": "tabAccounting"
      },
      {
        "label": "Expenses",
        "key": "expenses",
        "screen": "Expenses",
        "route": "/expenses",
        "section": "tabAccounting"
      },
      {
        "label": "Bank Reconciliation",
        "key": "bank-reconciliation",
        "screen": "BankReconciliation",
        "route": "/bank-reconciliation",
        "section": "tabReview"
      },
      {
        "label": "Receipts",
        "key": "receipts",
        "screen": "Receipts",
        "route": "/receipts",
        "section": "tabReview"
      },
      {
        "label": "Trial Balance",
        "key": "trial-balance",
        "screen": "Trial-Balance",
        "route": "/trial-balance",
        "section": "tabReporting"
      },
      {
        "label": "General Ledger",
        "key": "general-ledger",
        "screen": "General-Ledger",
        "route": "/general-ledger",
        "section": "tabReporting"
      },
      {
        "label": "Financial Statements",
        "key": "financial-statements",
        "screen": "FinancialStatements",
        "route": "/financial-statements",
        "section": "tabReporting"
      },
      {
        "label": "Financial Reports",
        "key": "financial-reports",
        "screen": "FinancialReports",
        "route": "/financial-reports",
        "section": "tabReporting"
      },
      {
        "label": "Tax Management",
        "key": "tax-management",
        "screen": "TaxManagement",
        "route": "/tax-management",
        "section": "tabReporting"
      },
      {
        "label": "Partners Current Account",
        "key": "partners-current-account",
        "screen": "Partners-Current-Account",
        "route": "/partners-current-account",
        "section": "tabReporting"
      },
      {
        "label": "Accounting Settings",
        "key": "accounting-config",
        "screen": "Accounting-Config",
        "route": "/accounting/configuration",
        "section": "tabConfiguration"
      },
      {
        "label": "Chart of Accounts",
        "key": "chart-of-accounts",
        "screen": "ChartOfAccounts",
        "route": "/chart-of-accounts",
        "section": "tabConfiguration"
      },
      {
        "label": "Import from Odoo",
        "key": "odoo-import",
        "screen": "Odoo-Import",
        "route": "/accounting/configuration/import-odoo",
        "section": "tabConfiguration"
      }
    ]
  },
  {
    "label": "Reports & Analytics",
    "icon": "BarChart3",
    "items": [
      {
        "label": "Executive Dashboard",
        "key": "executive-reports",
        "screen": "ExecutiveReports",
        "route": "/executive-reports"
      },
      {
        "label": "Operational Reports",
        "key": "operational-reports",
        "screen": "OperationalReports",
        "route": "/operational-reports"
      },
      {
        "label": "Workshop Reports",
        "key": "workshop-reports",
        "screen": "WorkshopReports",
        "route": "/workshop-reports"
      },
      {
        "label": "Inventory Reports",
        "key": "inventory-reports",
        "screen": "InventoryReports",
        "route": "/inventory-reports"
      },
      {
        "label": "Sales Reports",
        "key": "sales-reports",
        "screen": "SalesReports",
        "route": "/sales-reports"
      },
      {
        "label": "Insurance Reports",
        "key": "insurance-reports",
        "screen": "InsuranceReports",
        "route": "/insurance-reports"
      },
      {
        "label": "Loan Reports",
        "key": "loan-reports",
        "screen": "LoanReports",
        "route": "/loan-reports"
      },
      {
        "label": "Custom Reports",
        "key": "custom-reports",
        "screen": "CustomReports",
        "route": "/custom-reports"
      },
      {
        "label": "BI Dashboard",
        "key": "bi-dashboard",
        "screen": "BIDashboard",
        "route": "/bidashboard"
      }
    ]
  },
  {
    "label": "Administration",
    "icon": "Shield",
    "items": [
      {
        "label": "Organizations",
        "key": "organizations",
        "screen": "Organizations",
        "route": "/organizations"
      },
      {
        "label": "Branches",
        "key": "branches",
        "screen": "Branches",
        "route": "/branches"
      },
      {
        "label": "Departments",
        "key": "departments",
        "screen": "Departments",
        "route": "/departments"
      },
      {
        "label": "Users & Teams",
        "key": "users-teams",
        "screen": "UsersTeams",
        "route": "/users-teams"
      },
      {
        "label": "Roles & Permissions",
        "key": "roles-permissions",
        "screen": "RolesPermissions",
        "route": "/roles-permissions"
      },
      {
        "label": "Integrations",
        "key": "integrations",
        "screen": "Integrations",
        "route": "/integrations"
      },
      {
        "label": "Templates",
        "key": "templates-admin",
        "screen": "Templates",
        "route": "/templates"
      },
      {
        "label": "Automation Rules",
        "key": "automation-rules",
        "screen": "AutomationRules",
        "route": "/automation-rules"
      },
      {
        "label": "Audit Log",
        "key": "audit-log",
        "screen": "AuditLog",
        "route": "/audit-log"
      }
    ]
  },
  {
    "label": "AI Platform",
    "icon": "Sparkles",
    "items": [
      {
        "label": "AI Assistant",
        "key": "ai-assistant",
        "screen": "AIAssistant",
        "route": "/aiassistant"
      },
      {
        "label": "Prompt Library",
        "key": "prompt-library",
        "screen": "PromptLibrary",
        "route": "/prompt-library"
      },
      {
        "label": "Knowledge Base",
        "key": "knowledge-base",
        "screen": "KnowledgeBase",
        "route": "/knowledge-base"
      },
      {
        "label": "Workflow Builder",
        "key": "workflow-builder",
        "screen": "WorkflowBuilder",
        "route": "/workflow-builder"
      },
      {
        "label": "Agent Dashboard",
        "key": "agent-dashboard",
        "screen": "AgentDashboard",
        "route": "/agent-dashboard"
      },
      {
        "label": "Agent Registry",
        "key": "agent-registry",
        "screen": "AgentRegistry",
        "route": "/agent-registry"
      },
      {
        "label": "Conversation History",
        "key": "conversation-history",
        "screen": "ConversationHistory",
        "route": "/conversation-history"
      },
      {
        "label": "Model Settings",
        "key": "model-settings",
        "screen": "ModelSettings",
        "route": "/model-settings"
      },
      {
        "label": "AI Analytics",
        "key": "ai-analytics",
        "screen": "AIAnalytics",
        "route": "/aianalytics"
      },
      {
        "label": "AI Automation",
        "key": "ai-automation",
        "screen": "AI-Automation",
        "route": "/ai-automation"
      },
      {
        "label": "Damage Assessment",
        "key": "smart-damage-assessment",
        "screen": "Smart-Damage-Assessment",
        "route": "/smart-damage-assessment"
      },
      {
        "label": "Fraud Detection",
        "key": "ml-fraud-detection",
        "screen": "ML-Fraud-Detection",
        "route": "/ml-fraud-detection"
      },
      {
        "label": "Neural Prediction",
        "key": "neural-network-prediction",
        "screen": "Neural-Network-Prediction",
        "route": "/neural-network-prediction"
      },
      {
        "label": "Voice Commands",
        "key": "voice-commands",
        "screen": "Voice-Commands",
        "route": "/voice-commands"
      },
      {
        "label": "Voice Interface",
        "key": "voice-command-interface",
        "screen": "Voice-Command-Interface",
        "route": "/voice-command-interface"
      }
    ]
  },
  {
    "label": "Portals",
    "icon": "Building2",
    "items": [
      {
        "label": "Technician Portal",
        "key": "technician-portal",
        "screen": "TechnicianPortal",
        "route": "/technician-portal"
      },
      {
        "label": "Customer Portal",
        "key": "customer-portal",
        "screen": "CustomerPortal",
        "route": "/customer-portal"
      },
      {
        "label": "Supplier Portal",
        "key": "supplier-portal",
        "screen": "SupplierPortal",
        "route": "/supplier-portal"
      },
      {
        "label": "Procurement Portal",
        "key": "procurement-portal",
        "screen": "ProcurementPortal",
        "route": "/procurement-portal"
      },
      {
        "label": "Call Center",
        "key": "call-center",
        "screen": "CallCenter",
        "route": "/call-center"
      },
      {
        "label": "Inbox",
        "key": "inbox",
        "screen": "Inbox",
        "route": "/inbox"
      },
      {
        "label": "Call Logs",
        "key": "call-logs",
        "screen": "CallCenter.Logs",
        "route": "/call-center/logs"
      },
      {
        "label": "Kiosk Check-In",
        "key": "kiosk",
        "screen": "KioskCheckIn",
        "route": "/kiosk-check-in"
      },
      {
        "label": "Super Admin",
        "key": "super-admin",
        "screen": "SuperAdmin",
        "route": "/super-admin"
      }
    ]
  }
]
