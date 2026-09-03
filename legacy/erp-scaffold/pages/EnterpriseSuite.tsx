import React, { useState, useEffect } from 'react';
import { 
  Building, 
  Wrench, 
  Package, 
  ShieldCheck, 
  Sparkles, 
  ShieldAlert, 
  History, 
  ArrowUpRight,
  Cpu
} from 'lucide-react';
import { WorkshopDomain } from '../components/EnterpriseSuite/WorkshopDomain';
import { InventoryDomain } from '../components/EnterpriseSuite/InventoryDomain';
import { FinanceDomain } from '../components/EnterpriseSuite/FinanceDomain';
import { AIDomain } from '../components/EnterpriseSuite/AIDomain';
import { SecurityDomain } from '../components/EnterpriseSuite/SecurityDomain';
import { Features100Domain } from '../components/EnterpriseSuite/Features100Domain';
import { FeaturesNext100Domain } from '../components/EnterpriseSuite/FeaturesNext100Domain';
import { FeaturesNext150Domain } from '../components/EnterpriseSuite/FeaturesNext150Domain';

type TabId = 'workshop' | 'inventory' | 'finance' | 'ai' | 'security' | 'features100' | 'features250' | 'features400';

export const EnterpriseSuite: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('workshop');
  const [auditLogs, setAuditLogs] = useState<any[]>([
    { id: 1, timestamp: '12:00:15 PM', user: 'System Init', action: 'ZATCA Compliance XML Generator Mounted', target: 'Core Modules', level: 'Low' },
    { id: 2, timestamp: '12:01:22 PM', user: 'Admin Daemon', action: 'Connected Zebra Thermal Printer Bridge', target: 'Bays 1-4', level: 'Low' },
    { id: 3, timestamp: '12:02:40 PM', user: 'Security Core', action: 'Activated Multi-Session IP Geo-Fencing Enforcer', target: 'Riyadh Sockets', level: 'Medium' }
  ]);

  // Intercept events dispatched from domains to live update audit logs
  useEffect(() => {
    const handleNewLog = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const newLog = {
        id: Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        user: detail.user || 'Corporate User',
        action: detail.action || 'Performed Task',
        target: detail.target || 'N/A',
        level: detail.level || 'Low'
      };
      setAuditLogs(prev => [newLog, ...prev.slice(0, 9)]);
    };

    window.addEventListener('audit_log', handleNewLog);
    return () => window.removeEventListener('audit_log', handleNewLog);
  }, []);

  const tabs = [
    { id: 'workshop', label: 'Workshop Operations', icon: Wrench, count: 10 },
    { id: 'inventory', label: 'Inventory Logistics', icon: Package, count: 10 },
    { id: 'finance', label: 'ZATCA & Finance', icon: ShieldCheck, count: 10 },
    { id: 'ai', label: 'AI Diagnostics', icon: Sparkles, count: 10 },
    { id: 'security', label: 'Administration', icon: ShieldAlert, count: 10 },
    { id: 'features100', label: 'Features 51-150', icon: Cpu, count: 100 },
    { id: 'features250', label: 'Features 151-250', icon: Cpu, count: 100 },
    { id: 'features400', label: 'Features 251-400', icon: Cpu, count: 150 }
  ];

  const renderActiveDomain = () => {
    switch (activeTab) {
      case 'workshop':
        return <WorkshopDomain />;
      case 'inventory':
        return <InventoryDomain />;
      case 'finance':
        return <FinanceDomain />;
      case 'ai':
        return <AIDomain />;
      case 'security':
        return <SecurityDomain />;
      case 'features100':
        return <Features100Domain />;
      case 'features250':
        return <FeaturesNext100Domain />;
      case 'features400':
        return <FeaturesNext150Domain />;
      default:
        return <WorkshopDomain />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      
      {/* ENTERPRISE MASTER HEADER */}
      <div className="bg-gradient-to-r from-blue-950 via-[#0a0f1a] to-slate-900 text-white rounded-[2.5rem] p-8 md:p-12 border border-gray-800 shadow-2xl relative overflow-hidden flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.08),transparent_40%)]" />
        
        <div className="space-y-4 relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-blue-500/10 rounded-2xl border border-blue-500/20 text-blue-400">
              <Building size={20} />
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-400">Salis Auto ERP Suite v2.0</span>
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight font-montserrat text-white leading-tight">
              Enterprise Next-Gen Suite
            </h1>
            <p className="text-xs text-gray-400 max-w-lg mt-2">
              All-in-one advanced controls integrating biometric operations, Saudi plate OCR, ZATCA Phase 2 cryptographies, and real-time Gemini AI diagnostic agents.
            </p>
          </div>
        </div>

        {/* METRICS PANEL */}
        <div className="grid grid-cols-3 gap-6 relative z-10 w-full md:w-auto border-t border-gray-800/80 md:border-t-0 pt-6 md:pt-0">
          <div className="space-y-1">
            <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider">Features Online</span>
            <p className="text-xl font-extrabold text-blue-400 font-mono flex items-center">
              400 / 400 <ArrowUpRight size={14} className="ml-1 text-green-400" />
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider">ZATCA Approval</span>
            <p className="text-xl font-extrabold text-white font-mono">100%</p>
          </div>
          <div className="space-y-1">
            <span className="text-[9px] uppercase font-bold text-gray-500 block tracking-wider">API Gateways</span>
            <p className="text-xl font-extrabold text-green-400 font-mono">HEALTHY</p>
          </div>
        </div>
      </div>

      {/* HORIZONTAL TAB NAVIGATION */}
      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar border-b border-gray-100">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabId)}
              className={`flex items-center space-x-2 px-5 py-3 rounded-full text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer border ${
                isActive 
                  ? 'bg-[#0a0f1a] text-white border-[#0a0f1a] shadow-lg shadow-gray-200' 
                  : 'bg-white text-gray-600 border-gray-100 hover:bg-gray-50'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
              <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                isActive ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* RENDER ACTIVE DOMAIN */}
      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
        {renderActiveDomain()}
      </div>

      {/* LIVE AUDIT LOG TRAIL */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <History className="text-blue-600" size={18} />
            <h4 className="text-sm font-extrabold text-[#0a0f1a] font-montserrat">Live System Compliance & Audit Trail</h4>
          </div>
          <span className="flex items-center gap-1.5 text-[9px] font-extrabold text-green-700 bg-green-50 px-2.5 py-1 rounded-full border border-green-150">
            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
            Real-Time Audit Active
          </span>
        </div>

        <div className="bg-[#0a0f1a] rounded-3xl p-5 border border-gray-800 text-white">
          <div className="max-h-48 overflow-y-auto font-mono text-[10px] leading-relaxed space-y-2 no-scrollbar">
            {auditLogs.map((log) => (
              <div key={log.id} className="flex flex-col md:flex-row md:items-center justify-between text-gray-400 hover:text-white pb-2 border-b border-gray-900/60 last:border-0">
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-gray-500 font-bold">{log.timestamp}</span>
                  <span className="text-blue-400 font-bold">[{log.user}]</span>
                  <span className="text-white font-semibold">{log.action}</span>
                </div>
                <div className="flex items-center gap-2 mt-1 md:mt-0">
                  <span className="text-[9px] text-gray-500">Ref: {log.target}</span>
                  <span className={`text-[8px] font-bold px-1.5 rounded ${
                    log.level === 'High' ? 'bg-red-500/20 text-red-400' :
                    log.level === 'Medium' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-blue-500/20 text-blue-400'
                  }`}>
                    {log.level}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
};
