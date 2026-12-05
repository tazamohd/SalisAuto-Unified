
import React from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Car, 
  Wrench, 
  ClipboardList, 
  Package, 
  Receipt, 
  BarChart3, 
  Settings, 
  ShieldCheck,
  Cpu,
  Globe,
  Wallet,
  Mic,
  FileText,
  Hammer,
  Building
} from 'lucide-react';

export const NAV_GROUPS = [
  {
    label: "Core Operations",
    items: [
      { path: "/", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
      { path: "/customers", label: "Customers", icon: <Users size={20} /> },
      { path: "/vehicles", label: "Vehicles", icon: <Car size={20} /> },
      { path: "/job-cards", label: "Job Cards", icon: <Wrench size={20} /> },
      { path: "/appointments", label: "Appointments", icon: <ClipboardList size={20} /> }
    ]
  },
  {
    label: "Inventory & Assets",
    items: [
      { path: "/inventory", label: "Spare Parts", icon: <Package size={20} /> },
      { path: "/tools", label: "Tool Management", icon: <Hammer size={20} /> }
    ]
  },
  {
    label: "Accounting & Finance",
    items: [
      { path: "/general-ledger", label: "General Ledger", icon: <Wallet size={20} /> },
      { path: "/journal-entries", label: "Journal Entries", icon: <Receipt size={20} /> },
      { path: "/invoices", label: "Invoices", icon: <FileText size={20} /> }
    ]
  },
  {
    label: "Next-Gen Features",
    items: [
      { path: "/enterprise-suite", label: "Enterprise Suite", icon: <Building size={20} /> },
      { path: "/ai-hub", label: "AI Advisor", icon: <Cpu size={20} /> },
      { path: "/live-copilot", label: "Live Co-Pilot", icon: <Mic size={20} /> },
      { path: "/analytics", label: "Analytics BI", icon: <BarChart3 size={20} /> },
      { path: "/globalization", label: "Globalization", icon: <Globe size={20} /> }
    ]
  },
  {
    label: "System",
    items: [
      { path: "/settings", label: "Settings", icon: <Settings size={20} /> },
      { path: "/security", label: "Security & Compliance", icon: <ShieldCheck size={20} /> }
    ]
  }
];
