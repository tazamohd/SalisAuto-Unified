// AUTHORED FILE, the source of truth: edit it directly. It began as a port of
// project/gms-data.js, which is stale; nothing regenerates this file.
export const VEHICLES = [
  {
    "plate": "RUH 4821",
    "make": "Toyota Camry 2022",
    "owner": "Ahmed Al-Rashid",
    "mileage": "42,180 km",
    "last": "2 weeks ago",
    "status": "active"
  },
  {
    "plate": "JED 9012",
    "make": "Nissan Patrol 2021",
    "owner": "Fatima Al-Zahrani",
    "mileage": "68,540 km",
    "last": "In Service",
    "status": "service"
  },
  {
    "plate": "DMM 3357",
    "make": "Hyundai Sonata 2023",
    "owner": "Omar Al-Ghamdi",
    "mileage": "11,200 km",
    "last": "1 month ago",
    "status": "active"
  },
  {
    "plate": "RUH 7724",
    "make": "Lexus ES 350 2020",
    "owner": "Mohammed Hassan",
    "mileage": "81,900 km",
    "last": "In Service",
    "status": "service"
  },
  {
    "plate": "MEC 2290",
    "make": "Ford Explorer 2022",
    "owner": "Sara Al-Mutairi",
    "mileage": "35,760 km",
    "last": "3 days ago",
    "status": "active"
  }
]

export const INVOICES = [
  {
    "id": "INV-2026-0142",
    "cust": "Ahmed Al-Rashid",
    "amount": "1,840 SAR",
    "due": "Jul 28, 2026",
    "status": "unpaid"
  },
  {
    "id": "INV-2026-0141",
    "cust": "Fatima Al-Zahrani",
    "amount": "4,250 SAR",
    "due": "Jul 15, 2026",
    "status": "overdue"
  },
  {
    "id": "INV-2026-0140",
    "cust": "Omar Al-Ghamdi",
    "amount": "620 SAR",
    "due": "Jul 10, 2026",
    "status": "paid"
  },
  {
    "id": "INV-2026-0139",
    "cust": "Mohammed Hassan",
    "amount": "2,975 SAR",
    "due": "Jul 30, 2026",
    "status": "unpaid"
  },
  {
    "id": "INV-2026-0138",
    "cust": "Sara Al-Mutairi",
    "amount": "385 SAR",
    "due": "Jul 5, 2026",
    "status": "paid"
  }
]

export const SERVICES = [
  [
    "Wrench",
    "Maintenance"
  ],
  [
    "Cog",
    "Repair"
  ],
  [
    "SearchCheck",
    "Diagnostics"
  ],
  [
    "ClipboardCheck",
    "Inspection"
  ],
  [
    "CircleDot",
    "Tire Service"
  ],
  [
    "Car",
    "Body & Paint"
  ],
  [
    "Wind",
    "AC Service"
  ],
  [
    "Droplets",
    "Oil Change"
  ]
]

export const JOBS = [
  {
    "id": "A3F8B2C1",
    "cust": "Ahmed Al-Rashid",
    "veh": "Toyota Camry 2022",
    "svc": "maintenance",
    "st": "in_progress",
    "pr": "medium"
  },
  {
    "id": "B7E4D9A2",
    "cust": "Fatima Al-Zahrani",
    "veh": "Nissan Patrol 2021",
    "svc": "repair",
    "st": "pending",
    "pr": "high"
  },
  {
    "id": "C2A9F4E3",
    "cust": "Omar Al-Ghamdi",
    "veh": "Hyundai Sonata 2023",
    "svc": "diagnostic",
    "st": "completed",
    "pr": "low"
  },
  {
    "id": "D8C1B6F4",
    "cust": "Mohammed Hassan",
    "veh": "Lexus ES 350 2020",
    "svc": "inspection",
    "st": "in_progress",
    "pr": "urgent"
  },
  {
    "id": "E5D7A3B5",
    "cust": "Sara Al-Mutairi",
    "veh": "Ford Explorer 2022",
    "svc": "tire_service",
    "st": "delivered",
    "pr": "low"
  }
]

export const APPOINTMENTS = [
  {
    "time": "9:00 AM",
    "cust": "Ahmed Al-Rashid",
    "veh": "Toyota Camry 2022",
    "plate": "RUH 4821",
    "svc": "Maintenance",
    "status": "confirmed",
    "bay": "Bay 1",
    "tech": "Saeed Al-Zahrani",
    "mins": 90
  },
  {
    "time": "10:30 AM",
    "cust": "Layla Al-Sulaiman",
    "veh": "GMC Yukon 2023",
    "plate": "RUH 2207",
    "svc": "Inspection",
    "status": "awaiting",
    "bay": "Bay 3",
    "tech": "Majed Al-Otaibi",
    "mins": 45
  },
  {
    "time": "11:45 AM",
    "cust": "Fatima Al-Zahrani",
    "veh": "Lexus ES 2020",
    "plate": "JED 5512",
    "svc": "Oil Change",
    "status": "confirmed",
    "bay": "Bay 2",
    "tech": "Saeed Al-Zahrani",
    "mins": 30
  },
  {
    "time": "1:00 PM",
    "cust": "Fahad Al-Qahtani",
    "veh": "Kia Sportage 2021",
    "plate": "DMM 8830",
    "svc": "Repair",
    "status": "confirmed",
    "bay": "Bay 4",
    "tech": "Yousef Al-Ghamdi",
    "mins": 150
  },
  {
    "time": "2:30 PM",
    "cust": "Nasser Al-Dosari",
    "veh": "Nissan Patrol 2019",
    "plate": "RUH 1190",
    "svc": "Tire Service",
    "status": "awaiting",
    "bay": "Bay 5",
    "tech": "Majed Al-Otaibi",
    "mins": 60
  },
  {
    "time": "3:45 PM",
    "cust": "Huda Al-Mansour",
    "veh": "Hyundai Sonata 2022",
    "plate": "JED 7734",
    "svc": "Maintenance",
    "status": "no-show",
    "bay": "Bay 1",
    "tech": "Saeed Al-Zahrani",
    "mins": 90
  },
  {
    "time": "4:30 PM",
    "cust": "Omar Al-Ghamdi",
    "veh": "Ford F-150 2020",
    "plate": "DMM 2245",
    "svc": "Inspection",
    "status": "confirmed",
    "bay": "Bay 3",
    "tech": "Yousef Al-Ghamdi",
    "mins": 45
  }
]

