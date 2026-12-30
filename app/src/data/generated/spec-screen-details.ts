// AUTHORED FILE, the source of truth: edit it directly. It began as a port of
// project/gms-data.js, which is stale; nothing regenerates this file.
import type { SpecScreenDetails } from '../types'

/** The feature map's prose — purpose, roles, nav group, screenshot —
 *  keyed by spec id. Imported only behind `FeatureScreenRoute`'s lazy
 *  boundary; a static import from the route table would put all of it
 *  back into the first paint (check-bundle.mjs). */
export const SPEC_SCREEN_DETAILS: Readonly<Record<string, SpecScreenDetails>> = {
  "100": {
    "purpose": "Gamified performance tracking and rewards.",
    "roles": "Technician, Workshop Manager",
    "group": "Team & HR",
    "screenshot": "spec-shots/100-Technician-Leaderboards.png"
  },
  "101": {
    "purpose": "Detailed productivity and quality metrics for technicians.",
    "roles": "Workshop Manager, HR Manager",
    "group": "Team & HR",
    "screenshot": "spec-shots/101-Technician-Performance.png"
  },
  "103": {
    "purpose": "Quick access dashboard for mobile technicians.",
    "roles": "Technician",
    "group": "Technician App",
    "screenshot": "spec-shots/103-Technician-App-Home.png"
  },
  "105": {
    "purpose": "Mobile-based time recording.",
    "roles": "Technician",
    "group": "Technician App",
    "screenshot": "spec-shots/105-Technician-App-Clock.png"
  },
  "106": {
    "purpose": "Scanning and looking up parts on the workshop floor.",
    "roles": "Technician",
    "group": "Technician App",
    "screenshot": "spec-shots/106-Technician-App-Lookup.png"
  },
  "107": {
    "purpose": "Managing mobile app settings and profile.",
    "roles": "Technician",
    "group": "Technician App",
    "screenshot": "spec-shots/107-Technician-App-Profile.png"
  },
  "108": {
    "purpose": "Customer overview of their vehicles and services.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/108-Client-Portal-Dashboard.png"
  },
  "109": {
    "purpose": "Customers managing their own vehicles.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/109-Client-Portal-Vehicles.png"
  },
  "110": {
    "purpose": "Online booking and appointment management for clients.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/110-Client-Portal-Appointments.png"
  },
  "111": {
    "purpose": "Customers viewing and paying invoices online.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/111-Client-Portal-Invoices.png"
  },
  "112": {
    "purpose": "Managing contact info and preferences.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/112-Client-Portal-Profile.png"
  },
  "113": {
    "purpose": "Customers accessing past service records.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/113-Client-Portal-Service-History.png"
  },
  "114": {
    "purpose": "Real-time progress for customer services.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/114-Client-Portal-Live-Tracking.png"
  },
  "115": {
    "purpose": "Managing service and appointment reminders.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/115-Client-Portal-Reminders.png"
  },
  "116": {
    "purpose": "Post-service reviews and direct communication.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/116-Client-Portal-Review-Chat.png"
  },
  "117": {
    "purpose": "Mobile interface for garage customers.",
    "roles": "Customer",
    "group": "Customer App",
    "screenshot": "spec-shots/117-Customer-App-Home.png"
  },
  "118": {
    "purpose": "Booking appointments via mobile app.",
    "roles": "Customer",
    "group": "Customer App",
    "screenshot": "spec-shots/118-Customer-App-Booking.png"
  },
  "119": {
    "purpose": "Managing vehicles on mobile.",
    "roles": "Customer",
    "group": "Customer App",
    "screenshot": "spec-shots/119-Customer-App-Vehicles.png"
  },
  "120": {
    "purpose": "Paying for services via mobile wallet/card.",
    "roles": "Customer",
    "group": "Customer App",
    "screenshot": "spec-shots/120-Customer-App-Payments.png"
  },
  "121": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/121-Customer-App-Profile.png"
  },
  "122": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/122-Portal-Dashboard.png"
  },
  "123": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/123-Portal-Appointments.png"
  },
  "124": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/124-Portal-Invoices.png"
  },
  "125": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/125-Portal-Vehicles.png"
  },
  "126": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/126-Portal-Communications.png"
  },
  "127": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/127-Reports.png"
  },
  "128": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/128-Custom-Reports.png"
  },
  "129": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/129-Business-Intelligence.png"
  },
  "130": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/130-Business-Intelligence-Dashboard.png"
  },
  "131": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/131-Business-Heatmaps.png"
  },
  "132": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/132-Profit-Analysis.png"
  },
  "133": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/133-KPI-Dashboard.png"
  },
  "134": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/134-Productivity-Tracker.png"
  },
  "135": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/135-HR-Management.png"
  },
  "136": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/136-Staff-Directory.png"
  },
  "137": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/137-Staff-Scheduling.png"
  },
  "138": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/138-Staff-Performance-Review.png"
  },
  "139": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/139-Timesheet-Management.png"
  },
  "140": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/140-Timeclock-Payroll.png"
  },
  "141": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/141-Payroll-Management.png"
  },
  "142": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/142-Leave-Requests.png"
  },
  "143": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/143-Training-LMS.png"
  },
  "144": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/144-Wearable-Integration.png"
  },
  "145": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/145-Chart-Of-Accounts.png"
  },
  "146": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/146-General-Ledger.png"
  },
  "147": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/147-Journal-Entries.png"
  },
  "148": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/148-Trial-Balance.png"
  },
  "149": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/149-Balance-Sheet.png"
  },
  "150": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/150-Income-Statement.png"
  },
  "151": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/151-Cash-Flow-Statement.png"
  },
  "152": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/152-Accounts-Receivable.png"
  },
  "153": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/153-Accounts-Payable.png"
  },
  "154": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/154-Bank-Account-Management.png"
  },
  "155": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/155-Budget-Management.png"
  },
  "156": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/156-Capital-Management.png"
  },
  "157": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/157-Assets-Management.png"
  },
  "158": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/158-Liabilities-Management.png"
  },
  "159": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/159-Equity-Management.png"
  },
  "160": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/160-Retained-Earnings.png"
  },
  "161": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/161-Cost-Centers.png"
  },
  "162": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/162-Loss-Account.png"
  },
  "163": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/163-Partners-Current-Account.png"
  },
  "164": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/164-Expense-Tracking.png"
  },
  "165": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/165-Expenses-Management.png"
  },
  "166": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/166-Sales-Management.png"
  },
  "167": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/167-Accounting-Integration.png"
  },
  "168": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/168-Financial-Settings.png"
  },
  "169": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/169-Warranty-Management.png"
  },
  "170": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/170-Contract-Management.png"
  },
  "171": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/171-Insurance-Claims.png"
  },
  "172": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/172-Marketing-Hub.png"
  },
  "173": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/173-Marketing-Automation.png"
  },
  "174": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/174-Email-Marketing-Campaigns.png"
  },
  "175": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/175-Social-Media-Integration.png"
  },
  "176": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/176-Social-Media-Monitoring.png"
  },
  "177": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/177-Google-My-Business.png"
  },
  "178": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/178-Call-Center.png"
  },
  "179": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/179-Chat.png"
  },
  "180": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/180-Support-Chat-Dashboard.png"
  },
  "181": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/181-Notifications.png"
  },
  "182": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/182-Compliance-Management.png"
  },
  "183": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/183-ZATCA-Settings.png"
  },
  "184": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/184-VAT-Settings.png"
  },
  "185": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/185-Zakat-Settings.png"
  },
  "186": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/186-Safety-Incidents.png"
  },
  "187": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/187-Environmental-Compliance.png"
  },
  "188": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/188-ISO-Quality-Management.png"
  },
  "189": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/189-Equipment-Calibration.png"
  },
  "190": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/190-Franchise-Management.png"
  },
  "191": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/191-Globalization-Layer.png"
  },
  "192": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/192-Multi-Location-Dashboard.png"
  },
  "193": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/193-AI-Automation.png"
  },
  "197": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/197-Voice-Commands.png"
  },
  "198": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/198-Voice-Command-Interface.png"
  },
  "199": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/199-Smart-Damage-Assessment.png"
  },
  "200": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/200-ML-Fraud-Detection.png"
  },
  "201": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/201-Neural-Network-Prediction.png"
  },
  "202": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/202-Emerging-Technologies.png"
  },
  "203": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/203-NextGen-Technologies.png"
  },
  "204": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/204-IoT-Dashboard.png"
  },
  "205": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/205-Edge-Computing.png"
  },
  "206": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/206-Digital-Twin-Viewer.png"
  },
  "207": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/207-Drone-Inspection.png"
  },
  "208": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/208-AR-Repair-Guide.png"
  },
  "209": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/209-AR-Overlay.png"
  },
  "210": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/210-VR-Showroom.png"
  },
  "211": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/211-Blockchain-Service-History.png"
  },
  "212": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/212-Smart-Contracts.png"
  },
  "213": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/213-Quantum-Computing.png"
  },
  "214": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/214-Sustainable-Energy-Monitoring.png"
  },
  "215": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/215-Digital-Signage.png"
  },
  "216": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/216-Kiosk-Check-In.png"
  },
  "217": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/217-Security-Cameras.png"
  },
  "218": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/218-Mobile-Device-Management.png"
  },
  "219": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/219-Document-Management.png"
  },
  "220": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/220-Document-OCR.png"
  },
  "221": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/221-Data-Import-Export.png"
  },
  "222": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/222-Data-Backup.png"
  },
  "223": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/223-Knowledge-Base.png"
  },
  "224": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/224-User-Profile.png"
  },
  "225": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/225-System-Settings.png"
  },
  "226": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/226-User-Settings.png"
  },
  "227": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/227-Integrations.png"
  },
  "228": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/228-Security-Settings.png"
  },
  "229": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/229-Role-Management.png"
  },
  "230": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/230-Tasks.png"
  },
  "231": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/231-Task-Management.png"
  },
  "232": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/232-Tools.png"
  },
  "233": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/233-Dashboard-Widgets.png"
  },
  "234": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/234-SMS-Integration.png"
  },
  "235": {
    "purpose": null,
    "roles": null,
    "group": null,
    "screenshot": "spec-shots/235-Sales-Guide.png"
  },
  "236": {
    "purpose": "Choose what the workshop may contact you about, and how.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/236-Client-Portal-Notification-Preferences.png"
  },
  "237": {
    "purpose": "Record what each vehicle was put in, and reconcile the fills against the previous one.",
    "roles": "Owner, Fleet Manager, Service Advisor",
    "group": "Fleet",
    "screenshot": "spec-shots/237-Fuel-Log.png"
  },
  "238": {
    "purpose": "Total cost of ownership per vehicle and per fleet: work, parts, fuel, insurance and towing over a date range, with CSV export.",
    "roles": "Garage Manager, Accountant",
    "group": "Vehicle Management",
    "screenshot": "spec-shots/238-Vehicle-Cost-Report.png"
  },
  "001": {
    "purpose": "Overview of garage operations and key metrics.",
    "roles": "System Administrator, Garage Manager, Service Advisor",
    "group": "Dashboard",
    "screenshot": "spec-shots/001-Dashboard-Home.png"
  },
  "002": {
    "purpose": "Personalized landing page after login.",
    "roles": "All Roles",
    "group": "Welcome",
    "screenshot": "spec-shots/002-Welcome-Page.png"
  },
  "003": {
    "purpose": "Comprehensive operational overview with real-time data.",
    "roles": "System Administrator, Garage Manager",
    "group": "Dashboard",
    "screenshot": "spec-shots/003-Dashboard-Main.png"
  },
  "004": {
    "purpose": "Management of customer profiles and contact information.",
    "roles": "Service Advisor, Front Desk, Garage Manager",
    "group": "Customer Intake",
    "screenshot": "spec-shots/004-Customers-List.png"
  },
  "005": {
    "purpose": "Viewing and managing customer feedback and satisfaction scores.",
    "roles": "Garage Manager, Customer Experience Manager",
    "group": "Customer Experience",
    "screenshot": "spec-shots/005-Customer-Feedback.png"
  },
  "006": {
    "purpose": "Managing customer loyalty points and tier status.",
    "roles": "Garage Manager, Marketing Manager",
    "group": "Customer Experience",
    "screenshot": "spec-shots/006-Customer-Loyalty.png"
  },
  "007": {
    "purpose": "Monitoring online reviews and internal ratings.",
    "roles": "Garage Manager, Marketing Manager",
    "group": "Customer Experience",
    "screenshot": "spec-shots/007-Customer-Reviews-Ratings.png"
  },
  "008": {
    "purpose": "Tracking customer referrals and rewards.",
    "roles": "Marketing Manager, Garage Manager",
    "group": "Customer Experience",
    "screenshot": "spec-shots/008-Referral-Program.png"
  },
  "009": {
    "purpose": "Client-facing interface for service tracking and history.",
    "roles": "Customer",
    "group": "Customer Portal",
    "screenshot": "spec-shots/009-Customer-Portal.png"
  },
  "010": {
    "purpose": "Setting up reward tiers and point systems.",
    "roles": "System Administrator, Marketing Manager",
    "group": "Marketing",
    "screenshot": "spec-shots/010-Loyalty-Program.png"
  },
  "011": {
    "purpose": "Analyzing Customer Lifetime Value and retention metrics.",
    "roles": "Garage Manager, Business Analyst",
    "group": "Analytics",
    "screenshot": "spec-shots/011-Customer-LTV-Analysis.png"
  },
  "012": {
    "purpose": "Scheduling and managing service appointments.",
    "roles": "Service Advisor, Front Desk",
    "group": "Customer Intake",
    "screenshot": "spec-shots/012-Appointments.png"
  },
  "013": {
    "purpose": "Automating SMS and email reminders for appointments.",
    "roles": "Service Advisor, System Administrator",
    "group": "Marketing",
    "screenshot": "spec-shots/013-Appointment-Reminders.png"
  },
  "014": {
    "purpose": "Visual calendar view of all scheduled services.",
    "roles": "Service Advisor, Workshop Manager",
    "group": "Dashboard",
    "screenshot": "spec-shots/014-Calendar.png"
  },
  "015": {
    "purpose": "Resource-based scheduling for service bays and technicians.",
    "roles": "Workshop Manager, Foreman",
    "group": "Operations",
    "screenshot": "spec-shots/015-Workshop-Calendar.png"
  },
  "016": {
    "purpose": "Intelligent scheduling optimized for workshop capacity.",
    "roles": "Workshop Manager, Service Advisor",
    "group": "AI Hub",
    "screenshot": "spec-shots/016-AI-Scheduling.png"
  },
  "017": {
    "purpose": "Automatic assignment of jobs based on technician skill and load.",
    "roles": "Workshop Manager, Foreman",
    "group": "AI Hub",
    "screenshot": "spec-shots/017-Smart-Assignment.png"
  },
  "018": {
    "purpose": "Optimizing pickup and delivery routes for vehicles.",
    "roles": "Logistics Coordinator, Driver",
    "group": "Operations",
    "screenshot": "spec-shots/018-Routing-Optimizer.png"
  },
  "019": {
    "purpose": "Database of all vehicles serviced in the garage.",
    "roles": "Service Advisor, Technician",
    "group": "Vehicle Management",
    "screenshot": "spec-shots/019-Vehicles.png"
  },
  "020": {
    "purpose": "Tabular view of vehicles with filtering and search.",
    "roles": "Service Advisor, Garage Manager",
    "group": "Vehicle Management",
    "screenshot": "spec-shots/020-Vehicles-List.png"
  },
  "021": {
    "purpose": "Digital inspection forms and checklists.",
    "roles": "Technician, Service Advisor",
    "group": "Inspection",
    "screenshot": "spec-shots/021-Vehicle-Inspections.png"
  },
  "022": {
    "purpose": "Standardized pre-service vehicle walkaround checklists.",
    "roles": "Service Advisor, Technician",
    "group": "Inspection",
    "screenshot": "spec-shots/022-Vehicle-Checklist.png"
  },
  "023": {
    "purpose": "Comprehensive record of all past services for a vehicle.",
    "roles": "Service Advisor, Technician, Customer",
    "group": "Vehicle Management",
    "screenshot": "spec-shots/023-Vehicle-History.png"
  },
  "024": {
    "purpose": "Real-time monitoring of vehicle systems and alerts.",
    "roles": "Technician, Service Advisor",
    "group": "Diagnostics",
    "screenshot": "spec-shots/024-Vehicle-Health-Monitoring.png"
  },
  "025": {
    "purpose": "Live location tracking for vehicles in service or delivery.",
    "roles": "Logistics Coordinator, Customer",
    "group": "Operations",
    "screenshot": "spec-shots/025-Vehicle-Tracking.png"
  },
  "026": {
    "purpose": "Tracking vehicle location within the garage parking/storage.",
    "roles": "Workshop Assistant, Foreman",
    "group": "Operations",
    "screenshot": "spec-shots/026-Vehicle-Storage.png"
  },
  "027": {
    "purpose": "Automatic identification of vehicle specs from VIN.",
    "roles": "Service Advisor, Parts Specialist",
    "group": "Vehicle Management",
    "screenshot": "spec-shots/027-VIN-Decoder.png"
  },
  "028": {
    "purpose": "Specialized management for corporate and fleet clients.",
    "roles": "Fleet Manager, Account Manager",
    "group": "Vehicle Management",
    "screenshot": "spec-shots/028-Fleet-Management.png"
  },
  "029": {
    "purpose": "Real-time dashboard for managed fleet vehicles.",
    "roles": "Fleet Manager, Logistics Coordinator",
    "group": "Operations",
    "screenshot": "spec-shots/029-Fleet-Tracking.png"
  },
  "030": {
    "purpose": "Tracking tire conditions, rotations, and storage.",
    "roles": "Technician, Service Advisor",
    "group": "Service Execution",
    "screenshot": "spec-shots/030-Tire-Management.png"
  },
  "031": {
    "purpose": "Managing the garage's fleet of courtesy cars.",
    "roles": "Service Advisor, Fleet Coordinator",
    "group": "Operations",
    "screenshot": "spec-shots/031-Loaner-Vehicles.png"
  },
  "032": {
    "purpose": "Dispatching and tracking towing services.",
    "roles": "Service Advisor, Dispatcher",
    "group": "Operations",
    "screenshot": "spec-shots/032-Towing-Assistance.png"
  },
  "033": {
    "purpose": "Managing relationships with towing providers.",
    "roles": "Garage Manager, Procurement",
    "group": "Enterprise",
    "screenshot": "spec-shots/033-Towing-Services.png"
  },
  "034": {
    "purpose": "Connecting with vehicle telematics for predictive maintenance.",
    "roles": "Technician, Data Analyst",
    "group": "Diagnostics",
    "screenshot": "spec-shots/034-Telematics-Integration.png"
  },
  "035": {
    "purpose": "Photo-documented vehicle intake process.",
    "roles": "Service Advisor",
    "group": "Inspection",
    "screenshot": "spec-shots/035-Digital-Vehicle-Walkaround.png"
  },
  "036": {
    "purpose": "Automatic vehicle identification via camera integration.",
    "roles": "Security, Service Advisor",
    "group": "Operations",
    "screenshot": "spec-shots/036-License-Plate-Recognition.png"
  },
  "037": {
    "purpose": "Centralized hub for OBD-II scan data and error codes.",
    "roles": "Technician, Diagnostic Specialist",
    "group": "Diagnostics",
    "screenshot": "spec-shots/037-Diagnostics-OBD-Hub.png"
  },
  "038": {
    "purpose": "AI-driven prediction of potential component failures.",
    "roles": "Diagnostic Specialist, Technician",
    "group": "AI Hub",
    "screenshot": "spec-shots/038-Predictive-Diagnostics.png"
  },
  "039": {
    "purpose": "Scheduling maintenance based on usage and AI predictions.",
    "roles": "Service Advisor, Customer",
    "group": "AI Hub",
    "screenshot": "spec-shots/039-Predictive-Maintenance.png"
  },
  "040": {
    "purpose": "Managing licenses for manufacturer-specific diagnostics.",
    "roles": "Garage Manager, IT Admin",
    "group": "Enterprise",
    "screenshot": "spec-shots/040-OEM-Software-Subscriptions.png"
  },
  "041": {
    "purpose": "Creation and tracking of service work orders.",
    "roles": "Service Advisor, Technician, Foreman",
    "group": "Operations",
    "screenshot": "spec-shots/041-Job-Cards.png"
  },
  "042": {
    "purpose": "Standardized labor and parts packages for common jobs.",
    "roles": "Service Advisor, Workshop Manager",
    "group": "Operations",
    "screenshot": "spec-shots/042-Service-Templates.png"
  },
  "043": {
    "purpose": "Real-time status of all workshop service bays.",
    "roles": "Workshop Manager, Foreman",
    "group": "Dashboard",
    "screenshot": "spec-shots/043-Service-Bay-Dashboard.png"
  },
  "044": {
    "purpose": "Real-time progress updates for customers.",
    "roles": "Customer, Service Advisor",
    "group": "Customer Experience",
    "screenshot": "spec-shots/044-Live-Service-Tracking.png"
  },
  "045": {
    "purpose": "Final inspection process before vehicle delivery.",
    "roles": "QC Inspector, Foreman",
    "group": "Quality",
    "screenshot": "spec-shots/045-Quality-Control.png"
  },
  "046": {
    "purpose": "AI-assisted visual inspection for paint and body quality.",
    "roles": "QC Inspector, Body Shop Manager",
    "group": "AI Hub",
    "screenshot": "spec-shots/046-Computer-Vision-QC.png"
  },
  "047": {
    "purpose": "Creating and sending price estimates for approval.",
    "roles": "Service Advisor, Parts Specialist",
    "group": "Billing",
    "screenshot": "spec-shots/047-Estimates.png"
  },
  "048": {
    "purpose": "Generating and tracking customer invoices.",
    "roles": "Accountant, Service Advisor",
    "group": "Billing",
    "screenshot": "spec-shots/048-Invoices.png"
  },
  "049": {
    "purpose": "Sending video-based repair explanations to customers.",
    "roles": "Technician, Service Advisor",
    "group": "Customer Experience",
    "screenshot": "spec-shots/049-Video-Estimates.png"
  },
  "050": {
    "purpose": "Live video calls between advisors and customers.",
    "roles": "Service Advisor, Customer",
    "group": "Customer Experience",
    "screenshot": "spec-shots/050-Video-Consultations.png"
  },
  "051": {
    "purpose": "Recording and reconciling customer payments.",
    "roles": "Accountant, Cashier",
    "group": "Billing",
    "screenshot": "spec-shots/051-Payments.png"
  },
  "052": {
    "purpose": "Secure online payment processing configuration.",
    "roles": "System Administrator, Accountant",
    "group": "Settings",
    "screenshot": "spec-shots/052-Stripe-Payment-Processing.png"
  },
  "053": {
    "purpose": "Processing and tracking customer refunds.",
    "roles": "Accountant, Garage Manager",
    "group": "Billing",
    "screenshot": "spec-shots/053-Refund-Management.png"
  },
  "054": {
    "purpose": "Tracking stock levels for parts and consumables.",
    "roles": "Parts Manager, Storekeeper",
    "group": "Parts & Inventory",
    "screenshot": "spec-shots/054-Inventory-Management.png"
  },
  "055": {
    "purpose": "Checking stock across multiple branches or suppliers.",
    "roles": "Parts Specialist, Service Advisor",
    "group": "Parts & Inventory",
    "screenshot": "spec-shots/055-Parts-Availability.png"
  },
  "056": {
    "purpose": "Automatic purchasing based on threshold levels.",
    "roles": "Parts Manager, Procurement",
    "group": "Parts & Inventory",
    "screenshot": "spec-shots/056-Parts-Auto-Reorder.png"
  },
  "057": {
    "purpose": "AI-driven suggestions for related parts during estimation.",
    "roles": "Parts Specialist, Service Advisor",
    "group": "AI Hub",
    "screenshot": "spec-shots/057-Smart-Parts-Recommender.png"
  },
  "058": {
    "purpose": "Upsell and preventative part replacement suggestions.",
    "roles": "Service Advisor, Customer",
    "group": "AI Hub",
    "screenshot": "spec-shots/058-Smart-Parts-Recommendations.png"
  },
  "059": {
    "purpose": "AI-predicted stock needs based on historical trends.",
    "roles": "Parts Manager, Business Analyst",
    "group": "AI Hub",
    "screenshot": "spec-shots/059-Smart-Inventory-Forecasting.png"
  },
  "060": {
    "purpose": "Management of AI-triggered purchase orders.",
    "roles": "Procurement Officer, Parts Manager",
    "group": "Operations",
    "screenshot": "spec-shots/060-Automated-Reordering.png"
  },
  "061": {
    "purpose": "Master list of all spare parts with specifications.",
    "roles": "Parts Specialist, Technician",
    "group": "Parts & Inventory",
    "screenshot": "spec-shots/061-Spare-Parts.png"
  },
  "062": {
    "purpose": "Mobile-ready interface for rapid stock management.",
    "roles": "Storekeeper, Technician",
    "group": "Operations",
    "screenshot": "spec-shots/062-Barcode-Scanner.png"
  },
  "063": {
    "purpose": "Managing bin locations and internal part transfers.",
    "roles": "Storekeeper, Parts Manager",
    "group": "Parts & Inventory",
    "screenshot": "spec-shots/063-Internal-Warehouse.png"
  },
  "064": {
    "purpose": "3D exploded views for parts identification.",
    "roles": "Technician, Parts Specialist",
    "group": "Emerging Tech",
    "screenshot": "spec-shots/064-Interactive-3D-Parts.png"
  },
  "065": {
    "purpose": "B2B portal for buying/selling parts with other garages.",
    "roles": "Procurement Officer, Garage Manager",
    "group": "Enterprise",
    "screenshot": "spec-shots/065-Parts-Marketplace.png"
  },
  "066": {
    "purpose": "Algorithmic pricing for parts and labor.",
    "roles": "Garage Manager, Pricing Analyst",
    "group": "Enterprise",
    "screenshot": "spec-shots/066-Dynamic-Pricing.png"
  },
  "067": {
    "purpose": "AI-optimized pricing based on market data.",
    "roles": "Pricing Analyst, Garage Manager",
    "group": "AI Hub",
    "screenshot": "spec-shots/067-Intelligent-Price-Optimizer.png"
  },
  "068": {
    "purpose": "Database of vendors and parts suppliers.",
    "roles": "Procurement Officer, Parts Manager",
    "group": "Parts & Inventory",
    "screenshot": "spec-shots/068-Suppliers.png"
  },
  "069": {
    "purpose": "Generating and tracking orders to suppliers.",
    "roles": "Procurement Officer, Accountant",
    "group": "Operations",
    "screenshot": "spec-shots/069-Purchase-Orders.png"
  },
  "070": {
    "purpose": "Extranet for suppliers to manage orders and quotes.",
    "roles": "Supplier",
    "group": "Vendor Portal",
    "screenshot": "spec-shots/070-Vendor-Supplier-Portal.png"
  },
  "071": {
    "purpose": "Overview of B2B parts network activity.",
    "roles": "Network Admin, Garage Manager",
    "group": "Enterprise",
    "screenshot": "spec-shots/071-Parts-Network-Dashboard.png"
  },
  "072": {
    "purpose": "Sending parts requests to the B2B network.",
    "roles": "Parts Specialist, Procurement",
    "group": "Operations",
    "screenshot": "spec-shots/072-Parts-Network-Send-Request.png"
  },
  "073": {
    "purpose": "Tracking sent requests and received quotes.",
    "roles": "Parts Specialist, Procurement",
    "group": "Operations",
    "screenshot": "spec-shots/073-Parts-Network-My-Requests.png"
  },
  "074": {
    "purpose": "Managing requests from other network members.",
    "roles": "Parts Manager, Sales Representative",
    "group": "Operations",
    "screenshot": "spec-shots/074-Parts-Network-Incoming-Requests.png"
  },
  "075": {
    "purpose": "Comparison of quotes received from the network.",
    "roles": "Procurement Officer, Parts Manager",
    "group": "Operations",
    "screenshot": "spec-shots/075-Parts-Network-Quotations.png"
  },
  "076": {
    "purpose": "Directory of garages in the parts network.",
    "roles": "Network Admin, Garage Manager",
    "group": "Enterprise",
    "screenshot": "spec-shots/076-Parts-Network-Members.png"
  },
  "077": {
    "purpose": "Tracking transactions within the B2B network.",
    "roles": "Accountant, Procurement Officer",
    "group": "Operations",
    "screenshot": "spec-shots/077-Parts-Network-Orders.png"
  },
  "078": {
    "purpose": "Visual map of parts supply chain and logistics.",
    "roles": "Logistics Manager, Supply Chain Analyst",
    "group": "Enterprise",
    "screenshot": "spec-shots/078-Parts-Supply-Network.png"
  },
  "079": {
    "purpose": "Primary workspace for procurement agents.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/079-Purchase-Agent-Dashboard.png"
  },
  "080": {
    "purpose": "Task list for order processing and follow-ups.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/080-Purchase-Agent-Tasks.png"
  },
  "081": {
    "purpose": "Managing and comparing vendor quotes.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/081-Purchase-Agent-Quotations.png"
  },
  "082": {
    "purpose": "Monitoring payments to suppliers.",
    "roles": "Purchase Agent, Accountant",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/082-Purchase-Agent-Payments.png"
  },
  "083": {
    "purpose": "Tracking incoming part deliveries.",
    "roles": "Purchase Agent, Logistics Coordinator",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/083-Purchase-Agent-Delivery.png"
  },
  "084": {
    "purpose": "Order management for purchase agents.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/084-Purchase-Agent-Orders.png"
  },
  "085": {
    "purpose": "Supplier management interface for agents.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/085-Purchase-Agent-Suppliers.png"
  },
  "086": {
    "purpose": "Checking stock levels from an agent perspective.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/086-Purchase-Agent-Inventory.png"
  },
  "087": {
    "purpose": "Side-by-side vendor pricing analysis.",
    "roles": "Purchase Agent",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/087-Purchase-Agent-Price-Compare.png"
  },
  "088": {
    "purpose": "Real-time shipment monitoring for orders.",
    "roles": "Purchase Agent, Logistics Coordinator",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/088-Purchase-Agent-Tracking.png"
  },
  "089": {
    "purpose": "Procurement efficiency and savings reports.",
    "roles": "Purchase Agent, Garage Manager",
    "group": "Purchase Agent",
    "screenshot": "spec-shots/089-Purchase-Agent-Reports.png"
  },
  "090": {
    "purpose": "Home screen for workshop technicians.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/090-Technician-Portal-Dashboard.png"
  },
  "091": {
    "purpose": "List of assigned tasks for the technician.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/091-Technician-Portal-My-Jobs.png"
  },
  "092": {
    "purpose": "Punching in/out and job timing.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/092-Technician-Portal-Time-Clock.png"
  },
  "093": {
    "purpose": "Requesting parts for active job cards.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/093-Technician-Portal-Parts.png"
  },
  "094": {
    "purpose": "Capturing photos and notes for job execution.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/094-Technician-Portal-Documentation.png"
  },
  "095": {
    "purpose": "Managing certifications and skills.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/095-Technician-Portal-Profile.png"
  },
  "096": {
    "purpose": "Historical record of technician work hours.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/096-Technician-Portal-Attendance.png"
  },
  "097": {
    "purpose": "Access to repair manuals and SOPs.",
    "roles": "Technician",
    "group": "Technician Portal",
    "screenshot": "spec-shots/097-Technician-Portal-Guides.png"
  },
  "098": {
    "purpose": "Direct access to OEM diagnostic interfaces.",
    "roles": "Technician, Diagnostic Specialist",
    "group": "Technician Portal",
    "screenshot": "spec-shots/098-Technician-Portal-Software.png"
  },
  "099": {
    "purpose": "Managing technician teams and assignments.",
    "roles": "Workshop Manager, Foreman",
    "group": "Team & HR",
    "screenshot": "spec-shots/099-Technician-Management.png"
  },
  "239": {
    "purpose": "Access and correction requests, the consent register, and the response period.",
    "roles": "Garage Owner, Garage Manager",
    "group": "Compliance",
    "screenshot": "spec-shots/239-Privacy-Requests.png"
  },
  "240": {
    "purpose": "Ask to see or correct the data the workshop holds about you.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/240-Client-Portal-Privacy-Requests.png"
  },
  "241": {
    "purpose": "Estimates the workshop has sent you, and the way to approve each one with a one-time code.",
    "roles": "Customer",
    "group": "Client Portal",
    "screenshot": "spec-shots/241-Client-Portal-Approvals.png"
  }
}
