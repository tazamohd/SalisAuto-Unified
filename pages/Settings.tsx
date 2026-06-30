import React, { useState } from 'react';
import { 
  Building, Shield, Bell, Database, Users, ChevronRight, Save, Globe, 
  Smartphone, Receipt, Plus, Trash2, Key, RefreshCw, Download, 
  Check, Lock, Mail, Phone, Clock, AlertCircle, FileText, Sliders
} from 'lucide-react';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: {
    invoicing: boolean;
    jobs: boolean;
    inventory: boolean;
    settings: boolean;
  };
  avatar: string;
}

export const Settings: React.FC = () => {
  const [activeTab, setActiveTab] = useState('garage');
  const [showSaveBanner, setShowSaveBanner] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Stateful Garage Profile variables
  const [garageName, setGarageName] = useState('SALIS AUTO ENTERPRISE');
  const [vatNo, setVatNo] = useState('300012345600003');
  const [address, setAddress] = useState('7241 King Fahd Rd, Riyadh 12214, Saudi Arabia');
  const [supportEmail, setSupportEmail] = useState('ops@salisauto.sa');
  const [emergencyPhone, setEmergencyPhone] = useState('+966 11 800 0000');

  // Stateful VAT and ZATCA settings
  const [fatooraConnected, setFatooraConnected] = useState(true);
  const [standardVat, setStandardVat] = useState(true);
  const [isRotatingCSID, setIsRotatingCSID] = useState(false);

  // Stateful Team Roles management
  const [team, setTeam] = useState<TeamMember[]>([
    { id: '1', name: 'Ahmed Al-Mansoori', email: 'ahmed@salisauto.sa', role: 'Admin', permissions: { invoicing: true, jobs: true, inventory: true, settings: true }, avatar: 'AA' },
    { id: '2', name: 'Khaled Salis', email: 'khaled@salisauto.sa', role: 'Technician', permissions: { invoicing: false, jobs: true, inventory: true, settings: false }, avatar: 'KS' },
    { id: '3', name: 'Anas Al-Dossary', email: 'accounting@salisauto.sa', role: 'Accountant', permissions: { invoicing: true, jobs: false, inventory: false, settings: true }, avatar: 'AD' },
  ]);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('Technician');
  const [showAddMemberForm, setShowAddMemberForm] = useState(false);

  // Security variables
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState('30m');
  const [ipWhitelists, setIpWhitelists] = useState<string[]>(['192.168.1.100', '10.0.0.42']);
  const [newIp, setNewIp] = useState('');

  // Alerts & Notification Templates
  const [triggers, setTriggers] = useState({
    jobCreatedSms: true,
    jobCompletedWhatsapp: true,
    lowStockEmail: true,
    dailyFinancialReport: false
  });
  const [smsTemplate, setSmsTemplate] = useState('Dear {customer}, your vehicle {make_model} is checked in. Track status here: salis.auto/track/{id}');
  const [wpTemplate, setWpTemplate] = useState('Hi {customer}! Great news. Your car is ready. Total due: {total_vat} SAR. Thank you for choosing SALIS AUTO.');

  // System parameters
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [logLevel, setLogLevel] = useState('INFO');
  const [systemLogs, setSystemLogs] = useState<string[]>([
    '2026-06-03 06:12:44 - [ZATCA] Cryptographic handshake completed successfully.',
    '2026-06-03 06:14:12 - [DB] Scheduled vacuum operation finished in 44ms.',
    '2026-06-03 06:22:19 - [SMS] Dispatched check-in code to register +966503928172.',
    '2026-06-03 06:28:50 - [AUTH] Token refreshed for Ahmed Al-Mansoori (IP: 95.82.4.19).'
  ]);

  const handleSaveChanges = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      setShowSaveBanner(true);
      setTimeout(() => setShowSaveBanner(false), 4000);
    }, 800);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName || !newMemberEmail) return;
    const initials = newMemberName.split(' ').map(s => s[0]).join('').substring(0, 2).toUpperCase() || 'TM';
    const newPrs = {
      id: Math.random().toString(),
      name: newMemberName,
      email: newMemberEmail,
      role: newMemberRole,
      permissions: {
        invoicing: newMemberRole === 'Admin' || newMemberRole === 'Accountant',
        jobs: newMemberRole !== 'Accountant',
        inventory: newMemberRole !== 'Accountant',
        settings: newMemberRole === 'Admin'
      },
      avatar: initials
    };
    setTeam(prev => [...prev, newPrs]);
    setNewMemberName('');
    setNewMemberEmail('');
    setNewMemberRole('Technician');
    setShowAddMemberForm(false);
  };

  const handleRemoveMember = (id: string) => {
    setTeam(prev => prev.filter(m => m.id !== id));
  };

  const togglePermission = (memberId: string, rule: 'invoicing' | 'jobs' | 'inventory' | 'settings') => {
    setTeam(prev => prev.map(m => {
      if (m.id === memberId) {
        return {
          ...m,
          permissions: {
            ...m.permissions,
            [rule]: !m.permissions[rule]
          }
        };
      }
      return m;
    }));
  };

  const handleAddIp = () => {
    if (!newIp) return;
    setIpWhitelists(prev => [...prev, newIp]);
    setNewIp('');
  };

  const handleRemoveIp = (ip: string) => {
    setIpWhitelists(prev => prev.filter(x => x !== ip));
  };

  const rotateCSID = () => {
    setIsRotatingCSID(true);
    setTimeout(() => {
      setIsRotatingCSID(false);
      setSystemLogs(prev => [
        `2026-06-03 23:25:01 - [ZATCA] Generated new CSID token set. Sequence refreshed.`,
        ...prev
      ]);
    }, 1500);
  };

  return (
    <div className="space-y-6">
      {/* Save Notification Banner */}
      {showSaveBanner && (
        <div id="settings-save-success-banner" className="fixed top-6 right-6 bg-green-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center space-x-3 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="p-1 bg-white/20 rounded-full">
            <Check size={18} />
          </div>
          <div>
            <p className="font-bold text-sm">Settings Synced Successfully</p>
            <p className="text-xs text-green-100">All local configs synchronized with central ERP cluster.</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">System Settings</h1>
          <p className="text-sm text-gray-500">Configure your SALIS AUTO ERP enterprise environment.</p>
        </div>
        <button 
          id="btn-save-settings"
          onClick={handleSaveChanges}
          disabled={isSaving}
          className="flex items-center px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-semibold hover:bg-blue-700 disabled:bg-blue-400 transition-all shadow-lg shadow-blue-100 cursor-pointer"
        >
          {isSaving ? (
            <>
              <RefreshCw size={16} className="mr-2 animate-spin" />
              Syncing...
            </>
          ) : (
            <>
              <Save size={18} className="mr-2" />
              Save Changes
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-2">
          {[
            { id: 'garage', label: 'Garage Profile', icon: <Building size={18} /> },
            { id: 'tax', label: 'VAT & ZATCA', icon: <Receipt size={18} /> },
            { id: 'users', label: 'Team Roles', icon: <Users size={18} /> },
            { id: 'security', label: 'Security & Access', icon: <Shield size={18} /> },
            { id: 'notifications', label: 'Alerts & SMS', icon: <Bell size={18} /> },
            { id: 'system', label: 'System Logs', icon: <Database size={18} /> },
          ].map(tab => (
            <button 
              id={`tab-cfg-${tab.id}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl transition-all ${
                activeTab === tab.id ? 'bg-[#0a0f1a] text-white shadow-xl' : 'text-gray-500 hover:bg-white hover:text-gray-900 border border-transparent hover:border-gray-100 shadow-none'
              }`}
            >
              <div className="flex items-center">
                <span className="mr-3">{tab.icon}</span>
                <span className="text-sm font-semibold">{tab.label}</span>
              </div>
              <ChevronRight size={14} className={activeTab === tab.id ? 'opacity-100' : 'opacity-0'} />
            </button>
          ))}
        </div>

        <div className="lg:col-span-3 bg-white rounded-3xl border border-gray-100 shadow-sm p-8 md:p-10">
          {activeTab === 'garage' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div>
                <h3 className="text-xl font-bold text-gray-900 font-montserrat mb-1">Garage Profile</h3>
                <p className="text-sm text-gray-500">Public identity and contact information.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Garage Name</label>
                  <input 
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                    value={garageName} 
                    onChange={(e) => setGarageName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">VAT Registration Number</label>
                  <input 
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                    value={vatNo} 
                    onChange={(e) => setVatNo(e.target.value)}
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Main Branch Address</label>
                  <input 
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                    value={address} 
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Support Email</label>
                  <input 
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                    value={supportEmail} 
                    onChange={(e) => setSupportEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Emergency Contact</label>
                  <input 
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500" 
                    value={emergencyPhone} 
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tax' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 font-montserrat mb-1">ZATCA e-Invoicing Compliance</h3>
                    <p className="text-sm text-gray-500">Configure Phase 2 Integration & XML generation.</p>
                  </div>
                  <div className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center transition-colors ${
                     fatooraConnected ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100'
                  }`}>
                     <Shield size={14} className="mr-2" />
                     {fatooraConnected ? 'Integration Connected' : 'Integration Offline'}
                  </div>
               </div>

               <div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-4">
                      <div className="p-3 bg-white rounded-2xl text-blue-600"><Smartphone size={24} /></div>
                      <div>
                        <h4 className="font-bold text-blue-900">CSID Onboarding</h4>
                        <p className="text-sm text-blue-700 mt-1">Your cryptographic stamp ID is active. Next certification rotation scheduled for December 2026.</p>
                      </div>
                    </div>
                    <button 
                      onClick={rotateCSID}
                      disabled={isRotatingCSID}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold rounded-xl flex items-center transition-colors cursor-pointer"
                    >
                      <RefreshCw size={12} className={`mr-1.5 ${isRotatingCSID ? 'animate-spin' : ''}`} />
                      {isRotatingCSID ? 'Rotating...' : 'Rotate Stamp'}
                    </button>
                  </div>
               </div>

               <div className="space-y-6">
                  <div 
                    onClick={() => setFatooraConnected(!fatooraConnected)}
                    className="flex items-center justify-between p-4 border rounded-2xl hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                     <div className="flex items-center space-x-4">
                        <div className="p-2 bg-gray-100 rounded-lg"><Globe size={18} /></div>
                        <div>
                           <p className="text-sm font-bold text-gray-900">Submit to Fatoora Portal</p>
                           <p className="text-xs text-gray-400">Automatic real-time cryptographic submission.</p>
                        </div>
                     </div>
                     <div className={`h-6 w-11 rounded-full relative flex items-center px-1 transition-colors ${
                       fatooraConnected ? 'bg-blue-600' : 'bg-gray-200'
                     }`}>
                        <div className={`h-4 w-4 bg-white rounded-full absolute transition-all ${
                          fatooraConnected ? 'right-1' : 'left-1'
                        }`}></div>
                     </div>
                  </div>

                  <div 
                    onClick={() => setStandardVat(!standardVat)}
                    className="flex items-center justify-between p-4 border rounded-2xl hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                     <div className="flex items-center space-x-4">
                        <div className="p-2 bg-gray-100 rounded-lg"><Receipt size={18} /></div>
                        <div>
                           <p className="text-sm font-bold text-gray-900">Standard VAT Rate (15%)</p>
                           <p className="text-xs text-gray-400">Apply standard Saudi VAT tariff to invoices.</p>
                        </div>
                     </div>
                     <div className={`h-6 w-11 rounded-full relative flex items-center px-1 transition-colors ${
                       standardVat ? 'bg-blue-600' : 'bg-gray-200'
                     }`}>
                        <div className={`h-4 w-4 bg-white rounded-full absolute transition-all ${
                          standardVat ? 'right-1' : 'left-1'
                        }`}></div>
                     </div>
                  </div>
               </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 font-montserrat mb-1">Team Roles & Permissions</h3>
                    <p className="text-sm text-gray-500">Manage access levels and toggle authorization boundaries.</p>
                  </div>
                  <button 
                    onClick={() => setShowAddMemberForm(!showAddMemberForm)}
                    className="px-4 py-2 bg-[#0a0f1a] hover:bg-gray-800 text-white rounded-xl text-xs font-bold flex items-center transition-all cursor-pointer"
                  >
                     <Plus size={14} className="mr-1.5" />
                     Add Member
                  </button>
               </div>

               {showAddMemberForm && (
                 <form onSubmit={handleAddMember} className="bg-gray-50 p-6 rounded-2xl border border-gray-100 space-y-4 animate-in slide-in-from-top-2 duration-200">
                   <h4 className="font-bold text-sm text-gray-900">Configure New Operator</h4>
                   <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                     <div className="space-y-1">
                       <label className="text-[10px] font-bold text-gray-400 uppercase">Full Name</label>
                       <input 
                         type="text" 
                         required
                         placeholder="e.g. Faisal Qazi"
                         className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                         value={newMemberName}
                         onChange={e => setNewMemberName(e.target.value)}
                       />
                     </div>
                     <div className="space-y-1">
                       <label className="text-[10px] font-bold text-gray-400 uppercase">Contact Email</label>
                       <input 
                         type="email" 
                         required
                         placeholder="faisal@salisauto.sa"
                         className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                         value={newMemberEmail}
                         onChange={e => setNewMemberEmail(e.target.value)}
                       />
                     </div>
                     <div className="space-y-1">
                       <label className="text-[10px] font-bold text-gray-400 uppercase">System Role</label>
                       <select 
                         className="w-full bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                         value={newMemberRole}
                         onChange={e => setNewMemberRole(e.target.value)}
                       >
                         <option value="Technician">Technician</option>
                         <option value="Accountant">Accountant</option>
                         <option value="Admin">Admin</option>
                         <option value="QC Inspector">QC Inspector</option>
                       </select>
                     </div>
                   </div>
                   <div className="flex justify-end space-x-2">
                     <button 
                       type="button" 
                       onClick={() => setShowAddMemberForm(false)}
                       className="px-3 py-1.5 text-gray-500 hover:text-gray-700 text-xs font-semibold"
                     >
                       Cancel
                     </button>
                     <button 
                       type="submit" 
                       className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                     >
                       Provision Access
                     </button>
                   </div>
                 </form>
               )}

               <div className="divide-y divide-gray-100">
                 {team.map((member) => (
                   <div key={member.id} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 group">
                     <div className="flex items-center space-x-4">
                       <div className="w-10 h-10 bg-[#0a0f1a] text-blue-400 font-bold text-sm flex items-center justify-center rounded-xl font-mono">
                         {member.avatar}
                       </div>
                       <div>
                         <div className="flex items-center space-x-2">
                           <h4 className="font-bold text-sm text-gray-900">{member.name}</h4>
                           <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full uppercase tracking-wider">
                             {member.role}
                           </span>
                         </div>
                         <p className="text-xs text-gray-400">{member.email}</p>
                       </div>
                     </div>

                     <div className="flex items-center space-x-6 flex-wrap gap-y-2">
                       <div className="flex items-center space-x-4">
                         {[
                           { key: 'invoicing', label: 'Billing' },
                           { key: 'jobs', label: 'JobCards' },
                           { key: 'inventory', label: 'Inventory' },
                           { key: 'settings', label: 'Settings' }
                         ].map((perm) => (
                           <div key={perm.key} className="flex items-center space-x-1.5">
                             <input 
                               type="checkbox"
                               id={`chk-${member.id}-${perm.key}`}
                               checked={member.permissions[perm.key as keyof typeof member.permissions]}
                               onChange={() => togglePermission(member.id, perm.key as any)}
                               className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5 cursor-pointer"
                             />
                             <label htmlFor={`chk-${member.id}-${perm.key}`} className="text-xs text-gray-500 font-medium cursor-pointer">
                               {perm.label}
                             </label>
                           </div>
                         ))}
                       </div>

                       <button 
                         onClick={() => handleRemoveMember(member.id)}
                         className="p-1.5 text-gray-300 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                         title="Revoke access"
                       >
                         <Trash2 size={15} />
                       </button>
                     </div>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div>
                 <h3 className="text-xl font-bold text-gray-900 font-montserrat mb-1">Security & Access Controls</h3>
                 <p className="text-sm text-gray-500">Fine-tune login safeguards, IP constraints, and encryption.</p>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-6">
                   <div className="p-5 border rounded-2xl flex items-start justify-between">
                     <div className="space-y-1">
                       <div className="flex items-center space-x-2">
                         <Lock size={16} className="text-blue-600 animate-pulse" />
                         <span className="font-bold text-sm text-gray-900">Enforce 2FA</span>
                       </div>
                       <p className="text-xs text-gray-400">Require mobile OTP authentication for all active staff profiles.</p>
                     </div>
                     <div 
                       onClick={() => setMfaEnabled(!mfaEnabled)}
                       className={`h-6 w-11 rounded-full relative flex items-center px-1 transition-colors cursor-pointer ${
                         mfaEnabled ? 'bg-blue-600' : 'bg-gray-200'
                       }`}
                     >
                       <div className={`h-4 w-4 bg-white rounded-full absolute transition-all ${
                         mfaEnabled ? 'right-1' : 'left-1'
                       }`}></div>
                     </div>
                   </div>

                   <div className="space-y-2">
                     <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Inactivity Auto-Logout</label>
                     <div className="grid grid-cols-4 gap-2">
                       {['15m', '30m', '1h', '2h'].map((time) => (
                         <button 
                           key={time}
                           type="button"
                           onClick={() => setSessionTimeout(time)}
                           className={`py-2 text-xs font-semibold rounded-xl border transition-all ${
                             sessionTimeout === time 
                               ? 'bg-[#0a0f1a] text-white border-[#0a0f1a] shadow-md' 
                               : 'bg-gray-50 text-gray-500 hover:bg-gray-100 border-gray-100'
                           }`}
                         >
                           {time}
                         </button>
                       ))}
                     </div>
                   </div>
                 </div>

                 <div className="space-y-4 p-6 bg-gray-50 rounded-3xl border border-gray-100">
                   <div className="flex items-center justify-between">
                     <div className="flex items-center space-x-1.5 text-gray-900 font-bold text-sm">
                       <Globe size={16} className="text-blue-600" />
                       <span>Terminal IP Whitelisting</span>
                     </div>
                     <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full">
                       Restricted Access
                     </span>
                   </div>
                   <p className="text-xs text-gray-500 leading-relaxed">
                     Only allow API/ERP dashboard connections originating from these authorized gateway IPs.
                   </p>

                   <div className="flex space-x-2">
                     <input 
                       type="text" 
                       placeholder="e.g. 197.34.82.11"
                       className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                       value={newIp}
                       onChange={e => setNewIp(e.target.value)}
                     />
                     <button
                       type="button"
                       onClick={handleAddIp}
                       className="p-2 bg-[#0a0f1a] hover:bg-gray-800 text-white rounded-xl text-xs font-bold"
                     >
                       <Plus size={14} />
                     </button>
                   </div>

                   <div className="space-y-1.5 max-h-32 overflow-y-auto no-scrollbar">
                     {ipWhitelists.map((ip) => (
                       <div key={ip} className="flex items-center justify-between p-2 bg-white rounded-lg border border-gray-100 text-xs font-mono">
                         <span className="text-gray-700">{ip}</span>
                         <button 
                           onClick={() => handleRemoveIp(ip)}
                           className="text-gray-400 hover:text-red-500 transition-colors"
                         >
                           <Trash2 size={13} />
                         </button>
                       </div>
                     ))}
                   </div>
                 </div>
               </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div>
                 <h3 className="text-xl font-bold text-gray-900 font-montserrat mb-1">Corporate Notifications & SMS</h3>
                 <p className="text-sm text-gray-500">Enable automation workflows and customize dynamic alert templates.</p>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-4">
                   <h4 className="font-bold text-xs text-gray-400 uppercase tracking-wider">SMS & WhatsApp Alerts</h4>
                   
                   {[
                     { id: 'jobCreatedSms', label: 'Job Order Confirmed (SMS)', desc: 'Sent when technician initiates diagnostic route.' },
                     { id: 'jobCompletedWhatsapp', label: 'Job Completed Notification (WhatsApp)', desc: 'Sent when QC signoff clears vehicle.' },
                     { id: 'lowStockEmail', label: 'Low Stock SKU Warning (Email)', desc: 'Sent to purchasing officer when stock drops.' },
                     { id: 'dailyFinancialReport', label: 'Daily Operations Sync (Email)', desc: 'Emailed to general partner at 21:00 Arabian Standard Time.' }
                   ].map((trig) => (
                     <div key={trig.id} className="p-4 border rounded-2xl flex items-start justify-between cursor-pointer hover:bg-gray-50 transition-all"
                          onClick={() => setTriggers(prev => ({ ...prev, [trig.id]: !prev[trig.id as keyof typeof triggers] }))}>
                       <div className="space-y-1 pr-4">
                         <p className="text-sm font-bold text-gray-900">{trig.label}</p>
                         <p className="text-xs text-gray-400">{trig.desc}</p>
                       </div>
                       <div className={`mt-0.5 h-5 w-9 rounded-full relative flex items-center px-0.5 transition-colors ${
                         triggers[trig.id as keyof typeof triggers] ? 'bg-blue-600' : 'bg-gray-200'
                       }`}>
                         <div className={`h-3.5 w-3.5 bg-white rounded-full absolute transition-all ${
                           triggers[trig.id as keyof typeof triggers] ? 'right-0.5' : 'left-0.5'
                         }`}></div>
                       </div>
                     </div>
                   ))}
                 </div>

                 <div className="space-y-5">
                   <h4 className="font-bold text-xs text-gray-400 uppercase tracking-wider">Active Messaging Templates</h4>
                   
                   <div className="space-y-3">
                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-gray-600 flex items-center">
                         <Smartphone size={13} className="mr-1 text-blue-600" />
                         Standard Diagnostic SMS Template
                       </label>
                       <textarea 
                         className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                         rows={3}
                         value={smsTemplate}
                         onChange={e => setSmsTemplate(e.target.value)}
                       />
                     </div>

                     <div className="space-y-1.5">
                       <label className="text-xs font-bold text-gray-600 flex items-center">
                         <Phone size={13} className="mr-1 text-green-600" />
                         Standard Ready WhatsApp Template
                       </label>
                       <textarea 
                         className="w-full bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                         rows={3}
                         value={wpTemplate}
                         onChange={e => setWpTemplate(e.target.value)}
                       />
                     </div>
                   </div>
                   <div className="p-4 bg-yellow-50/50 rounded-2xl border border-yellow-100 flex items-start space-x-2.5">
                     <AlertCircle size={16} className="text-yellow-600 mt-0.5 flex-shrink-0" />
                     <p className="text-[11px] text-yellow-800 leading-tight">
                       Variables inside brackets (e.g. <code>{'{customer}'}</code>, <code>{'{make_model}'}</code>) are dynamically populated by the real-time vehicle parsing pipeline.
                     </p>
                   </div>
                 </div>
               </div>
            </div>
          )}

          {activeTab === 'system' && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
               <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 font-montserrat mb-1">System Logs & Sync</h3>
                    <p className="text-sm text-gray-500">Monitor real-time event logs, cluster updates, and database snapshots.</p>
                  </div>
                  <button 
                    onClick={() => {
                      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ garageName, vatNo, address, supportEmail, emergencyPhone, team, ipWhitelists, triggers }));
                      const downloadAnchor = document.createElement('a');
                      downloadAnchor.setAttribute("href", dataStr);
                      downloadAnchor.setAttribute("download", "salis_erp_config_backup.json");
                      document.body.appendChild(downloadAnchor);
                      downloadAnchor.click();
                      downloadAnchor.remove();
                    }}
                    className="px-4 py-2 bg-[#0a0f1a] hover:bg-gray-800 text-white rounded-xl text-xs font-bold flex items-center transition-all cursor-pointer"
                  >
                     <Download size={14} className="mr-1.5" />
                     Download ERP Backup
                  </button>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <div className="p-5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center space-x-4">
                   <div className="p-3.5 bg-blue-50 text-blue-600 rounded-xl"><Database size={20} /></div>
                   <div>
                     <p className="text-[10px] font-bold text-gray-400 uppercase">Cloud Sync State</p>
                     <p className="text-sm font-bold text-gray-900">Synchronized</p>
                   </div>
                 </div>

                 <div className="p-5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center space-x-4">
                   <div className="p-3.5 bg-purple-50 text-purple-600 rounded-xl"><Sliders size={20} /></div>
                   <div>
                     <p className="text-[10px] font-bold text-gray-400 uppercase">Active Logging Level</p>
                     <div className="flex items-center space-x-1.5 mt-0.5">
                       <select 
                         value={logLevel} 
                         onChange={e => setLogLevel(e.target.value)}
                         className="text-xs font-bold text-purple-700 bg-transparent border-none outline-none focus:ring-0 p-0 cursor-pointer"
                       >
                         <option value="DEBUG">DEBUG</option>
                         <option value="INFO">INFO</option>
                         <option value="WARN">WARN</option>
                         <option value="ERROR">ERROR</option>
                       </select>
                     </div>
                   </div>
                 </div>

                 <div className="p-5 bg-gray-50 rounded-2xl border border-gray-100 flex items-center space-x-4">
                   <div className="p-3.5 bg-green-50 text-green-600 rounded-xl"><FileText size={20} /></div>
                   <div>
                     <p className="text-[10px] font-bold text-gray-400 uppercase">DB Allocations</p>
                     <p className="text-sm font-bold text-gray-900">4.2 GB of 100 GB</p>
                   </div>
                 </div>
               </div>

               <div className="bg-[#0a0f1a] rounded-3xl border border-gray-800 p-6 shadow-xl relative overflow-hidden">
                 <div className="flex items-center justify-between mb-4 border-b border-gray-800 pb-3">
                   <div className="flex items-center space-x-2">
                     <span className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></span>
                     <span className="font-mono text-xs text-gray-200 font-bold">Node Service Live Stream</span>
                   </div>
                   <button 
                     onClick={() => setSystemLogs([])}
                     className="text-[10px] font-bold text-gray-400 uppercase hover:text-white transition-colors cursor-pointer"
                   >
                     Clear Stream
                   </button>
                 </div>

                 <div className="font-mono text-[11px] text-gray-300 space-y-2 max-h-60 overflow-y-auto no-scrollbar">
                   {systemLogs.length === 0 ? (
                     <p className="text-gray-500 italic py-4">No events in the current frame buffer.</p>
                   ) : (
                     systemLogs.map((log, idx) => (
                       <p key={idx} className="leading-relaxed hover:bg-gray-900 px-2 py-0.5 rounded transition-all">
                         {log}
                       </p>
                     ))
                   )}
                 </div>
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