export const ESTIMATES = [
  {
    "id": "EST-0231",
    "cust": "Ahmed Al-Rashid",
    "veh": "Toyota Camry 2022",
    "amount": "1,250 SAR",
    "status": "draft"
  },
  {
    "id": "EST-0230",
    "cust": "Mohammed Hassan",
    "veh": "Lexus ES 350 2020",
    "amount": "3,600 SAR",
    "status": "sent"
  },
  {
    "id": "EST-0229",
    "cust": "Sara Al-Mutairi",
    "veh": "Ford Explorer 2022",
    "amount": "480 SAR",
    "status": "approved"
  }
]

export const CUSTOMERS = [
  {
    "name": "Ahmed Al-Rashid",
    "phone": "+966 55 210 4471",
    "vehicles": 2,
    "spent": "12,840 SAR",
    "last": "2 weeks ago"
  },
  {
    "name": "Fatima Al-Zahrani",
    "phone": "+966 50 887 2201",
    "vehicles": 1,
    "spent": "6,120 SAR",
    "last": "In Service"
  },
  {
    "name": "Omar Al-Ghamdi",
    "phone": "+966 54 331 9087",
    "vehicles": 3,
    "spent": "24,300 SAR",
    "last": "1 month ago"
  },
  {
    "name": "Mohammed Hassan",
    "phone": "+966 56 220 5510",
    "vehicles": 1,
    "spent": "8,975 SAR",
    "last": "In Service"
  }
]

export const FLEETS = [
  {
    "name": "Riyadh Logistics Co.",
    "vehicles": 24,
    "active": 6,
    "contract": "active"
  },
  {
    "name": "Al-Faisal Trading Est.",
    "vehicles": 11,
    "active": 2,
    "contract": "active"
  },
  {
    "name": "Najd Transport LLC",
    "vehicles": 38,
    "active": 9,
    "contract": "renewal"
  }
]

export const PARTS = [
  {
    "name": "Oil Filter (Toyota)",
    "sku": "OF-TY-118",
    "stock": 142,
    "reorder": 40,
    "price": "45 SAR"
  },
  {
    "name": "Brake Pads (Front)",
    "sku": "BP-FR-220",
    "stock": 18,
    "reorder": 25,
    "price": "310 SAR"
  },
  {
    "name": "Air Filter (Universal)",
    "sku": "AF-UN-002",
    "stock": 96,
    "reorder": 30,
    "price": "95 SAR"
  },
  {
    "name": "Spark Plug Set",
    "sku": "SP-SET-04",
    "stock": 12,
    "reorder": 20,
    "price": "140 SAR"
  }
]

export const TECHS = [
  {
    "name": "Yousef Al-Otaibi",
    "specialty": "Engine & Diagnostics",
    "jobs": 5,
    "rating": "4.9"
  },
  {
    "name": "Bandar Al-Qahtani",
    "specialty": "Body & Paint",
    "jobs": 3,
    "rating": "4.7"
  },
  {
    "name": "Faisal Al-Harbi",
    "specialty": "Electrical",
    "jobs": 4,
    "rating": "4.8"
  },
  {
    "name": "Nasser Al-Dosari",
    "specialty": "Tires & Suspension",
    "jobs": 2,
    "rating": "4.6"
  }
]

export const LEADS = [
  {
    "name": "Tariq Al-Dosari",
    "company": "AutoFleet Solutions",
    "value": "45,000 SAR",
    "source": "Website",
    "stage": "new",
    "date": "Jul 20, 2026",
    "score": 82
  },
  {
    "name": "Huda Al-Rashid",
    "company": "Riyadh Motors Group",
    "value": "120,000 SAR",
    "source": "Referral",
    "stage": "qualified",
    "date": "Jul 18, 2026",
    "score": 91
  },
  {
    "name": "Mansour Al-Fahad",
    "company": "Gulf Transport Co.",
    "value": "78,000 SAR",
    "source": "Cold Call",
    "stage": "proposal",
    "date": "Jul 15, 2026",
    "score": 75
  },
  {
    "name": "Reem Al-Sultan",
    "company": "Al-Mamlaka Logistics",
    "value": "250,000 SAR",
    "source": "Trade Show",
    "stage": "negotiation",
    "date": "Jul 12, 2026",
    "score": 88
  },
  {
    "name": "Abdulaziz Al-Otaibi",
    "company": "Saudi Express Delivery",
    "value": "95,000 SAR",
    "source": "Website",
    "stage": "qualified",
    "date": "Jul 19, 2026",
    "score": 79
  },
  {
    "name": "Layla Al-Harbi",
    "company": "Najd Fleet Services",
    "value": "180,000 SAR",
    "source": "Partner",
    "stage": "won",
    "date": "Jul 10, 2026",
    "score": 95
  },
  {
    "name": "Fahad Al-Qahtani",
    "company": "Eastern Province Cars",
    "value": "62,000 SAR",
    "source": "LinkedIn",
    "stage": "new",
    "date": "Jul 21, 2026",
    "score": 68
  },
  {
    "name": "Noura Al-Saud",
    "company": "Royal Auto Services",
    "value": "340,000 SAR",
    "source": "Referral",
    "stage": "lost",
    "date": "Jul 8, 2026",
    "score": 45
  }
]

