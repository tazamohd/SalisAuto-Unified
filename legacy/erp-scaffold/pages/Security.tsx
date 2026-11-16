
import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Eye, Users, AlertCircle, Terminal, Smartphone, Laptop } from 'lucide-react';

const INITIAL_AUDIT_LOGS = [
  { id: '1', user: 'Admin (AD)', action: 'Invoice Deleted', target: 'INV-2025-001', time: '2 mins ago', level: 'High' },
  { id: '2', user: 'Khaled S.', action: 'Job Card Status Change', target: 'JOB-992', time: '14 mins ago', level: 'Low' },
  { id: '3', user: 'System', action: 'DB Backup Completed', target: 'Cloud-Instance-A', time: '1 hour ago', level: 'Medium' },
  { id: '4', user: 'Accountant', action: 'ZATCA Token Refreshed', target: 'Fatoora API', time: '3 hours ago', level: 'Low' },
];

const INITIAL_DEVICES = [
  { id: 'dev1', name: 'Admin iPhone 15 Pro', deviceIcon: 'phone', last: 'Active Now', location: 'Riyadh' },
  { id: 'dev2', name: 'Khaled - iPad Air', deviceIcon: 'tablet', last: '12m ago', location: 'Jeddah' },
  { id: 'dev3', name: 'Main Office iMac', deviceIcon: 'desktop', last: '2h ago', location: 'Riyadh' },
];

export const Security: React.FC = () => {
  const [logs, setLogs] = useState(INITIAL_AUDIT_LOGS);
  const [devices, setDevices] = useState(INITIAL_DEVICES);

  const handleRevokeDevice = (id: string, name: string) => {
    setDevices(prev => prev.filter(d => d.id !== id));
    const newLog = {
      id: String(Date.now()),
      user: 'Admin (AD)',
      action: 'Session Disconnected',
      target: name,
      time: 'Just now',
      level: 'High'
    };
    setLogs(prev => [newLog, ...prev]);

    // Custom success message in console log
    console.log(`Successfully revoked connected device session: ${name}`);
  };

  const handleExportLogs = () => {
    const headers = 'ID,User,Action,Object,Time,Level\n';
    const rows = logs.map(l => `${l.id},"${l.user}","${l.action}","${l.target}","${l.time}","${l.level}"`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `salis_security_audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    const handleNewAudit = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        const newLog = {
          id: String(Date.now()),
          user: customEvent.detail.user || 'System',
          action: customEvent.detail.action || 'Action Executed',
          target: customEvent.detail.target || 'N/A',
          time: 'Just now',
          level: customEvent.detail.level || 'Low'
        };
        setLogs(prev => [newLog, ...prev]);
      }
    };

    window.addEventListener('audit_log', handleNewAudit);
    return () => window.removeEventListener('audit_log', handleNewAudit);
  }, []);
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Security & Compliance</h1>
          <p className="text-sm text-gray-500">Manage enterprise access, encryption, and audit trails.</p>
        </div>
        <div className="bg-green-50 text-green-600 px-4 py-2 rounded-2xl text-xs font-bold flex items-center border border-green-100">
          <ShieldCheck size={16} className="mr-2" />
          SOC2 Type II Compliant
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex items-center space-x-4">
          <div className="p-4 bg-blue-50 text-blue-600 rounded-2xl"><Users size={24} /></div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Active Sessions</p>
            <p className="text-xl font-bold text-gray-900">12 Devices</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex items-center space-x-4">
          <div className="p-4 bg-purple-50 text-purple-600 rounded-2xl"><Lock size={24} /></div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">2FA Adoption</p>
            <p className="text-xl font-bold text-gray-900">92% Team</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm flex items-center space-x-4">
          <div className="p-4 bg-red-50 text-red-600 rounded-2xl"><AlertCircle size={24} /></div>
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Failed Logins</p>
            <p className="text-xl font-bold text-gray-900">0 Today</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#0a0f1a] rounded-[2.5rem] border border-gray-800 shadow-xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Terminal size={18} className="text-blue-400" />
                <h3 className="text-white font-bold font-montserrat">System Audit Trail</h3>
              </div>
              <button 
                onClick={handleExportLogs}
                className="text-[10px] font-bold text-blue-400 uppercase hover:text-white transition-colors cursor-pointer"
              >
                Export Logs
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                    <th className="px-8 py-4">User</th>
                    <th className="px-8 py-4">Action</th>
                    <th className="px-8 py-4">Object</th>
                    <th className="px-8 py-4">Risk</th>
                    <th className="px-8 py-4 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-900/50 transition-colors group">
                      <td className="px-8 py-4">
                        <span className="text-sm font-bold text-gray-300">{log.user}</span>
                      </td>
                      <td className="px-8 py-4 text-sm text-gray-400">{log.action}</td>
                      <td className="px-8 py-4 text-xs font-mono text-blue-400">{log.target}</td>
                      <td className="px-8 py-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          log.level === 'High' ? 'bg-red-900/30 text-red-400' :
                          log.level === 'Medium' ? 'bg-orange-900/30 text-orange-400' : 'bg-green-900/30 text-green-400'
                        }`}>
                          {log.level}
                        </span>
                      </td>
                      <td className="px-8 py-4 text-right text-xs text-gray-500">{log.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
            <h3 className="font-bold text-gray-900 mb-6 font-montserrat flex items-center">
              <Smartphone size={18} className="mr-2 text-blue-600" />
              Connected Devices
            </h3>
            <div className="space-y-6">
              {devices.map((dev) => (
                <div key={dev.id} className="flex items-center justify-between group">
                  <div className="flex items-center space-x-4 border-none">
                    <div className="p-3 bg-gray-50 text-gray-400 rounded-xl group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                      {dev.deviceIcon === 'phone' ? <Smartphone size={16} /> : <Laptop size={16} />}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900">{dev.name}</p>
                      <p className="text-[10px] text-gray-400 uppercase font-bold">{dev.location} • {dev.last}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleRevokeDevice(dev.id, dev.name)}
                    className="text-xs font-bold text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              ))}
              {devices.length === 0 && (
                <p className="text-xs text-center text-gray-400 py-4 italic">No other active device sessions connected.</p>
              )}
            </div>
            <button 
              onClick={handleExportLogs}
              className="w-full mt-8 py-3 bg-gray-50 text-gray-600 border border-gray-100 rounded-2xl text-xs font-bold hover:bg-gray-100 transition-all cursor-pointer"
            >
              Security Audit Report
            </button>
          </div>

          <div className="bg-blue-600 p-8 rounded-[2.5rem] text-white shadow-xl">
             <div className="flex items-start justify-between mb-4">
                <Eye size={24} className="text-blue-200" />
                <div className="h-6 w-11 bg-white/20 rounded-full relative flex items-center px-1">
                   <div className="h-4 w-4 bg-white rounded-full absolute right-1 shadow-sm"></div>
                </div>
             </div>
             <h4 className="font-bold text-lg mb-1">Stealth Mode</h4>
             <p className="text-xs text-blue-100 leading-relaxed mb-6">
               Hide sensitive financial data from technician views during operation.
             </p>
             <div className="flex items-center text-[10px] font-bold text-blue-200 uppercase tracking-widest">
               Status: Enabled
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};
