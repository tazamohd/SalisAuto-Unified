// AUTHORED FILE, the source of truth: edit it directly. It began as a port of
// project/gms-data.js, which is stale; nothing regenerates this file.
import type { SpecScreenRef } from '../types'

/** The product's full feature map — 233 screens parsed from
 *  project/spec/. 30 have a matching `.dc.html` design;
 *  the rest have only a screenshot and a templated spec.
 *  Routing fields only; the prose is in `spec-screen-details.ts`,
 *  loaded lazily so it stays out of the entry chunk. */
export const SPEC_SCREENS: readonly SpecScreenRef[] = [
  {
    "id": "001",
    "name": "Dashboard-Home",
    "title": "Dashboard Home",
    "route": "/dashboard-home",
    "designScreen": null
  },
  {
    "id": "002",
    "name": "Welcome-Page",
    "title": "Welcome Page",
    "route": "/welcome-page",
    "designScreen": null
  },
  {
    "id": "003",
    "name": "Dashboard-Main",
    "title": "Dashboard Main",
    "route": "/dashboard-main",
    "designScreen": null
  },
  {
    "id": "004",
    "name": "Customers-List",
    "title": "Customers List",
    "route": "/customers-list",
    "designScreen": null
  },
  {
    "id": "005",
    "name": "Customer-Feedback",
    "title": "Customer Feedback",
    "route": "/customer-feedback",
    "designScreen": "CustomerFeedback"
  },
  {
    "id": "006",
    "name": "Customer-Loyalty",
    "title": "Customer Loyalty",
    "route": "/customer-loyalty",
    "designScreen": null
  },
  {
    "id": "007",
    "name": "Customer-Reviews-Ratings",
    "title": "Customer Reviews Ratings",
    "route": "/customer-reviews-ratings",
    "designScreen": null
  },
  {
    "id": "008",
    "name": "Referral-Program",
    "title": "Referral Program",
    "route": "/referral-program",
    "designScreen": null
  },
  {
    "id": "009",
    "name": "Customer-Portal",
    "title": "Customer Portal",
    "route": "/customer-portal",
    "designScreen": "CustomerPortal"
  },
  {
    "id": "010",
    "name": "Loyalty-Program",
    "title": "Loyalty Program",
    "route": "/loyalty-program",
    "designScreen": null
  },
  {
    "id": "011",
    "name": "Customer-LTV-Analysis",
    "title": "Customer LTV Analysis",
    "route": "/customer-ltv-analysis",
    "designScreen": null
  },
  {
    "id": "012",
    "name": "Appointments",
    "title": "Appointments",
    "route": "/appointments",
    "designScreen": "Appointments"
  },
  {
    "id": "013",
    "name": "Appointment-Reminders",
    "title": "Appointment Reminders",
    "route": "/appointment-reminders",
    "designScreen": null
  },
  {
    "id": "014",
    "name": "Calendar",
    "title": "Calendar",
    "route": "/calendar",
    "designScreen": null
  },
  {
    "id": "015",
    "name": "Workshop-Calendar",
    "title": "Workshop Calendar",
    "route": "/workshop-calendar",
    "designScreen": null
  },
  {
    "id": "016",
    "name": "AI-Scheduling",
    "title": "AI Scheduling",
    "route": "/ai-scheduling",
    "designScreen": null
  },
  {
    "id": "017",
    "name": "Smart-Assignment",
    "title": "Smart Assignment",
    "route": "/smart-assignment",
    "designScreen": null
  },
  {
    "id": "018",
    "name": "Routing-Optimizer",
    "title": "Routing Optimizer",
    "route": "/routing-optimizer",
    "designScreen": null
  },
  {
    "id": "019",
    "name": "Vehicles",
    "title": "Vehicles",
    "route": "/vehicles",
    "designScreen": "Vehicles"
  },
  {
    "id": "020",
    "name": "Vehicles-List",
    "title": "Vehicles List",
    "route": "/vehicles-list",
    "designScreen": null
  },
  {
    "id": "021",
    "name": "Vehicle-Inspections",
    "title": "Vehicle Inspections",
    "route": "/vehicle-inspections",
    "designScreen": null
  },
  {
    "id": "022",
    "name": "Vehicle-Checklist",
    "title": "Vehicle Checklist",
    "route": "/vehicle-checklist",
    "designScreen": null
  },
  {
    "id": "023",
    "name": "Vehicle-History",
    "title": "Vehicle History",
    "route": "/vehicle-history",
    "designScreen": null
  },
  {
    "id": "024",
    "name": "Vehicle-Health-Monitoring",
    "title": "Vehicle Health Monitoring",
    "route": "/vehicle-health-monitoring",
    "designScreen": null
  },
  {
    "id": "025",
    "name": "Vehicle-Tracking",
    "title": "Vehicle Tracking",
    "route": "/vehicle-tracking",
    "designScreen": null
  },
  {
    "id": "026",
    "name": "Vehicle-Storage",
    "title": "Vehicle Storage",
    "route": "/vehicle-storage",
    "designScreen": null
  },
  {
    "id": "027",
    "name": "VIN-Decoder",
    "title": "VIN Decoder",
    "route": "/vin-decoder",
    "designScreen": null
  },
  {
    "id": "028",
    "name": "Fleet-Management",
    "title": "Fleet Management",
    "route": "/fleet-management",
    "designScreen": "FleetManagement"
  },
  {
    "id": "029",
    "name": "Fleet-Tracking",
    "title": "Fleet Tracking",
    "route": "/fleet-tracking",
    "designScreen": null
  },
  {
    "id": "030",
    "name": "Tire-Management",
    "title": "Tire Management",
    "route": "/tire-management",
    "designScreen": null
  },
  {
    "id": "031",
    "name": "Loaner-Vehicles",
    "title": "Loaner Vehicles",
    "route": "/loaner-vehicles",
    "designScreen": null
  },
  {
    "id": "032",
    "name": "Towing-Assistance",
    "title": "Towing Assistance",
    "route": "/towing-assistance",
    "designScreen": null
  },
  {
    "id": "033",
    "name": "Towing-Services",
    "title": "Towing Services",
    "route": "/towing-services",
    "designScreen": null
  },
  {
    "id": "034",
    "name": "Telematics-Integration",
    "title": "Telematics Integration",
    "route": "/telematics-integration",
    "designScreen": null
  },
  {
    "id": "035",
    "name": "Digital-Vehicle-Walkaround",
    "title": "Digital Vehicle Walkaround",
    "route": "/digital-vehicle-walkaround",
    "designScreen": null
  },
  {
    "id": "036",
    "name": "License-Plate-Recognition",
    "title": "License Plate Recognition",
    "route": "/license-plate-recognition",
    "designScreen": null
  },
  {
    "id": "037",
    "name": "Diagnostics-OBD-Hub",
    "title": "Diagnostics OBD Hub",
    "route": "/diagnostics-obd-hub",
    "designScreen": null
  },
  {
    "id": "038",
    "name": "Predictive-Diagnostics",
    "title": "Predictive Diagnostics",
    "route": "/predictive-diagnostics",
    "designScreen": null
  },
  {
    "id": "039",
    "name": "Predictive-Maintenance",
    "title": "Predictive Maintenance",
    "route": "/predictive-maintenance",
    "designScreen": null
  },
  {
    "id": "040",
    "name": "OEM-Software-Subscriptions",
    "title": "OEM Software Subscriptions",
    "route": "/oem-software-subscriptions",
    "designScreen": null
  },
  {
    "id": "041",
    "name": "Job-Cards",
    "title": "Job Cards",
    "route": "/job-cards",
    "designScreen": "JobCards"
  },
  {
    "id": "042",
    "name": "Service-Templates",
    "title": "Service Templates",
    "route": "/service-templates",
    "designScreen": null
  },
  {
    "id": "043",
    "name": "Service-Bay-Dashboard",
    "title": "Service Bay Dashboard",
    "route": "/service-bay-dashboard",
    "designScreen": null
  },
  {
    "id": "044",
    "name": "Live-Service-Tracking",
    "title": "Live Service Tracking",
    "route": "/live-service-tracking",
    "designScreen": null
  },
  {
    "id": "045",
    "name": "Quality-Control",
    "title": "Quality Control",
    "route": "/quality-control",
    "designScreen": null
  },
  {
    "id": "046",
    "name": "Computer-Vision-QC",
    "title": "Computer Vision QC",
    "route": "/computer-vision-qc",
    "designScreen": null
  },
  {
    "id": "047",
    "name": "Estimates",
    "title": "Estimates",
    "route": "/estimates",
    "designScreen": "Estimates"
  },
  {
    "id": "048",
    "name": "Invoices",
    "title": "Invoices",
    "route": "/invoices",
    "designScreen": "Invoices"
  },
  {
    "id": "049",
    "name": "Video-Estimates",
    "title": "Video Estimates",
    "route": "/video-estimates",
    "designScreen": null
  },
  {
    "id": "050",
    "name": "Video-Consultations",
    "title": "Video Consultations",
    "route": "/video-consultations",
    "designScreen": null
  },
  {
    "id": "051",
    "name": "Payments",
    "title": "Payments",
    "route": "/payments",
    "designScreen": "Payments"
  },
  {
    "id": "052",
    "name": "Stripe-Payment-Processing",
    "title": "Stripe Payment Processing",
    "route": "/stripe-payment-processing",
    "designScreen": null
  },
  {
    "id": "053",
    "name": "Refund-Management",
    "title": "Refund Management",
    "route": "/refund-management",
    "designScreen": null
  },
  {
    "id": "054",
    "name": "Inventory-Management",
    "title": "Inventory Management",
    "route": "/inventory-management",
    "designScreen": null
  },
  {
    "id": "055",
    "name": "Parts-Availability",
    "title": "Parts Availability",
    "route": "/parts-availability",
    "designScreen": null
  },
  {
    "id": "056",
    "name": "Parts-Auto-Reorder",
    "title": "Parts Auto Reorder",
    "route": "/parts-auto-reorder",
    "designScreen": null
  },
  {
    "id": "057",
    "name": "Smart-Parts-Recommender",
    "title": "Smart Parts Recommender",
    "route": "/smart-parts-recommender",
    "designScreen": null
  },
  {
    "id": "058",
    "name": "Smart-Parts-Recommendations",
    "title": "Smart Parts Recommendations",
    "route": "/smart-parts-recommendations",
    "designScreen": null
  },
  {
    "id": "059",
    "name": "Smart-Inventory-Forecasting",
    "title": "Smart Inventory Forecasting",
    "route": "/smart-inventory-forecasting",
    "designScreen": null
  },
  {
    "id": "060",
    "name": "Automated-Reordering",
    "title": "Automated Reordering",
    "route": "/automated-reordering",
    "designScreen": null
  },
  {
    "id": "061",
    "name": "Spare-Parts",
    "title": "Spare Parts",
    "route": "/spare-parts",
    "designScreen": null
  },
  {
    "id": "062",
    "name": "Barcode-Scanner",
    "title": "Barcode Scanner",
    "route": "/barcode-scanner",
    "designScreen": null
  },
  {
    "id": "063",
    "name": "Internal-Warehouse",
    "title": "Internal Warehouse",
    "route": "/internal-warehouse",
    "designScreen": null
  },
  {
    "id": "064",
    "name": "Interactive-3D-Parts",
    "title": "Interactive 3D Parts",
    "route": "/interactive-3-d-parts",
    "designScreen": null
  },
  {
    "id": "065",
    "name": "Parts-Marketplace",
    "title": "Parts Marketplace",
    "route": "/parts-marketplace",
    "designScreen": null
  },
  {
    "id": "066",
    "name": "Dynamic-Pricing",
    "title": "Dynamic Pricing",
    "route": "/dynamic-pricing",
    "designScreen": null
  },
  {
    "id": "067",
    "name": "Intelligent-Price-Optimizer",
    "title": "Intelligent Price Optimizer",
    "route": "/intelligent-price-optimizer",
    "designScreen": null
  },
  {
    "id": "068",
    "name": "Suppliers",
    "title": "Suppliers",
    "route": "/suppliers",
    "designScreen": null
  },
  {
    "id": "069",
    "name": "Purchase-Orders",
    "title": "Purchase Orders",
    "route": "/purchase-orders",
    "designScreen": null
  },
  {
    "id": "070",
    "name": "Vendor-Supplier-Portal",
    "title": "Vendor Supplier Portal",
    "route": "/vendor-supplier-portal",
    "designScreen": null
  },
  {
    "id": "071",
    "name": "Parts-Network-Dashboard",
    "title": "Parts Network Dashboard",
    "route": "/parts-network-dashboard",
    "designScreen": null
  },
  {
    "id": "072",
    "name": "Parts-Network-Send-Request",
    "title": "Parts Network Send Request",
    "route": "/parts-network/send-request",
    "designScreen": "PartsNetwork.SendRequest"
  },
  {
    "id": "073",
    "name": "Parts-Network-My-Requests",
    "title": "Parts Network My Requests",
    "route": "/parts-network-my-requests",
    "designScreen": null
  },
  {
    "id": "074",
    "name": "Parts-Network-Incoming-Requests",
    "title": "Parts Network Incoming Requests",
    "route": "/parts-network-incoming-requests",
    "designScreen": null
  },
  {
    "id": "075",
    "name": "Parts-Network-Quotations",
    "title": "Parts Network Quotations",
    "route": "/parts-network/quotations",
    "designScreen": "PartsNetwork.Quotations"
  },
  {
    "id": "076",
    "name": "Parts-Network-Members",
    "title": "Parts Network Members",
    "route": "/parts-network/members",
    "designScreen": "PartsNetwork.Members"
  },
  {
    "id": "077",
    "name": "Parts-Network-Orders",
    "title": "Parts Network Orders",
    "route": "/parts-network/orders",
    "designScreen": "PartsNetwork.Orders"
  },
  {
    "id": "078",
    "name": "Parts-Supply-Network",
    "title": "Parts Supply Network",
    "route": "/parts-supply-network",
    "designScreen": "PartsSupplyNetwork"
  },
  {
    "id": "079",
    "name": "Purchase-Agent-Dashboard",
    "title": "Purchase Agent Dashboard",
    "route": "/purchase-agent-dashboard",
    "designScreen": null
  },
  {
    "id": "080",
    "name": "Purchase-Agent-Tasks",
    "title": "Purchase Agent Tasks",
    "route": "/purchase-agent-tasks",
    "designScreen": null
  },
  {
    "id": "081",
    "name": "Purchase-Agent-Quotations",
    "title": "Purchase Agent Quotations",
    "route": "/purchase-agent-quotations",
    "designScreen": null
  },
  {
    "id": "082",
    "name": "Purchase-Agent-Payments",
    "title": "Purchase Agent Payments",
    "route": "/purchase-agent-payments",
    "designScreen": null
  },
  {
    "id": "083",
    "name": "Purchase-Agent-Delivery",
    "title": "Purchase Agent Delivery",
    "route": "/purchase-agent-delivery",
    "designScreen": null
  },
  {
    "id": "084",
    "name": "Purchase-Agent-Orders",
    "title": "Purchase Agent Orders",
    "route": "/purchase-agent-orders",
    "designScreen": null
  },
  {
    "id": "085",
    "name": "Purchase-Agent-Suppliers",
    "title": "Purchase Agent Suppliers",
    "route": "/purchase-agent-suppliers",
    "designScreen": null
  },
  {
    "id": "086",
    "name": "Purchase-Agent-Inventory",
    "title": "Purchase Agent Inventory",
    "route": "/purchase-agent-inventory",
    "designScreen": null
  },
  {
    "id": "087",
    "name": "Purchase-Agent-Price-Compare",
    "title": "Purchase Agent Price Compare",
    "route": "/purchase-agent-price-compare",
    "designScreen": null
  },
  {
    "id": "088",
    "name": "Purchase-Agent-Tracking",
    "title": "Purchase Agent Tracking",
    "route": "/purchase-agent-tracking",
    "designScreen": null
  },
  {
    "id": "089",
    "name": "Purchase-Agent-Reports",
    "title": "Purchase Agent Reports",
    "route": "/purchase-agent-reports",
    "designScreen": null
  },
  {
    "id": "090",
    "name": "Technician-Portal-Dashboard",
    "title": "Technician Portal Dashboard",
    "route": "/technician-portal-dashboard",
    "designScreen": null
  },
  {
    "id": "091",
    "name": "Technician-Portal-My-Jobs",
    "title": "Technician Portal My Jobs",
    "route": "/technician-portal-my-jobs",
    "designScreen": null
  },
  {
    "id": "092",
    "name": "Technician-Portal-Time-Clock",
    "title": "Technician Portal Time Clock",
    "route": "/technician-portal-time-clock",
    "designScreen": null
  },
  {
    "id": "093",
    "name": "Technician-Portal-Parts",
    "title": "Technician Portal Parts",
    "route": "/technician-portal-parts",
    "designScreen": null
  },
  {
    "id": "094",
    "name": "Technician-Portal-Documentation",
    "title": "Technician Portal Documentation",
    "route": "/technician-portal-documentation",
    "designScreen": null
  },
  {
    "id": "095",
    "name": "Technician-Portal-Profile",
    "title": "Technician Portal Profile",
    "route": "/technician-portal-profile",
    "designScreen": null
  },
  {
    "id": "096",
    "name": "Technician-Portal-Attendance",
    "title": "Technician Portal Attendance",
    "route": "/technician-portal-attendance",
    "designScreen": null
  },
  {
    "id": "097",
    "name": "Technician-Portal-Guides",
    "title": "Technician Portal Guides",
    "route": "/technician-portal-guides",
    "designScreen": null
  },
  {
    "id": "098",
    "name": "Technician-Portal-Software",
    "title": "Technician Portal Software",
    "route": "/technician-portal-software",
    "designScreen": null
  },
  {
    "id": "099",
    "name": "Technician-Management",
    "title": "Technician Management",
    "route": "/technician-management",
    "designScreen": null
  },
  {
    "id": "100",
    "name": "Technician-Leaderboards",
    "title": "Technician Leaderboards",
    "route": "/technician-leaderboards",
    "designScreen": null
  },
  {
    "id": "101",
    "name": "Technician-Performance",
    "title": "Technician Performance",
    "route": "/technician-performance",
    "designScreen": null
  },
  {
    "id": "103",
    "name": "Technician-App-Home",
    "title": "Technician App Home",
    "route": "/technician-app-home",
    "designScreen": null
  },
  {
    "id": "105",
    "name": "Technician-App-Clock",
    "title": "Technician App Clock",
    "route": "/technician-app-clock",
    "designScreen": null
  },
  {
    "id": "106",
    "name": "Technician-App-Lookup",
    "title": "Technician App Lookup",
    "route": "/technician-app-lookup",
    "designScreen": null
  },
  {
    "id": "107",
    "name": "Technician-App-Profile",
    "title": "Technician App Profile",
    "route": "/technician-app-profile",
    "designScreen": null
  },
  {
    "id": "108",
    "name": "Client-Portal-Dashboard",
    "title": "Client Portal Dashboard",
    "route": "/client-portal-dashboard",
    "designScreen": null
  },
  {
    "id": "109",
    "name": "Client-Portal-Vehicles",
    "title": "Client Portal Vehicles",
    "route": "/client-portal-vehicles",
    "designScreen": null
  },
  {
    "id": "110",
    "name": "Client-Portal-Appointments",
    "title": "Client Portal Appointments",
    "route": "/client-portal-appointments",
    "designScreen": null
  },
  {
    "id": "111",
    "name": "Client-Portal-Invoices",
    "title": "Client Portal Invoices",
    "route": "/client-portal-invoices",
    "designScreen": null
  },
  {
    "id": "112",
    "name": "Client-Portal-Profile",
    "title": "Client Portal Profile",
    "route": "/client-portal-profile",
    "designScreen": null
  },
  {
    "id": "113",
    "name": "Client-Portal-Service-History",
    "title": "Client Portal Service History",
    "route": "/client-portal-service-history",
    "designScreen": null
  },
  {
    "id": "114",
    "name": "Client-Portal-Live-Tracking",
    "title": "Client Portal Live Tracking",
    "route": "/client-portal-live-tracking",
    "designScreen": null
  },
  {
    "id": "115",
    "name": "Client-Portal-Reminders",
    "title": "Client Portal Reminders",
    "route": "/client-portal-reminders",
    "designScreen": null
  },
  {
    "id": "116",
    "name": "Client-Portal-Review-Chat",
    "title": "Client Portal Review Chat",
    "route": "/client-portal-review-chat",
    "designScreen": null
  },
  {
    "id": "117",
    "name": "Customer-App-Home",
    "title": "Customer App Home",
    "route": "/customer-app/home",
    "designScreen": "CustomerApp.Home"
  },
  {
    "id": "118",
    "name": "Customer-App-Booking",
    "title": "Customer App Booking",
    "route": "/customer-app-booking",
    "designScreen": null
  },
  {
    "id": "119",
    "name": "Customer-App-Vehicles",
    "title": "Customer App Vehicles",
    "route": "/customer-app-vehicles",
    "designScreen": null
  },
  {
    "id": "120",
    "name": "Customer-App-Payments",
    "title": "Customer App Payments",
    "route": "/customer-app-payments",
    "designScreen": null
  },
  {
    "id": "121",
    "name": "Customer-App-Profile",
    "title": "Customer App Profile",
    "route": "/customer-app/profile",
    "designScreen": "CustomerApp.Profile"
  },
  {
    "id": "122",
    "name": "Portal-Dashboard",
    "title": "Portal Dashboard",
    "route": "/portal-dashboard",
    "designScreen": null
  },
  {
    "id": "123",
    "name": "Portal-Appointments",
    "title": "Portal Appointments",
    "route": "/portal-appointments",
    "designScreen": null
  },
  {
    "id": "124",
    "name": "Portal-Invoices",
    "title": "Portal Invoices",
    "route": "/portal-invoices",
    "designScreen": null
  },
  {
    "id": "125",
    "name": "Portal-Vehicles",
    "title": "Portal Vehicles",
    "route": "/portal-vehicles",
    "designScreen": null
  },
  {
    "id": "126",
    "name": "Portal-Communications",
    "title": "Portal Communications",
    "route": "/portal-communications",
    "designScreen": null
  },
  {
    "id": "127",
    "name": "Reports",
    "title": "Reports",
    "route": "/reports",
    "designScreen": "Reports"
  },
  {
    "id": "128",
    "name": "Custom-Reports",
    "title": "Custom Reports",
    "route": "/custom-reports",
    "designScreen": "CustomReports"
  },
  {
    "id": "129",
    "name": "Business-Intelligence",
    "title": "Business Intelligence",
    "route": "/business-intelligence",
    "designScreen": null
  },
  {
    "id": "130",
    "name": "Business-Intelligence-Dashboard",
    "title": "Business Intelligence Dashboard",
    "route": "/business-intelligence-dashboard",
    "designScreen": null
  },
  {
    "id": "131",
    "name": "Business-Heatmaps",
    "title": "Business Heatmaps",
    "route": "/business-heatmaps",
    "designScreen": null
  },
  {
    "id": "132",
    "name": "Profit-Analysis",
    "title": "Profit Analysis",
    "route": "/profit-analysis",
    "designScreen": null
  },
  {
    "id": "133",
    "name": "KPI-Dashboard",
    "title": "KPI Dashboard",
    "route": "/kpi-dashboard",
    "designScreen": null
  },
  {
    "id": "134",
    "name": "Productivity-Tracker",
    "title": "Productivity Tracker",
    "route": "/productivity-tracker",
    "designScreen": null
  },
  {
    "id": "135",
    "name": "HR-Management",
    "title": "HR Management",
    "route": "/hr-management",
    "designScreen": null
  },
  {
    "id": "136",
    "name": "Staff-Directory",
    "title": "Staff Directory",
    "route": "/staff-directory",
    "designScreen": null
  },
  {
    "id": "137",
    "name": "Staff-Scheduling",
    "title": "Staff Scheduling",
    "route": "/staff-scheduling",
    "designScreen": null
  },
  {
    "id": "138",
    "name": "Staff-Performance-Review",
    "title": "Staff Performance Review",
    "route": "/staff-performance-review",
    "designScreen": null
  },
  {
    "id": "139",
    "name": "Timesheet-Management",
    "title": "Timesheet Management",
    "route": "/timesheet-management",
    "designScreen": null
  },
  {
    "id": "140",
    "name": "Timeclock-Payroll",
    "title": "Timeclock Payroll",
    "route": "/timeclock-payroll",
    "designScreen": null
  },
  {
    "id": "141",
    "name": "Payroll-Management",
    "title": "Payroll Management",
    "route": "/payroll-management",
    "designScreen": null
  },
  {
    "id": "142",
    "name": "Leave-Requests",
    "title": "Leave Requests",
    "route": "/leave-requests",
    "designScreen": null
  },
  {
    "id": "143",
    "name": "Training-LMS",
    "title": "Training LMS",
    "route": "/training-lms",
    "designScreen": null
  },
  {
    "id": "144",
    "name": "Wearable-Integration",
    "title": "Wearable Integration",
    "route": "/wearable-integration",
    "designScreen": null
  },
  {
    "id": "145",
    "name": "Chart-Of-Accounts",
    "title": "Chart Of Accounts",
    "route": "/chart-of-accounts",
    "designScreen": "ChartOfAccounts"
  },
  {
    "id": "146",
    "name": "General-Ledger",
    "title": "General Ledger",
    "route": "/general-ledger",
    "designScreen": null
  },
  {
    "id": "147",
    "name": "Journal-Entries",
    "title": "Journal Entries",
    "route": "/journal-entries",
    "designScreen": "JournalEntries"
  },
  {
    "id": "148",
    "name": "Trial-Balance",
    "title": "Trial Balance",
    "route": "/trial-balance",
    "designScreen": null
  },
  {
    "id": "149",
    "name": "Balance-Sheet",
    "title": "Balance Sheet",
    "route": "/balance-sheet",
    "designScreen": null
  },
  {
    "id": "150",
    "name": "Income-Statement",
    "title": "Income Statement",
    "route": "/income-statement",
    "designScreen": null
  },
  {
    "id": "151",
    "name": "Cash-Flow-Statement",
    "title": "Cash Flow Statement",
    "route": "/cash-flow-statement",
    "designScreen": null
  },
  {
    "id": "152",
    "name": "Accounts-Receivable",
    "title": "Accounts Receivable",
    "route": "/accounts-receivable",
    "designScreen": null
  },
  {
    "id": "153",
    "name": "Accounts-Payable",
    "title": "Accounts Payable",
    "route": "/accounts-payable",
    "designScreen": null
  },
  {
    "id": "154",
    "name": "Bank-Account-Management",
    "title": "Bank Account Management",
    "route": "/bank-account-management",
    "designScreen": null
  },
  {
    "id": "155",
    "name": "Budget-Management",
    "title": "Budget Management",
    "route": "/budget-management",
    "designScreen": null
  },
  {
    "id": "156",
    "name": "Capital-Management",
    "title": "Capital Management",
    "route": "/capital-management",
    "designScreen": null
  },
  {
    "id": "157",
    "name": "Assets-Management",
    "title": "Assets Management",
    "route": "/assets-management",
    "designScreen": null
  },
  {
    "id": "158",
    "name": "Liabilities-Management",
    "title": "Liabilities Management",
    "route": "/liabilities-management",
    "designScreen": null
  },
  {
    "id": "159",
    "name": "Equity-Management",
    "title": "Equity Management",
    "route": "/equity-management",
    "designScreen": null
  },
  {
    "id": "160",
    "name": "Retained-Earnings",
    "title": "Retained Earnings",
    "route": "/retained-earnings",
    "designScreen": null
  },
  {
    "id": "161",
    "name": "Cost-Centers",
    "title": "Cost Centers",
    "route": "/cost-centers",
    "designScreen": null
  },
  {
    "id": "162",
    "name": "Loss-Account",
    "title": "Loss Account",
    "route": "/loss-account",
    "designScreen": null
  },
  {
    "id": "163",
    "name": "Partners-Current-Account",
    "title": "Partners Current Account",
    "route": "/partners-current-account",
    "designScreen": null
  },
  {
    "id": "164",
    "name": "Expense-Tracking",
    "title": "Expense Tracking",
    "route": "/expense-tracking",
    "designScreen": null
  },
  {
    "id": "165",
    "name": "Expenses-Management",
    "title": "Expenses Management",
    "route": "/expenses-management",
    "designScreen": null
  },
  {
    "id": "166",
    "name": "Sales-Management",
    "title": "Sales Management",
    "route": "/sales-management",
    "designScreen": null
  },
  {
    "id": "167",
    "name": "Accounting-Integration",
    "title": "Accounting Integration",
    "route": "/accounting-integration",
    "designScreen": null
  },
  {
    "id": "168",
    "name": "Financial-Settings",
    "title": "Financial Settings",
    "route": "/financial-settings",
    "designScreen": null
  },
  {
    "id": "169",
    "name": "Warranty-Management",
    "title": "Warranty Management",
    "route": "/warranty-management",
    "designScreen": null
  },
  {
    "id": "170",
    "name": "Contract-Management",
    "title": "Contract Management",
    "route": "/contract-management",
    "designScreen": null
  },
  {
    "id": "171",
    "name": "Insurance-Claims",
    "title": "Insurance Claims",
    "route": "/insurance-claims",
    "designScreen": null
  },
  {
    "id": "172",
    "name": "Marketing-Hub",
    "title": "Marketing Hub",
    "route": "/marketing-hub",
    "designScreen": null
  },
  {
    "id": "173",
    "name": "Marketing-Automation",
    "title": "Marketing Automation",
    "route": "/marketing-automation",
    "designScreen": null
  },
  {
    "id": "174",
    "name": "Email-Marketing-Campaigns",
    "title": "Email Marketing Campaigns",
    "route": "/email-marketing-campaigns",
    "designScreen": null
  },
  {
    "id": "175",
    "name": "Social-Media-Integration",
    "title": "Social Media Integration",
    "route": "/social-media-integration",
    "designScreen": null
  },
  {
    "id": "176",
    "name": "Social-Media-Monitoring",
    "title": "Social Media Monitoring",
    "route": "/social-media-monitoring",
    "designScreen": null
  },
  {
    "id": "177",
    "name": "Google-My-Business",
    "title": "Google My Business",
    "route": "/google-my-business",
    "designScreen": null
  },
  {
    "id": "178",
    "name": "Call-Center",
    "title": "Call Center",
    "route": "/call-center",
    "designScreen": "CallCenter"
  },
  {
    "id": "179",
    "name": "Chat",
    "title": "Chat",
    "route": "/chat",
    "designScreen": null
  },
  {
    "id": "180",
    "name": "Support-Chat-Dashboard",
    "title": "Support Chat Dashboard",
    "route": "/support-chat-dashboard",
    "designScreen": null
  },
  {
    "id": "181",
    "name": "Notifications",
    "title": "Notifications",
    "route": "/notifications",
    "designScreen": null
  },
  {
    "id": "182",
    "name": "Compliance-Management",
    "title": "Compliance Management",
    "route": "/compliance-management",
    "designScreen": null
  },
  {
    "id": "183",
    "name": "ZATCA-Settings",
    "title": "ZATCA Settings",
    "route": "/zatca-settings",
    "designScreen": null
  },
  {
    "id": "184",
    "name": "VAT-Settings",
    "title": "VAT Settings",
    "route": "/vat-settings",
    "designScreen": null
  },
  {
    "id": "185",
    "name": "Zakat-Settings",
    "title": "Zakat Settings",
    "route": "/zakat-settings",
    "designScreen": null
  },
  {
    "id": "186",
    "name": "Safety-Incidents",
    "title": "Safety Incidents",
    "route": "/safety-incidents",
    "designScreen": null
  },
  {
    "id": "187",
    "name": "Environmental-Compliance",
    "title": "Environmental Compliance",
    "route": "/environmental-compliance",
    "designScreen": null
  },
  {
    "id": "188",
    "name": "ISO-Quality-Management",
    "title": "ISO Quality Management",
    "route": "/iso-quality-management",
    "designScreen": null
  },
  {
    "id": "189",
    "name": "Equipment-Calibration",
    "title": "Equipment Calibration",
    "route": "/equipment-calibration",
    "designScreen": null
  },
  {
    "id": "190",
    "name": "Franchise-Management",
    "title": "Franchise Management",
    "route": "/franchise-management",
    "designScreen": null
  },
  {
    "id": "191",
    "name": "Globalization-Layer",
    "title": "Globalization Layer",
    "route": "/globalization-layer",
    "designScreen": null
  },
  {
    "id": "192",
    "name": "Multi-Location-Dashboard",
    "title": "Multi Location Dashboard",
    "route": "/multi-location-dashboard",
    "designScreen": null
  },
  {
    "id": "193",
    "name": "AI-Automation",
    "title": "AI Automation",
    "route": "/ai-automation",
    "designScreen": "AI-Automation"
  },
  {
    "id": "197",
    "name": "Voice-Commands",
    "title": "Voice Commands",
    "route": "/voice-commands",
    "designScreen": "Voice-Commands"
  },
  {
    "id": "198",
    "name": "Voice-Command-Interface",
    "title": "Voice Command Interface",
    "route": "/voice-command-interface",
    "designScreen": "Voice-Command-Interface"
  },
  {
    "id": "199",
    "name": "Smart-Damage-Assessment",
    "title": "Smart Damage Assessment",
    "route": "/smart-damage-assessment",
    "designScreen": "Smart-Damage-Assessment"
  },
  {
    "id": "200",
    "name": "ML-Fraud-Detection",
    "title": "ML Fraud Detection",
    "route": "/ml-fraud-detection",
    "designScreen": "ML-Fraud-Detection"
  },
  {
    "id": "201",
    "name": "Neural-Network-Prediction",
    "title": "Neural Network Prediction",
    "route": "/neural-network-prediction",
    "designScreen": "Neural-Network-Prediction"
  },
  {
    "id": "202",
    "name": "Emerging-Technologies",
    "title": "Emerging Technologies",
    "route": "/emerging-technologies",
    "designScreen": null
  },
  {
    "id": "203",
    "name": "NextGen-Technologies",
    "title": "NextGen Technologies",
    "route": "/next-gen-technologies",
    "designScreen": null
  },
  {
    "id": "204",
    "name": "IoT-Dashboard",
    "title": "IoT Dashboard",
    "route": "/io-t-dashboard",
    "designScreen": null
  },
  {
    "id": "205",
    "name": "Edge-Computing",
    "title": "Edge Computing",
    "route": "/edge-computing",
    "designScreen": null
  },
  {
    "id": "206",
    "name": "Digital-Twin-Viewer",
    "title": "Digital Twin Viewer",
    "route": "/digital-twin-viewer",
    "designScreen": null
  },
  {
    "id": "207",
    "name": "Drone-Inspection",
    "title": "Drone Inspection",
    "route": "/drone-inspection",
    "designScreen": null
  },
  {
    "id": "208",
    "name": "AR-Repair-Guide",
    "title": "AR Repair Guide",
    "route": "/ar-repair-guide",
    "designScreen": null
  },
  {
    "id": "209",
    "name": "AR-Overlay",
    "title": "AR Overlay",
    "route": "/ar-overlay",
    "designScreen": null
  },
  {
    "id": "210",
    "name": "VR-Showroom",
    "title": "VR Showroom",
    "route": "/vr-showroom",
    "designScreen": null
  },
  {
    "id": "211",
    "name": "Blockchain-Service-History",
    "title": "Blockchain Service History",
    "route": "/blockchain-service-history",
    "designScreen": null
  },
  {
    "id": "212",
    "name": "Smart-Contracts",
    "title": "Smart Contracts",
    "route": "/smart-contracts",
    "designScreen": null
  },
  {
    "id": "213",
    "name": "Quantum-Computing",
    "title": "Quantum Computing",
    "route": "/quantum-computing",
    "designScreen": null
  },
  {
    "id": "214",
    "name": "Sustainable-Energy-Monitoring",
    "title": "Sustainable Energy Monitoring",
    "route": "/sustainable-energy-monitoring",
    "designScreen": null
  },
  {
    "id": "215",
    "name": "Digital-Signage",
    "title": "Digital Signage",
    "route": "/digital-signage",
    "designScreen": null
  },
  {
    "id": "216",
    "name": "Kiosk-Check-In",
    "title": "Kiosk Check In",
    "route": "/kiosk-check-in",
    "designScreen": "KioskCheckIn"
  },
  {
    "id": "217",
    "name": "Security-Cameras",
    "title": "Security Cameras",
    "route": "/security-cameras",
    "designScreen": null
  },
  {
    "id": "218",
    "name": "Mobile-Device-Management",
    "title": "Mobile Device Management",
    "route": "/mobile-device-management",
    "designScreen": null
  },
  {
    "id": "219",
    "name": "Document-Management",
    "title": "Document Management",
    "route": "/document-management",
    "designScreen": null
  },
  {
    "id": "220",
    "name": "Document-OCR",
    "title": "Document OCR",
    "route": "/document-ocr",
    "designScreen": null
  },
  {
    "id": "221",
    "name": "Data-Import-Export",
    "title": "Data Import Export",
    "route": "/data-import-export",
    "designScreen": null
  },
  {
    "id": "222",
    "name": "Data-Backup",
    "title": "Data Backup",
    "route": "/data-backup",
    "designScreen": null
  },
  {
    "id": "223",
    "name": "Knowledge-Base",
    "title": "Knowledge Base",
    "route": "/knowledge-base",
    "designScreen": "KnowledgeBase"
  },
  {
    "id": "224",
    "name": "User-Profile",
    "title": "User Profile",
    "route": "/user-profile",
    "designScreen": null
  },
  {
    "id": "225",
    "name": "System-Settings",
    "title": "System Settings",
    "route": "/system-settings",
    "designScreen": null
  },
  {
    "id": "226",
    "name": "User-Settings",
    "title": "User Settings",
    "route": "/user-settings",
    "designScreen": null
  },
  {
    "id": "227",
    "name": "Integrations",
    "title": "Integrations",
    "route": "/integrations",
    "designScreen": "Integrations"
  },
  {
    "id": "228",
    "name": "Security-Settings",
    "title": "Security Settings",
    "route": "/security-settings",
    "designScreen": null
  },
  {
    "id": "229",
    "name": "Role-Management",
    "title": "Role Management",
    "route": "/role-management",
    "designScreen": null
  },
  {
    "id": "230",
    "name": "Tasks",
    "title": "Tasks",
    "route": "/tasks",
    "designScreen": null
  },
  {
    "id": "231",
    "name": "Task-Management",
    "title": "Task Management",
    "route": "/task-management",
    "designScreen": null
  },
  {
    "id": "232",
    "name": "Tools",
    "title": "Tools",
    "route": "/tools",
    "designScreen": null
  },
  {
    "id": "233",
    "name": "Dashboard-Widgets",
    "title": "Dashboard Widgets",
    "route": "/dashboard-widgets",
    "designScreen": null
  },
  {
    "id": "234",
    "name": "SMS-Integration",
    "title": "SMS Integration",
    "route": "/sms-integration",
    "designScreen": null
  },
  {
    "id": "235",
    "name": "Sales-Guide",
    "title": "Sales Guide",
    "route": "/sales-guide",
    "designScreen": null
  },
  {
    "id": "236",
    "name": "Client-Portal-Notification-Preferences",
    "title": "Client Portal Notification Preferences",
    "route": "/client-portal-notification-preferences",
    "designScreen": null
  },
  {
    "id": "237",
    "name": "Fuel-Log",
    "title": "Fuel Log",
    "route": "/fuel-log",
    "designScreen": null
  },
  {
    "id": "238",
    "name": "Vehicle-Cost-Report",
    "title": "Vehicle Cost Report",
    "route": "/vehicle-cost-report",
    "designScreen": null
  },
  {
    "id": "239",
    "name": "Privacy-Requests",
    "title": "Privacy Requests",
    "route": "/privacy-requests",
    "designScreen": null
  },
  {
    "id": "240",
    "name": "Client-Portal-Privacy-Requests",
    "title": "Client Portal Privacy Requests",
    "route": "/client-portal-privacy-requests",
    "designScreen": null
  },
  {
    "id": "241",
    "name": "Client-Portal-Approvals",
    "title": "Client Portal Approvals",
    "route": "/client-portal-approvals",
    "designScreen": null
  }
]