export const OPPORTUNITIES = [
  {
    "name": "Fleet Maintenance Contract",
    "company": "AutoFleet Solutions",
    "value": "450,000 SAR",
    "stage": "Proposal",
    "prob": "60%",
    "close": "Aug 15, 2026",
    "owner": "Khalid Al-Amri"
  },
  {
    "name": "Annual Service Agreement",
    "company": "Riyadh Motors Group",
    "value": "1,200,000 SAR",
    "stage": "Negotiation",
    "prob": "75%",
    "close": "Sep 1, 2026",
    "owner": "Ahmed Al-Rashid"
  },
  {
    "name": "Workshop Equipment Upgrade",
    "company": "Gulf Transport Co.",
    "value": "280,000 SAR",
    "stage": "Qualified",
    "prob": "40%",
    "close": "Oct 10, 2026",
    "owner": "Khalid Al-Amri"
  },
  {
    "name": "Multi-Branch Rollout",
    "company": "Al-Mamlaka Logistics",
    "value": "2,500,000 SAR",
    "stage": "Discovery",
    "prob": "25%",
    "close": "Dec 1, 2026",
    "owner": "Fatima Al-Zahrani"
  },
  {
    "name": "Premium Service Package",
    "company": "Saudi Express Delivery",
    "value": "95,000 SAR",
    "stage": "Won",
    "prob": "100%",
    "close": "Jul 5, 2026",
    "owner": "Omar Al-Ghamdi"
  }
]

export const CAMPAIGNS = [
  {
    "name": "Summer Service Offer",
    "type": "email",
    "status": "running",
    "start": "",
    "end": "",
    "reach": 2450,
    "opens": 1840,
    "clicks": 612,
    "conversions": 89,
    "budget": "5,000 SAR",
    "spent": "3,200 SAR"
  },
  {
    "name": "Ramadan Discount",
    "type": "sms",
    "status": "completed",
    "start": "",
    "end": "",
    "reach": 5200,
    "opens": 4800,
    "clicks": 0,
    "conversions": 342,
    "budget": "8,000 SAR",
    "spent": "7,800 SAR"
  },
  {
    "name": "New Customer Welcome",
    "type": "whatsapp",
    "status": "running",
    "start": "",
    "end": "",
    "reach": 890,
    "opens": 780,
    "clicks": 245,
    "conversions": 56,
    "budget": "2,000 SAR",
    "spent": "1,100 SAR"
  },
  {
    "name": "Fleet Owner Outreach",
    "type": "email",
    "status": "scheduled",
    "start": "",
    "end": "",
    "reach": 0,
    "opens": 0,
    "clicks": 0,
    "conversions": 0,
    "budget": "3,500 SAR",
    "spent": "0 SAR"
  },
  {
    "name": "Service Reminder",
    "type": "sms",
    "status": "running",
    "start": "",
    "end": "",
    "reach": 3100,
    "opens": 2900,
    "clicks": 0,
    "conversions": 187,
    "budget": "4,000 SAR",
    "spent": "2,800 SAR"
  }
]

export const SEGMENTS = [
  {
    "name": "High-Value Customers",
    "count": 124,
    "rules": "Total Spent > 10,000 SAR",
    "lastUpdated": "Jul 20, 2026"
  },
  {
    "name": "Fleet Accounts",
    "count": 18,
    "rules": "Vehicle Count >= 5",
    "lastUpdated": "Jul 18, 2026"
  },
  {
    "name": "Inactive Customers",
    "count": 86,
    "rules": "Last Visit > 90 days",
    "lastUpdated": "Jul 15, 2026"
  },
  {
    "name": "New Customers (30d)",
    "count": 42,
    "rules": "Join Date within 30 days",
    "lastUpdated": "Jul 21, 2026"
  }
]

export const CRM_TASKS = [
  {
    "title": "Follow up with Tariq Al-Dosari",
    "assigned": "Khalid Al-Amri",
    "due": "Jul 23, 2026",
    "priority": "high",
    "status": "todo",
    "type": "call"
  },
  {
    "title": "Send proposal to Gulf Transport",
    "assigned": "Ahmed Al-Rashid",
    "due": "Jul 22, 2026",
    "priority": "urgent",
    "status": "in_progress",
    "type": "document"
  },
  {
    "title": "Schedule demo for Al-Mamlaka",
    "assigned": "Fatima Al-Zahrani",
    "due": "Jul 25, 2026",
    "priority": "medium",
    "status": "todo",
    "type": "meeting"
  },
  {
    "title": "Review contract terms",
    "assigned": "Khalid Al-Amri",
    "due": "Jul 21, 2026",
    "priority": "high",
    "status": "done",
    "type": "document"
  },
  {
    "title": "Update CRM records for Q2",
    "assigned": "Omar Al-Ghamdi",
    "due": "Jul 28, 2026",
    "priority": "low",
    "status": "todo",
    "type": "task"
  }
]

export const ACCOUNTS_COA = [
  {
    "code": "1000",
    "name": "Cash & Bank",
    "type": "Assets",
    "balance": "842,500 SAR",
    "children": 3
  },
  {
    "code": "1100",
    "name": "Accounts Receivable",
    "type": "Assets",
    "balance": "156,200 SAR",
    "children": 2
  },
  {
    "code": "1200",
    "name": "Inventory",
    "type": "Assets",
    "balance": "234,800 SAR",
    "children": 4
  },
  {
    "code": "1300",
    "name": "Fixed Assets",
    "type": "Assets",
    "balance": "1,450,000 SAR",
    "children": 5
  },
  {
    "code": "2000",
    "name": "Accounts Payable",
    "type": "Liabilities",
    "balance": "98,400 SAR",
    "children": 2
  },
  {
    "code": "2100",
    "name": "VAT Payable",
    "type": "Liabilities",
    "balance": "42,150 SAR",
    "children": 1
  },
  {
    "code": "3000",
    "name": "Owner's Equity",
    "type": "Equity",
    "balance": "2,542,950 SAR",
    "children": 2
  },
  {
    "code": "4000",
    "name": "Service Revenue",
    "type": "Revenue",
    "balance": "1,284,500 SAR",
    "children": 6
  },
  {
    "code": "5000",
    "name": "Cost of Services",
    "type": "Expense",
    "balance": "645,200 SAR",
    "children": 8
  },
  {
    "code": "6000",
    "name": "Operating Expenses",
    "type": "Expense",
    "balance": "312,400 SAR",
    "children": 10
  }
]

export const JOURNAL_ENTRIES = [
  {
    "id": "JE-2026-0089",
    "date": "Jul 21, 2026",
    "ref": "INV-2026-0142",
    "narration": "Service revenue - Toyota Camry repair",
    "debit": "1,840 SAR",
    "credit": "1,840 SAR",
    "status": "posted"
  },
  {
    "id": "JE-2026-0088",
    "date": "Jul 20, 2026",
    "ref": "EXP-0045",
    "narration": "Office supplies purchase",
    "debit": "450 SAR",
    "credit": "450 SAR",
    "status": "posted"
  },
  {
    "id": "JE-2026-0087",
    "date": "Jul 19, 2026",
    "ref": "PAY-0034",
    "narration": "Salary payment - July 2026",
    "debit": "45,000 SAR",
    "credit": "45,000 SAR",
    "status": "posted"
  },
  {
    "id": "JE-2026-0086",
    "date": "Jul 18, 2026",
    "ref": "PO-0012",
    "narration": "Parts inventory purchase",
    "debit": "12,800 SAR",
    "credit": "12,800 SAR",
    "status": "unposted"
  }
]

export const EXPENSES_DATA = [
  {
    "id": "EXP-0045",
    "date": "Jul 20, 2026",
    "category": "Office Supplies",
    "vendor": "Jarir Bookstore",
    "amount": "450 SAR",
    "status": "approved"
  },
  {
    "id": "EXP-0044",
    "date": "Jul 18, 2026",
    "category": "Equipment",
    "vendor": "AutoParts KSA",
    "amount": "8,200 SAR",
    "status": "pending"
  },
  {
    "id": "EXP-0043",
    "date": "Jul 15, 2026",
    "category": "Utilities",
    "vendor": "SEC",
    "amount": "3,400 SAR",
    "status": "approved"
  },
  {
    "id": "EXP-0042",
    "date": "Jul 12, 2026",
    "category": "Rent",
    "vendor": "Al-Rajhi Real Estate",
    "amount": "25,000 SAR",
    "status": "approved"
  },
  {
    "id": "EXP-0041",
    "date": "Jul 10, 2026",
    "category": "Marketing",
    "vendor": "Digital Agency Co.",
    "amount": "6,500 SAR",
    "status": "rejected"
  }
]

export const RECEIPTS = [
  {
    "id": "RCP-2026-0311",
    "date": "Jul 21, 2026",
    "customer": "Ahmed Al-Rashid",
    "invoice": "INV-2026-0142",
    "method": "Mada",
    "amount": "1,840 SAR",
    "status": "cleared"
  },
  {
    "id": "RCP-2026-0310",
    "date": "Jul 20, 2026",
    "customer": "Layla Al-Sulaiman",
    "invoice": "INV-2026-0139",
    "method": "Cash",
    "amount": "640 SAR",
    "status": "cleared"
  },
  {
    "id": "RCP-2026-0309",
    "date": "Jul 19, 2026",
    "customer": "Gulf Transport Co.",
    "invoice": "INV-2026-0131",
    "method": "Bank Transfer",
    "amount": "18,400 SAR",
    "status": "pending"
  },
  {
    "id": "RCP-2026-0308",
    "date": "Jul 17, 2026",
    "customer": "Mohammed Hassan",
    "invoice": "INV-2026-0128",
    "method": "Visa",
    "amount": "2,310 SAR",
    "status": "cleared"
  },
  {
    "id": "RCP-2026-0307",
    "date": "Jul 15, 2026",
    "customer": "Najd Fleet Services",
    "invoice": "INV-2026-0124",
    "method": "Bank Transfer",
    "amount": "42,900 SAR",
    "status": "cleared"
  }
]

export const DEPARTMENTS = [
  {
    "name": "Workshop Operations",
    "head": "Ahmed Al-Rashid",
    "headcount": 14,
    "costCenter": "CC-100",
    "branch": "Riyadh Main",
    "icon": "Wrench"
  },
  {
    "name": "Front Desk & Service",
    "head": "Fatima Al-Zahrani",
    "headcount": 6,
    "costCenter": "CC-200",
    "branch": "Riyadh Main",
    "icon": "Headphones"
  },
  {
    "name": "Parts & Inventory",
    "head": "Nasser Al-Dosari",
    "headcount": 5,
    "costCenter": "CC-300",
    "branch": "Riyadh Main",
    "icon": "Package"
  },
  {
    "name": "Finance & Accounting",
    "head": "Omar Al-Ghamdi",
    "headcount": 4,
    "costCenter": "CC-400",
    "branch": "Head Office",
    "icon": "Calculator"
  },
  {
    "name": "Sales & CRM",
    "head": "Khalid Al-Amri",
    "headcount": 3,
    "costCenter": "CC-500",
    "branch": "Head Office",
    "icon": "Target"
  },
  {
    "name": "Fleet Services",
    "head": "Bandar Al-Qahtani",
    "headcount": 4,
    "costCenter": "CC-600",
    "branch": "Jeddah Branch",
    "icon": "Truck"
  }
]

export const AI_AGENTS = [
  {
    "name": "Service Advisor Bot",
    "role": "Customer Intake",
    "model": "Claude Sonnet 4.5",
    "status": "active",
    "tasks": 1284,
    "success": "96%",
    "icon": "Headphones"
  },
  {
    "name": "Parts Reorder Agent",
    "role": "Inventory Automation",
    "model": "Claude Haiku 4",
    "status": "active",
    "tasks": 412,
    "success": "99%",
    "icon": "Package"
  },
  {
    "name": "Invoice Auditor",
    "role": "Finance QA",
    "model": "Claude Sonnet 4.5",
    "status": "active",
    "tasks": 856,
    "success": "94%",
    "icon": "Receipt"
  },
  {
    "name": "Scheduling Optimizer",
    "role": "Workshop Planning",
    "model": "Claude Sonnet 4.5",
    "status": "paused",
    "tasks": 230,
    "success": "91%",
    "icon": "Calendar"
  },
  {
    "name": "Follow-up Writer",
    "role": "CRM Outreach",
    "model": "Claude Haiku 4",
    "status": "active",
    "tasks": 640,
    "success": "88%",
    "icon": "Mail"
  },
  {
    "name": "Report Generator",
    "role": "Analytics",
    "model": "Claude Opus 4",
    "status": "draft",
    "tasks": 0,
    "success": "—",
    "icon": "BarChart3"
  }
]

export const CONVERSATIONS = [
  {
    "title": "Q2 revenue breakdown by branch",
    "user": "Khalid Al-Amri",
    "msgs": 14,
    "date": "Jul 24, 2026",
    "tokens": "12.4K"
  },
  {
    "title": "Which parts need reordering this week?",
    "user": "Nasser Al-Dosari",
    "msgs": 6,
    "date": "Jul 23, 2026",
    "tokens": "4.1K"
  },
  {
    "title": "Draft follow-up for inactive customers",
    "user": "Fatima Al-Zahrani",
    "msgs": 9,
    "date": "Jul 22, 2026",
    "tokens": "7.8K"
  },
  {
    "title": "Technician workload rebalance",
    "user": "Ahmed Al-Rashid",
    "msgs": 11,
    "date": "Jul 21, 2026",
    "tokens": "9.2K"
  },
  {
    "title": "ZATCA filing checklist for Q2",
    "user": "Omar Al-Ghamdi",
    "msgs": 5,
    "date": "Jul 20, 2026",
    "tokens": "3.6K"
  }
]

export const OBD_DEVICES = [
  {
    "id": "OBD-014",
    "bay": "Bay 3",
    "vehicle": "Toyota Camry 2021",
    "plate": "RUH 4821",
    "status": "live",
    "vin": "JTNBE46K X 73012845",
    "rpm": 820,
    "coolant": 92,
    "voltage": 14.1,
    "load": 18,
    "dtc": 2
  },
  {
    "id": "OBD-007",
    "bay": "Bay 1",
    "vehicle": "Nissan Patrol 2019",
    "plate": "RUH 1190",
    "status": "live",
    "vin": "JN8AY2NY 5 K9102233",
    "rpm": 0,
    "coolant": 78,
    "voltage": 12.6,
    "load": 0,
    "dtc": 1
  },
  {
    "id": "OBD-021",
    "bay": "Bay 5",
    "vehicle": "Hyundai Sonata 2022",
    "plate": "JED 7734",
    "status": "idle",
    "vin": "KMHL14JA 2 NA221876",
    "rpm": 0,
    "coolant": 24,
    "voltage": 12.2,
    "load": 0,
    "dtc": 0
  },
  {
    "id": "OBD-003",
    "bay": "Bay 2",
    "vehicle": "Ford F-150 2020",
    "plate": "DMM 2245",
    "status": "offline",
    "vin": "1FTEW1EP 4 LFA88213",
    "rpm": 0,
    "coolant": 0,
    "voltage": 0,
    "load": 0,
    "dtc": 0
  }
]

export const DTC_CODES = [
  {
    "code": "P0301",
    "desc": "Cylinder 1 misfire detected",
    "ar": "اختلال احتراق في الأسطوانة 1",
    "severity": "high",
    "system": "Engine",
    "freeze": true
  },
  {
    "code": "P0420",
    "desc": "Catalyst efficiency below threshold",
    "ar": "كفاءة الحفاز أقل من الحد المسموح",
    "severity": "medium",
    "system": "Emissions",
    "freeze": true
  },
  {
    "code": "P0135",
    "desc": "O2 sensor heater circuit (Bank 1)",
    "ar": "دائرة سخان حساس الأكسجين (بنك 1)",
    "severity": "medium",
    "system": "Emissions",
    "freeze": false
  },
  {
    "code": "C1201",
    "desc": "Engine control system malfunction",
    "ar": "خلل في نظام التحكم بالمحرك",
    "severity": "high",
    "system": "ABS",
    "freeze": false
  },
  {
    "code": "B1318",
    "desc": "Battery voltage low",
    "ar": "جهد البطارية منخفض",
    "severity": "low",
    "system": "Body",
    "freeze": false
  }
]

export const OEM_TOOLS = [
  {
    "brand": "Toyota / Lexus",
    "tool": "Techstream",
    "status": "connected",
    "vehicles": 412,
    "protocol": "J2534 · CAN",
    "licence": "Active",
    "expires": "2027-03-14"
  },
  {
    "brand": "Nissan / Infiniti",
    "tool": "CONSULT-III+",
    "status": "connected",
    "vehicles": 288,
    "protocol": "J2534 · CAN",
    "licence": "Active",
    "expires": "2026-11-02"
  },
  {
    "brand": "Hyundai / Kia",
    "tool": "GDS Mobile",
    "status": "connected",
    "vehicles": 196,
    "protocol": "J2534",
    "licence": "Active",
    "expires": "2027-01-20"
  },
  {
    "brand": "Mercedes-Benz",
    "tool": "XENTRY",
    "status": "pending",
    "vehicles": 74,
    "protocol": "J2534 · DoIP",
    "licence": "Awaiting",
    "expires": "—"
  },
  {
    "brand": "BMW",
    "tool": "ISTA",
    "status": "pending",
    "vehicles": 61,
    "protocol": "J2534 · DoIP",
    "licence": "Awaiting",
    "expires": "—"
  },
  {
    "brand": "Volkswagen Group",
    "tool": "ODIS",
    "status": "available",
    "vehicles": 38,
    "protocol": "J2534 · UDS",
    "licence": "Not set",
    "expires": "—"
  },
  {
    "brand": "Ford",
    "tool": "FDRS",
    "status": "available",
    "vehicles": 52,
    "protocol": "J2534",
    "licence": "Not set",
    "expires": "—"
  },
  {
    "brand": "GM / Chevrolet",
    "tool": "GDS2",
    "status": "available",
    "vehicles": 44,
    "protocol": "J2534 · GMLAN",
    "licence": "Not set",
    "expires": "—"
  }
]

export const SYS_INTEGRATIONS = [
  {
    "name": "ZATCA E-Invoicing",
    "ar": "الفوترة الإلكترونية (زاتكا)",
    "cat": "Government",
    "icon": "Receipt",
    "status": "not_connected",
    "detail": "Phase 2 clearance · 15% VAT · QR",
    "ar_detail": "المرحلة الثانية · ضريبة 15% · رمز QR"
  },
  {
    "name": "Absher Business",
    "ar": "أبشر أعمال",
    "cat": "Government",
    "icon": "BadgeCheck",
    "status": "not_connected",
    "detail": "Vehicle & ownership verification",
    "ar_detail": "التحقق من المركبة والملكية"
  },
  {
    "name": "Najm Insurance",
    "ar": "نجم للتأمين",
    "cat": "Insurance",
    "icon": "Shield",
    "status": "not_connected",
    "detail": "Accident claims & fault reports",
    "ar_detail": "مطالبات الحوادث وتقارير الخطأ"
  },
  {
    "name": "Tawuniya",
    "ar": "التعاونية",
    "cat": "Insurance",
    "icon": "ShieldCheck",
    "status": "not_connected",
    "detail": "Direct billing · pre-approval",
    "ar_detail": "فوترة مباشرة · موافقة مسبقة"
  },
  {
    "name": "Mada / HyperPay",
    "ar": "مدى / هايبر باي",
    "cat": "Payments",
    "icon": "CreditCard",
    "status": "not_connected",
    "detail": "Card, Apple Pay, STC Pay",
    "ar_detail": "البطاقات وApple Pay وSTC Pay"
  },
  {
    "name": "SADAD",
    "ar": "سداد",
    "cat": "Payments",
    "icon": "Landmark",
    "status": "not_connected",
    "detail": "Bill payment & settlement",
    "ar_detail": "سداد الفواتير والتسوية"
  },
  {
    "name": "Wialon Telematics",
    "ar": "ويالون للتتبع",
    "cat": "Telematics",
    "icon": "Satellite",
    "status": "not_connected",
    "detail": "Fleet GPS · driver behaviour",
    "ar_detail": "تتبع الأسطول · سلوك السائق"
  },
  {
    "name": "Salla / Zid",
    "ar": "سلة / زد",
    "cat": "Commerce",
    "icon": "ShoppingBag",
    "status": "not_connected",
    "detail": "Parts storefront sync",
    "ar_detail": "مزامنة متجر القطع"
  },
  {
    "name": "SAP Business One",
    "ar": "ساب بزنس ون",
    "cat": "ERP",
    "icon": "Database",
    "status": "not_connected",
    "detail": "GL, AP/AR, cost centres",
    "ar_detail": "دفتر الأستاذ والذمم ومراكز التكلفة"
  },
  {
    "name": "QuickBooks",
    "ar": "كويك بوكس",
    "cat": "ERP",
    "icon": "Calculator",
    "status": "not_connected",
    "detail": "SMB bookkeeping sync",
    "ar_detail": "مزامنة الدفاتر للمنشآت الصغيرة"
  },
  {
    "name": "Xero",
    "ar": "زيرو",
    "cat": "ERP",
    "icon": "BookOpen",
    "status": "not_connected",
    "detail": "Cloud invoicing & reconciliation",
    "ar_detail": "الفوترة السحابية والتسوية"
  },
  {
    "name": "Oracle Financials",
    "ar": "أوراكل للشؤون المالية",
    "cat": "ERP",
    "icon": "HardDrive",
    "status": "not_connected",
    "detail": "GL consolidation & multi-entity close",
    "ar_detail": "دمج دفتر الأستاذ وإقفال متعدد الكيانات"
  },
  {
    "name": "Sage",
    "ar": "سيج",
    "cat": "ERP",
    "icon": "Briefcase",
    "status": "not_connected",
    "detail": "Payroll & fixed-asset ledgers",
    "ar_detail": "دفاتر الرواتب والأصول الثابتة"
  },
  {
    "name": "WhatsApp Business",
    "ar": "واتساب للأعمال",
    "cat": "Messaging",
    "icon": "MessageCircle",
    "status": "not_connected",
    "detail": "Approvals, reminders, invoices",
    "ar_detail": "الاعتمادات والتذكيرات والفواتير"
  },
  {
    "name": "Unifonic SMS",
    "ar": "يونيفونيك للرسائل",
    "cat": "Messaging",
    "icon": "MessageSquare",
    "status": "not_connected",
    "detail": "OTP & transactional SMS",
    "ar_detail": "رموز التحقق والرسائل التشغيلية"
  }
]

export const KB_PROCEDURES = [
  {
    "id": "TSB-2411",
    "title": "Front brake pad & rotor replacement",
    "ar": "استبدال فحمات وأقراص الفرامل الأمامية",
    "cat": "Brakes",
    "make": "Toyota Camry 2018-2024",
    "mins": 75,
    "torque": "Caliper bolt 34 N·m · Wheel nut 103 N·m",
    "ar_torque": "مسمار الكماشة 34 نيوتن·م · صامولة العجل 103 نيوتن·م",
    "steps": 9,
    "views": 1204,
    "tsb": true,
    "media": "diagram"
  },
  {
    "id": "PRC-0812",
    "title": "Timing chain inspection & tensioner",
    "ar": "فحص جنزير التوقيت والمشداد",
    "cat": "Engine",
    "make": "Nissan Patrol 2015-2022",
    "mins": 180,
    "torque": "Tensioner 12 N·m · Cover 9 N·m",
    "ar_torque": "المشداد 12 نيوتن·م · الغطاء 9 نيوتن·م",
    "steps": 14,
    "views": 642,
    "tsb": false,
    "media": "video"
  },
  {
    "id": "TSB-1907",
    "title": "A/C compressor clutch diagnosis",
    "ar": "تشخيص كلتش ضاغط التكييف",
    "cat": "HVAC",
    "make": "Hyundai Sonata 2019-2023",
    "mins": 60,
    "torque": "Clutch nut 18 N·m",
    "ar_torque": "صامولة الكلتش 18 نيوتن·م",
    "steps": 7,
    "views": 487,
    "tsb": true,
    "media": "diagram"
  },
  {
    "id": "PRC-1533",
    "title": "CAN bus fault tracing",
    "ar": "تتبع أعطال ناقل CAN",
    "cat": "Electrical",
    "make": "All makes · J2534",
    "mins": 120,
    "torque": "—",
    "ar_torque": "—",
    "steps": 11,
    "views": 918,
    "tsb": false,
    "media": "wiring"
  },
  {
    "id": "PRC-0290",
    "title": "Automatic transmission fluid service",
    "ar": "خدمة زيت ناقل الحركة الأوتوماتيكي",
    "cat": "Drivetrain",
    "make": "Ford F-150 2018-2023",
    "mins": 90,
    "torque": "Pan bolt 12 N·m · Drain 40 N·m",
    "ar_torque": "مسمار الحوض 12 نيوتن·م · التصريف 40 نيوتن·م",
    "steps": 10,
    "views": 733,
    "tsb": false,
    "media": "diagram"
  },
  {
    "id": "TSB-2602",
    "title": "EV high-voltage battery isolation",
    "ar": "عزل بطارية الجهد العالي للسيارة الكهربائية",
    "cat": "EV / Hybrid",
    "make": "Hybrid & EV · all",
    "mins": 45,
    "torque": "Service plug 8 N·m",
    "ar_torque": "قابس الخدمة 8 نيوتن·م",
    "steps": 6,
    "views": 356,
    "tsb": true,
    "media": "safety"
  }
]

export const APPROVAL_LINES = [
  {
    "id": 1,
    "item": "Front brake pads (genuine)",
    "ar": "فحمات فرامل أمامية (أصلية)",
    "qty": 1,
    "unit": 420,
    "kind": "part",
    "urgency": "critical",
    "note": "Below 2mm — unsafe",
    "ar_note": "أقل من 2 مم — غير آمن"
  },
  {
    "id": 2,
    "item": "Front brake rotors (pair)",
    "ar": "أقراص فرامل أمامية (زوج)",
    "qty": 2,
    "unit": 310,
    "kind": "part",
    "urgency": "critical",
    "note": "Scored beyond limit",
    "ar_note": "مخدوشة أكثر من الحد"
  },
  {
    "id": 3,
    "item": "Brake labour · 1.5 hr",
    "ar": "أجرة الفرامل · 1.5 ساعة",
    "qty": 1,
    "unit": 225,
    "kind": "labour",
    "urgency": "critical",
    "note": "",
    "ar_note": ""
  },
  {
    "id": 4,
    "item": "Engine oil & filter service",
    "ar": "خدمة زيت المحرك والفلتر",
    "qty": 1,
    "unit": 280,
    "kind": "part",
    "urgency": "due",
    "note": "Due at 62,000 km",
    "ar_note": "مستحقة عند 62,000 كم"
  },
  {
    "id": 5,
    "item": "Cabin air filter",
    "ar": "فلتر مكيف المقصورة",
    "qty": 1,
    "unit": 95,
    "kind": "part",
    "urgency": "advisory",
    "note": "Recommended, not urgent",
    "ar_note": "موصى به وغير عاجل"
  },
  {
    "id": 6,
    "item": "Wheel alignment",
    "ar": "ترصيص العجلات",
    "qty": 1,
    "unit": 150,
    "kind": "labour",
    "urgency": "advisory",
    "note": "Slight pull noted",
    "ar_note": "انحراف بسيط ملاحظ"
  }
]

export const INVOICE_LINES = [
  {
    "desc": "Brake pads — front (genuine)",
    "ar": "فحمات فرامل أمامية (أصلية)",
    "kind": "part",
    "qty": 1,
    "unit": 420,
    "part": "BP-TC-2101"
  },
  {
    "desc": "Brake rotors — front (pair)",
    "ar": "أقراص فرامل أمامية (زوج)",
    "kind": "part",
    "qty": 2,
    "unit": 310,
    "part": "BR-TC-4420"
  },
  {
    "desc": "Brake fluid DOT 4 · 1L",
    "ar": "زيت فرامل DOT 4 · 1 لتر",
    "kind": "part",
    "qty": 1,
    "unit": 65,
    "part": "BF-D4-001"
  },
  {
    "desc": "Brake service · 1.5 hr",
    "ar": "خدمة الفرامل · 1.5 ساعة",
    "kind": "labour",
    "qty": 1,
    "unit": 225,
    "part": "LB-BRK-15"
  },
  {
    "desc": "Diagnostic scan",
    "ar": "فحص تشخيصي",
    "kind": "labour",
    "qty": 1,
    "unit": 120,
    "part": "LB-DIAG"
  }
]

export const INVOICE_PAYMENTS = [
  {
    "date": "22 Jul 2026",
    "method": "Mada",
    "ar_method": "مدى",
    "ref": "TXN-884201",
    "amount": 500
  },
  {
    "date": "25 Jul 2026",
    "method": "Bank transfer",
    "ar_method": "تحويل بنكي",
    "ref": "TRF-119043",
    "amount": 800
  }
]

export const DIAG_STAGES = [
  {
    "id": "diagnose",
    "role": "technician",
    "label": "Diagnostic check",
    "ar": "الفحص التشخيصي",
    "owner": "Saeed Al-Zahrani",
    "ar_owner": "سعيد الزهراني",
    "at": "26 Jul · 09:14",
    "act": "Send to reception",
    "ar_act": "إرسال للاستقبال",
    "adds": "OBD scan, findings, photos",
    "ar_adds": "فحص OBD والملاحظات والصور"
  },
  {
    "id": "review",
    "role": "frontdesk",
    "label": "Reception review",
    "ar": "مراجعة الاستقبال",
    "owner": "Lama Al-Shehri",
    "ar_owner": "لمى الشهري",
    "at": "26 Jul · 09:41",
    "act": "Request parts pricing",
    "ar_act": "طلب تسعير القطع",
    "adds": "Customer contact, priority",
    "ar_adds": "التواصل مع العميل والأولوية"
  },
  {
    "id": "parts",
    "role": "parts",
    "label": "Parts pricing",
    "ar": "تسعير القطع",
    "owner": "Yousef Al-Ghamdi",
    "ar_owner": "يوسف الغامدي",
    "at": "26 Jul · 10:26",
    "act": "Send to supervisor",
    "ar_act": "إرسال للمشرف",
    "adds": "Part prices, availability",
    "ar_adds": "أسعار القطع والتوفر"
  },
  {
    "id": "labour",
    "role": "manager",
    "label": "Labour & time",
    "ar": "الأجور والوقت",
    "owner": "Faisal Al-Harbi",
    "ar_owner": "فيصل الحربي",
    "at": "26 Jul · 11:08",
    "act": "Send for approval",
    "ar_act": "إرسال للاعتماد",
    "adds": "Labour, handling, duration",
    "ar_adds": "الأجور والمناولة والمدة"
  },
  {
    "id": "approval",
    "role": "customer",
    "label": "Customer approval",
    "ar": "اعتماد العميل",
    "owner": "Khalid Al-Amri",
    "ar_owner": "خالد العامري",
    "at": "—",
    "act": "Awaiting signature",
    "ar_act": "بانتظار التوقيع",
    "adds": "E-signature",
    "ar_adds": "التوقيع الإلكتروني"
  }
]

export const DIAG_FINDINGS = [
  {
    "dtc": "P0301",
    "finding": "Cylinder 1 misfire under load",
    "ar": "اختلال احتراق الأسطوانة 1 تحت الحمل",
    "system": "Engine",
    "ar_system": "المحرك",
    "severity": "critical",
    "evidence": "photo"
  },
  {
    "dtc": "P0420",
    "finding": "Catalyst efficiency below threshold",
    "ar": "كفاءة الحفاز أقل من الحد المسموح",
    "system": "Emissions",
    "ar_system": "العوادم",
    "severity": "advisory",
    "evidence": "freeze"
  },
  {
    "dtc": "—",
    "finding": "Front brake pads at 1.8 mm — below 2 mm limit",
    "ar": "فحمات الفرامل الأمامية 1.8 مم، أقل من حد 2 مم",
    "system": "Brakes",
    "ar_system": "الفرامل",
    "severity": "critical",
    "evidence": "photo"
  },
  {
    "dtc": "—",
    "finding": "Front rotors scored beyond service limit",
    "ar": "أقراص الفرامل مخدوشة أكثر من حد الخدمة",
    "system": "Brakes",
    "ar_system": "الفرامل",
    "severity": "critical",
    "evidence": "photo"
  },
  {
    "dtc": "B1318",
    "finding": "Battery resting voltage 12.1 V",
    "ar": "جهد البطارية الساكن 12.1 فولت",
    "system": "Electrical",
    "ar_system": "الكهرباء",
    "severity": "due",
    "evidence": "reading"
  }
]

export const DIAG_PARTS = [
  {
    "part": "BP-TC-2101",
    "desc": "Brake pads — front (genuine)",
    "ar": "فحمات فرامل أمامية (أصلية)",
    "qty": 1,
    "price": 420,
    "stock": "in",
    "eta": "—"
  },
  {
    "part": "BR-TC-4420",
    "desc": "Brake rotors — front (pair)",
    "ar": "أقراص فرامل أمامية (زوج)",
    "qty": 2,
    "price": 310,
    "stock": "in",
    "eta": "—"
  },
  {
    "part": "IGC-TC-01",
    "desc": "Ignition coil — cylinder 1",
    "ar": "كويل إشعال للأسطوانة 1",
    "qty": 1,
    "price": 265,
    "stock": "order",
    "eta": "2 days"
  },
  {
    "part": "SP-IR-4",
    "desc": "Iridium spark plugs (set of 4)",
    "ar": "بواجي إريديوم (طقم 4)",
    "qty": 1,
    "price": 180,
    "stock": "in",
    "eta": "—"
  },
  {
    "part": "BF-D4-001",
    "desc": "Brake fluid DOT 4 · 1L",
    "ar": "زيت فرامل DOT 4 · 1 لتر",
    "qty": 1,
    "price": 65,
    "stock": "in",
    "eta": "—"
  }
]

export const DIAG_LABOUR = [
  {
    "task": "Brake pads & rotors — front",
    "ar": "فحمات وأقراص أمامية",
    "hrs": 1.5,
    "rate": 150
  },
  {
    "task": "Ignition coil & plugs",
    "ar": "كويل الإشعال والبواجي",
    "hrs": 1,
    "rate": 150
  },
  {
    "task": "Diagnostic scan & road test",
    "ar": "الفحص التشخيصي واختبار الطريق",
    "hrs": 0.5,
    "rate": 150
  }
]

export const DIAG_COPIES = [
  {
    "to": "Reception",
    "ar": "الاستقبال",
    "icon": "Bell",
    "at": "26 Jul · 09:41",
    "state": "sent"
  },
  {
    "to": "Customer",
    "ar": "العميل",
    "icon": "User",
    "at": "26 Jul · 09:52",
    "state": "sent"
  },
  {
    "to": "Vehicle history",
    "ar": "سجل المركبة",
    "icon": "Car",
    "at": "26 Jul · 09:14",
    "state": "saved"
  },
  {
    "to": "Parts store",
    "ar": "مستودع القطع",
    "icon": "Package",
    "at": "26 Jul · 09:58",
    "state": "sent"
  },
  {
    "to": "Supervisor",
    "ar": "المشرف",
    "icon": "UserCog",
    "at": "26 Jul · 10:26",
    "state": "sent"
  }
]
