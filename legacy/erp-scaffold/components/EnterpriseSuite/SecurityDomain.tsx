import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  MapPin, 
  Database, 
  Printer, 
  Activity, 
  Check, 
  Lock, 
  RefreshCw, 
  AlertCircle, 
  FileCheck, 
  Play, 
  Loader2,
  Fingerprint,
  Key as KeyIcon,
  Cpu,
  History,
  Globe,
  ShieldAlert,
  Eye,
  Trash2
} from 'lucide-react';

const INITIAL_ROLES = [
  { id: 'admin', name: 'Administrator', permissions: { jobCards: true, invoices: true, inventory: true, backup: true } },
  { id: 'supervisor', name: 'Workshop Supervisor', permissions: { jobCards: true, invoices: true, inventory: true, backup: false } },
  { id: 'clerk', name: 'Spare Parts Clerk', permissions: { jobCards: false, invoices: false, inventory: true, backup: false } },
  { id: 'accountant', name: 'Accountant', permissions: { jobCards: false, invoices: true, inventory: false, backup: false } },
  { id: 'mechanic', name: 'Mechanic', permissions: { jobCards: true, invoices: false, inventory: false, backup: false } }
];

const INITIAL_INTEGRATIONS = [
  { name: 'ZATCA Fatoora REST API', status: 'Healthy', latency: '42ms', uptime: '99.98%' },
  { name: 'Mobily SMS Gateway', status: 'Healthy', latency: '12ms', uptime: '99.94%' },
  { name: 'SAB/Al Rajhi Bank Sync Gateway', status: 'Healthy', latency: '85ms', uptime: '99.85%' },
  { name: 'SendGrid Dispatch Hub', status: 'Healthy', latency: '18ms', uptime: '99.99%' }
];

export const SecurityDomain: React.FC = () => {
  // 21. RBAC Security Matrix state
  const [roles, setRoles] = useState(INITIAL_ROLES);
  const [rbacToast, setRbacToast] = useState('');

  // 22. Strict Single Session state
  const [sessionUser, setSessionUser] = useState('Khaled Al-Harbi (Lead Mechanic)');
  const [sessionsCount, setSessionsCount] = useState(3);
  const [sessionRevokeLog, setSessionRevokeLog] = useState<string | null>(null);

  // 23. Database Backup vault state
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupPct, setBackupPct] = useState(0);
  const [lastBackup, setLastBackup] = useState<any | null>(null);

  // 24. Peripheral Printer state
  const [printerStatus, setPrinterStatus] = useState('Disconnected');
  const [isScanningPrinters, setIsScanningPrinters] = useState(false);
  const [printedLabel, setPrintedLabel] = useState<any | null>(null);

  // 25. Unified API Gateway state
  const [integrations, setIntegrations] = useState(INITIAL_INTEGRATIONS);
  const [isPinging, setIsPinging] = useState(false);

  // FEATURE 41: FaceID/Biometric Simulation Hub State
  const [biometricStatus, setBiometricStatus] = useState<'Idle' | 'Scanning' | 'Success' | 'Failed'>('Idle');
  const [selectedBiometricUser, setSelectedBiometricUser] = useState('Adnan Al-Shehri (Lead Mechanic)');

  // FEATURE 42: Hardware Security Key (FIDO2) Enforcer State
  const [fidoKeyStatus, setFidoKeyStatus] = useState<'Not Connected' | 'Ready' | 'Registered' | 'Authenticated'>('Not Connected');
  const [fidoLogs, setFidoLogs] = useState<string[]>([
    'FIDO2 Core initialized.'
  ]);

  // FEATURE 43: Immutable Audit Log Vault State
  const [localAudits, setLocalAudits] = useState<any[]>([
    { id: 'LOG-40912', action: 'ZATCA Compliance XML Compiled', target: 'Invoice #INV-201', user: 'Finance Director', level: 'Info', timestamp: '17:31:02' },
    { id: 'LOG-40913', action: 'Authorized Spare Parts Access', target: 'Inventory Cage Lock B', user: 'Spare Parts Clerk', level: 'Info', timestamp: '17:34:44' },
    { id: 'LOG-40914', action: 'Database Hot Backup Created', target: 'Secure PostgreSQL Vault', user: 'Chief Security Officer', level: 'Warning', timestamp: '17:35:10' }
  ]);
  const [auditFilter, setAuditFilter] = useState<'ALL' | 'Info' | 'Warning' | 'Critical'>('ALL');

  // FEATURE 44: Automatic IP & Geolocational Threat Defender State
  const [isGeoShieldActive, setIsGeoShieldActive] = useState(true);
  const [blockedThreats, setBlockedThreats] = useState<any[]>([
    { ip: '185.220.101.42', location: 'Frankfurt, DE (Tor Exit)', reason: 'DDoS/Brute Force Attempt', timestamp: '10 mins ago' },
    { ip: '45.132.88.90', location: 'Shenzhen, CN', reason: 'SQL Injection Signature Detected', timestamp: '22 mins ago' }
  ]);

  // FEATURE 45: Encrypted DB Backup Key Dispenser State
  const [aesBackupKey, setAesBackupKey] = useState('');
  const [isGeneratingBackupKey, setIsGeneratingBackupKey] = useState(false);

  // FEATURE 43: Continuous listener for system-wide custom events
  useEffect(() => {
    const handleLogEvent = (e: CustomEvent) => {
      const details = e.detail;
      const newLog = {
        id: `LOG-${Math.floor(Math.random() * 90000) + 10000}`,
        action: details.action || 'System Action',
        target: details.target || 'General Object',
        user: details.user || 'System Bot',
        level: details.level || 'Info',
        timestamp: new Date().toLocaleTimeString()
      };
      setLocalAudits(prev => [newLog, ...prev]);
    };

    window.addEventListener('audit_log' as any, handleLogEvent);
    return () => window.removeEventListener('audit_log' as any, handleLogEvent);
  }, []);

  // FEATURE 41 Handlers
  const handleStartBiometricScan = () => {
    setBiometricStatus('Scanning');
    setTimeout(() => {
      setBiometricStatus('Success');
      // Dispatch audit event
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: {
          action: `Biometric Verification PASS`,
          target: selectedBiometricUser,
          user: 'Workshop Gate Keeper',
          level: 'Info'
        }
      }));
    }, 2000);
  };

  // FEATURE 42 Handlers
  const handleConnectFidoKey = () => {
    setFidoKeyStatus('Ready');
    setFidoLogs(prev => [
      `[${new Date().toLocaleTimeString()}] FIDO2 Key detected: WebAuthn USB Token.`,
      ...prev
    ]);
  };

  const handleAuthenticateFidoKey = () => {
    if (fidoKeyStatus === 'Not Connected') return;
    setFidoKeyStatus('Authenticated');
    setFidoLogs(prev => [
      `[${new Date().toLocaleTimeString()}] Cryptographic challenge signed by token.`,
      `[${new Date().toLocaleTimeString()}] MFA Authenticated Successfully: System unlocked.`,
      ...prev
    ]);
    // Dispatch audit event
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'FIDO2 Hardware Key Authenticated',
        target: 'System SuperUser Portal',
        user: 'Chief Security Officer',
        level: 'Critical'
      }
    }));
  };

  // FEATURE 45 Handlers
  const handleGenerateAESKey = () => {
    setIsGeneratingBackupKey(true);
    setTimeout(() => {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+';
      let key = 'AES256-SHA3-';
      for (let i = 0; i < 32; i++) {
        key += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      setAesBackupKey(key);
      setIsGeneratingBackupKey(false);
      // Dispatch audit event
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: {
          action: 'AES-256 Recovery Key Dispensed',
          target: 'Database Encryption Keyring',
          user: 'Chief Security Officer',
          level: 'Critical'
        }
      }));
    }, 1500);
  };

  // 21. RBAC toggle handler
  const handleTogglePermission = (roleId: string, permKey: 'jobCards' | 'invoices' | 'inventory' | 'backup') => {
    setRoles(prev => prev.map(r => {
      if (r.id === roleId) {
        return {
          ...r,
          permissions: {
            ...r.permissions,
            [permKey]: !r.permissions[permKey]
          }
        };
      }
      return r;
    }));
  };

  const handleEnforceRBAC = () => {
    setRbacToast('Roles & Permissions configuration successfully written to system security tables!');
    setTimeout(() => setRbacToast(''), 4000);

    // Audit Log RBAC
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'RBAC Access Policy Re-configured',
        target: 'System Authorization Core',
        user: 'Chief Security Officer',
        level: 'High'
      }
    }));
  };

  // 22. Session Revoke
  const handleRevokeSessions = () => {
    setSessionsCount(1);
    setSessionRevokeLog('Successfully severed 2 active parallel session sockets for Khaled Al-Harbi. Device locked.');
    setTimeout(() => setSessionRevokeLog(null), 6000);

    // Audit Log Session revoke
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Parallel Sockets Terminated via Session Enforcer',
        target: 'Khaled Al-Harbi Auth session',
        user: 'Admin Security Bot',
        level: 'Medium'
      }
    }));
  };

  // 23. DB Backup triggers
  const handleInitiateBackup = () => {
    setBackupLoading(true);
    setBackupPct(0);
    setLastBackup(null);

    const interval = setInterval(() => {
      setBackupPct(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setBackupLoading(false);
          const randHash = 'SHA256-' + Math.random().toString(16).substr(2, 8).toUpperCase() + 'A1F28CD';
          setLastBackup({
            date: new Date().toISOString().replace('T', ' ').substring(0, 19),
            hash: randHash,
            size: '142.4 MB',
            status: 'Stored Safely'
          });

          // Audit backup log
          window.dispatchEvent(new CustomEvent('audit_log', {
            detail: {
              action: 'Automated Hot Backup Completed',
              target: `Backup Block (${randHash})`,
              user: 'System Cron Daemon',
              level: 'Medium'
            }
          }));

          return 100;
        }
        return prev + 20;
      });
    }, 400);
  };

  // 24. Printer bridge simulator
  const handleScanPrinter = () => {
    setIsScanningPrinters(true);
    setPrinterStatus('Searching USB/Bluetooth ports...');
    setTimeout(() => {
      setIsScanningPrinters(false);
      setPrinterStatus('Connected (Zebra ZD420 Thermal Link)');
    }, 1500);
  };

  const handlePrintTestLabel = () => {
    setPrintedLabel({
      sku: 'BK-TOY-001',
      name: 'Premium Camry Brake Pads',
      bin: 'Zone A - Shelf 3',
      date: new Date().toLocaleDateString(),
      barcodeHash: 'EAN-3891048'
    });
  };

  // 25. Ping integrations
  const handlePingIntegrations = () => {
    setIsPinging(true);
    setTimeout(() => {
      setIsPinging(false);
      setIntegrations(prev => prev.map(i => {
        const randLatency = Math.floor(Math.random() * 40) + 10;
        return {
          ...i,
          latency: `${randLatency}ms`
        };
      }));
    }, 1200);
  };

  return (
    <div className="space-y-12">
      {/* FEATURE 21: GRANULAR RBAC MATRIX */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 21</span>
              <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Granular RBAC Security Matrices</h3>
              <p className="text-xs text-gray-500 mt-1">Configure role-based access control models immediately dictating screen authorizations.</p>
            </div>
            <button 
              onClick={handleEnforceRBAC}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-blue-100 transition-all cursor-pointer border-none"
            >
              Enforce Active Permissions Matrix
            </button>
          </div>

          {rbacToast && (
            <div className="p-3 bg-green-50 border border-green-100 text-green-700 rounded-xl text-xs font-bold animate-in fade-in duration-150">
              {rbacToast}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3">Corporate Role</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Manage Job Cards</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Draft Invoices</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Edit Inventory</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Initiate Backups</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {roles.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50/20">
                    <td className="py-4 text-xs font-extrabold text-gray-900">{r.name}</td>
                    
                    <td className="py-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={r.permissions.jobCards}
                        onChange={() => handleTogglePermission(r.id, 'jobCards')}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" 
                      />
                    </td>
                    <td className="py-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={r.permissions.invoices}
                        onChange={() => handleTogglePermission(r.id, 'invoices')}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" 
                      />
                    </td>
                    <td className="py-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={r.permissions.inventory}
                        onChange={() => handleTogglePermission(r.id, 'inventory')}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" 
                      />
                    </td>
                    <td className="py-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={r.permissions.backup}
                        onChange={() => handleTogglePermission(r.id, 'backup')}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500" 
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FEATURE 22 & 23 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 22: SESSION ENFORCEMENT & LOCATION CHECKS */}
        <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 22</span>
                <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Strict Single-Session Enforcement</h3>
                <p className="text-xs text-gray-400 mt-1">Terminating secondary active socket sessions to secure core accounting.</p>
              </div>
              <Shield className="text-blue-400" size={24} />
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-[#0f172a] rounded-2xl border border-gray-800 text-xs space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 font-bold">Authenticated User:</span>
                  <span className="font-bold text-white">{sessionUser}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 font-bold">Network Location IP:</span>
                  <span className="font-mono text-blue-400 font-bold flex items-center gap-1">
                    <MapPin size={11} /> 176.44.82.12 (Riyadh, KSA)
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-500 font-bold">Total Active Connections:</span>
                  <span className={`px-2 py-0.5 font-bold rounded ${
                    sessionsCount > 1 ? 'bg-amber-500/20 text-amber-400' : 'bg-green-500/20 text-green-400'
                  }`}>
                    {sessionsCount} Sessions Detected
                  </span>
                </div>
              </div>

              {sessionRevokeLog && (
                <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-[10px] leading-normal text-green-400 font-medium animate-in slide-in-from-top-1 duration-150">
                  {sessionRevokeLog}
                </div>
              )}

              <button 
                onClick={handleRevokeSessions}
                disabled={sessionsCount === 1}
                className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer border-none"
              >
                <Lock size={13} />
                <span>Revoke All Parallel Sessions</span>
              </button>
            </div>
          </div>
        </div>

        {/* FEATURE 23: AUTOMATED DATABASE BACKUP VAULT */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 23</span>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Automated Database Backup Vault</h3>
              <p className="text-xs text-gray-500 mt-1">Initiates live hot backups of SQL transactional databases to cold buckets.</p>
            </div>

            <div className="space-y-4">
              {backupLoading ? (
                <div className="space-y-2 text-center py-6">
                  <Loader2 className="animate-spin text-blue-600 mx-auto" size={24} />
                  <p className="text-xs text-gray-500 font-extrabold uppercase tracking-widest animate-pulse">
                    Streaming PostgreSQL dump ({backupPct}%) ...
                  </p>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full transition-all duration-300" style={{ width: `${backupPct}%` }}></div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl text-center space-y-2">
                  <p className="text-xs text-gray-500 font-bold">Secure backup archives are signed using SHA-256 validation keys automatically.</p>
                  <button 
                    onClick={handleInitiateBackup}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 mx-auto cursor-pointer border-none shadow-md shadow-blue-150"
                  >
                    <Database size={13} />
                    <span>Initiate Hot Backup Vault Sync</span>
                  </button>
                </div>
              )}

              {lastBackup && (
                <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl text-xs space-y-1.5 animate-in slide-in-from-top-2 duration-200">
                  <div className="flex justify-between font-bold text-blue-950">
                    <span>Vault Block Backup Successful</span>
                    <span className="text-green-700 bg-green-100 px-2 py-0.5 rounded text-[10px] uppercase font-extrabold">{lastBackup.status}</span>
                  </div>
                  <p className="text-[10px] text-gray-500">Timestamp: {lastBackup.date} | Archive Size: {lastBackup.size}</p>
                  <p className="text-[9px] font-mono font-bold text-blue-700 bg-white p-1.5 rounded border border-blue-150 break-all select-all">
                    Verification Digest: {lastBackup.hash}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FEATURE 24 & 25 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 24: PERIPHERAL PRINTER BRIDGE */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 24</span>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Workshop Peripheral Printer Bridge</h3>
              <p className="text-xs text-gray-500 mt-1">Bypass browser barriers to print physical receipt barcodes directly from bays.</p>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100 text-xs">
                <div>
                  <p className="text-gray-400 font-bold uppercase text-[9px]">Hardware Link Status</p>
                  <p className="font-extrabold text-gray-900 mt-0.5">{printerStatus}</p>
                </div>
                <button 
                  onClick={handleScanPrinter}
                  disabled={isScanningPrinters}
                  className="px-4 py-2 bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1 border-none cursor-pointer"
                >
                  {isScanningPrinters ? <Loader2 size={12} className="animate-spin" /> : <Printer size={12} />}
                  <span>Scan for Hardware</span>
                </button>
              </div>

              {printerStatus.includes('Connected') && (
                <button 
                  onClick={handlePrintTestLabel}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold transition-all border-none cursor-pointer shadow-md shadow-blue-150"
                >
                  Print Test Thermal Ticket Barcode
                </button>
              )}

              {/* PRINTED THERMAL TICKET MOCKUP */}
              {printedLabel && (
                <div className="p-5 bg-white border-2 border-gray-300 rounded-xl space-y-4 max-w-[280px] mx-auto text-black font-sans shadow-lg shadow-gray-100 animate-in zoom-in-95 duration-200">
                  <div className="text-center border-b-2 border-dashed border-gray-400 pb-3">
                    <p className="text-[10px] font-black uppercase tracking-widest">Salis Auto Receipt</p>
                    <p className="text-[8px] text-gray-500">Riyadh Workshop Bay #1</p>
                  </div>
                  
                  <div className="text-[9px] space-y-1 font-bold">
                    <p className="flex justify-between"><span>Part SKU:</span> <span className="font-mono">{printedLabel.sku}</span></p>
                    <p className="flex justify-between"><span>Description:</span> <span>{printedLabel.name}</span></p>
                    <p className="flex justify-between"><span>Routing:</span> <span>{printedLabel.bin}</span></p>
                    <p className="flex justify-between"><span>Print Date:</span> <span>{printedLabel.date}</span></p>
                  </div>

                  <div className="flex flex-col items-center justify-center border-t-2 border-dashed border-gray-400 pt-3">
                    {/* Thermal Barcode representation */}
                    <div className="flex gap-0.5 h-6 bg-black px-4 py-0.5">
                      {[1,1,3,1,2,1,1,3,1,2,1,1,2,1,3,1,1,2].map((w, idx) => (
                        <div key={idx} className="bg-black" style={{ width: `${w}px` }}></div>
                      ))}
                    </div>
                    <span className="text-[8px] font-mono tracking-widest mt-1 font-bold">{printedLabel.barcodeHash}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FEATURE 25: UNIFIED API GATEWAY HEALTH */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 25</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Unified API Gateway Dashboard</h3>
                <p className="text-xs text-gray-500 mt-1">Live webhook health dashboard checking critical REST gateway lifespans.</p>
              </div>
              <button 
                onClick={handlePingIntegrations}
                disabled={isPinging}
                className="p-2 hover:bg-gray-100 text-blue-600 rounded-xl"
                title="Ping Integration Nodes"
              >
                <RefreshCw size={16} className={isPinging ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="space-y-3">
              {integrations.map((it, idx) => (
                <div key={idx} className="p-3.5 bg-gray-50 rounded-xl border border-gray-100 flex justify-between items-center text-xs">
                  <div className="space-y-0.5">
                    <p className="font-bold text-[#0a0f1a]">{it.name}</p>
                    <p className="text-[10px] text-gray-400">Gateway Uptime: {it.uptime}</p>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-0.5 bg-green-50 text-green-700 border border-green-100 rounded text-[9px] font-extrabold uppercase">
                      {it.status}
                    </span>
                    <p className="text-[10px] text-gray-500 font-mono mt-1 font-bold">{it.latency}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* TRACK D - FEATURES 41-45 CONTAINER */}
        <div className="lg:col-span-2 border-t border-dashed border-gray-200 pt-12 mt-12 space-y-12">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-blue-500/10 rounded-2xl text-blue-600">
              <Shield size={22} className="animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">Track D Extension</span>
              <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">Advanced Biometric & Audit Security</h2>
            </div>
          </div>

          {/* GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* FEATURE 41: BIOMETRIC SIMULATION HUB */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 41</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Biometric Verification Hub</h3>
                  <p className="text-xs text-gray-500 mt-1">Simulates high-security multi-factor authentication (FaceID/Fingerprint) for mechanics and managers before accessing bays.</p>
                </div>

                <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Select Technician Identity</label>
                    <select
                      value={selectedBiometricUser}
                      onChange={(e) => setSelectedBiometricUser(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="Adnan Al-Shehri (Lead Mechanic)">Adnan Al-Shehri (Lead Mechanic)</option>
                      <option value="Yousef Al-Kahlil (Inventory Supervisor)">Yousef Al-Kahlil (Inventory Supervisor)</option>
                      <option value="Khaled Al-Harbi (Lead Mechanic)">Khaled Al-Harbi (Lead Mechanic)</option>
                    </select>
                  </div>

                  <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 rounded-2xl bg-white space-y-4">
                    {biometricStatus === 'Scanning' ? (
                      <Fingerprint size={48} className="text-blue-500 animate-pulse" />
                    ) : biometricStatus === 'Success' ? (
                      <Fingerprint size={48} className="text-green-500" />
                    ) : (
                      <Fingerprint size={48} className="text-gray-300" />
                    )}

                    <div className="text-center">
                      <p className="text-xs font-bold text-gray-900">
                        {biometricStatus === 'Idle' && 'Biometric Sensor Standby'}
                        {biometricStatus === 'Scanning' && 'Analyzing biometric match...'}
                        {biometricStatus === 'Success' && 'Identity Verified (PASS)'}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">Threshold Score: {biometricStatus === 'Success' ? '99.8%' : 'N/A'}</p>
                    </div>

                    <button
                      type="button"
                      onClick={handleStartBiometricScan}
                      disabled={biometricStatus === 'Scanning'}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md cursor-pointer border-none"
                    >
                      Trigger Biometric Scan
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* FEATURE 42: HARDWARE SECURITY KEY (FIDO2) ENFORCER */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 42</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">FIDO2 Hardware Key Enforcer</h3>
                  <p className="text-xs text-gray-500 mt-1">Enforce physical USB security token verification (e.g. YubiKey) to authenticate emergency administrative changes.</p>
                </div>

                <div className="space-y-4">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleConnectFidoKey}
                      className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-extrabold text-xs rounded-xl border-none cursor-pointer"
                    >
                      Connect Hardware Key
                    </button>
                    <button
                      type="button"
                      onClick={handleAuthenticateFidoKey}
                      disabled={fidoKeyStatus === 'Not Connected' || fidoKeyStatus === 'Authenticated'}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl border-none cursor-pointer"
                    >
                      Sign Challenge
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-extrabold text-gray-900">Hardware Status</p>
                      <p className="text-[10px] text-gray-400">WebAuthn challenge session</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded text-[9px] font-extrabold uppercase border ${
                      fidoKeyStatus === 'Authenticated' ? 'bg-green-100 text-green-800 border-green-200' :
                      fidoKeyStatus === 'Ready' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                      'bg-gray-100 text-gray-600 border-gray-200'
                    }`}>
                      {fidoKeyStatus}
                    </span>
                  </div>

                  <div className="bg-[#0a0f1a] p-4 rounded-2xl border border-gray-800 text-[9px] font-mono text-white max-h-[120px] overflow-y-auto">
                    {fidoLogs.map((log, idx) => (
                      <p key={idx} className="mb-0.5 text-gray-300">{log}</p>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* FEATURE 43: IMMUTABLE AUDIT LOG VAULT */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between lg:col-span-2">
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 43</span>
                    <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Immutable Audit Log Vault</h3>
                    <p className="text-xs text-gray-500 mt-1">A secure, real-time scrolling stream listening to all subsystem events across the entire Salis Auto Suite.</p>
                  </div>

                  <div className="flex gap-1.5 bg-gray-50 p-1 rounded-xl border border-gray-200">
                    {['ALL', 'Info', 'Warning', 'Critical'].map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setAuditFilter(level as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border-none transition-all cursor-pointer ${
                          auditFilter === level ? 'bg-[#0a0f1a] text-white' : 'bg-transparent text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto border border-gray-100 rounded-2xl bg-white max-h-[260px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-150">
                        <th className="p-3 font-extrabold text-gray-500">Log ID</th>
                        <th className="p-3 font-extrabold text-gray-500">System Action</th>
                        <th className="p-3 font-extrabold text-gray-500">Target Resource</th>
                        <th className="p-3 font-extrabold text-gray-500">Audited Actor</th>
                        <th className="p-3 font-extrabold text-gray-500">Time</th>
                        <th className="p-3 font-extrabold text-gray-500 text-right">Severity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 font-medium">
                      {localAudits
                        .filter(log => auditFilter === 'ALL' || log.level === auditFilter)
                        .map((log) => (
                          <tr key={log.id} className="hover:bg-gray-50/50">
                            <td className="p-3 font-mono font-bold text-gray-400">{log.id}</td>
                            <td className="p-3 text-gray-900 font-extrabold">{log.action}</td>
                            <td className="p-3 text-gray-500 font-mono text-[11px]">{log.target}</td>
                            <td className="p-3 text-gray-700 font-bold">{log.user}</td>
                            <td className="p-3 text-gray-400 font-mono text-[10px]">{log.timestamp}</td>
                            <td className="p-3 text-right">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                log.level === 'Critical' ? 'bg-red-100 text-red-800' :
                                log.level === 'Warning' ? 'bg-amber-100 text-amber-800' :
                                'bg-green-100 text-green-800'
                              }`}>
                                {log.level}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* FEATURE 44: AUTOMATIC IP & GEOLOCATIONAL THREAT DEFENDER */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 44</span>
                    <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Geolocational Threat Defender</h3>
                    <p className="text-xs text-gray-500 mt-1">Automatic IP and locational boundary filtering. Blocks API request sequences from non-GCC regions or VPN endpoints.</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsGeoShieldActive(!isGeoShieldActive)}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isGeoShieldActive ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    <Globe size={18} />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-xs p-3 bg-gray-50 rounded-xl">
                    <span className="font-bold text-gray-700">GCC-Only Restriction Rule:</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      isGeoShieldActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {isGeoShieldActive ? 'ACTIVE (BLOCKING)' : 'BYPASSED'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider block">Blocked Intrusions (GCC Sandbox)</span>
                    {blockedThreats.map((threat, idx) => (
                      <div key={idx} className="p-3 bg-red-50/40 border border-red-100 rounded-xl flex justify-between items-center text-xs">
                        <div>
                          <p className="font-mono font-bold text-red-950">{threat.ip}</p>
                          <p className="text-[9px] text-gray-500">{threat.location} | {threat.reason}</p>
                        </div>
                        <span className="text-[9px] font-mono text-gray-400">{threat.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* FEATURE 45: ENCRYPTED DB BACKUP KEY DISPENSER */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 45</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">AES-256 DB Backup Key Dispenser</h3>
                  <p className="text-xs text-gray-500 mt-1">Generates unique, temporary 256-bit AES recovery keys to decrypt cold backup database volumes in emergency restore events.</p>
                </div>

                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleGenerateAESKey}
                    disabled={isGeneratingBackupKey}
                    className="w-full py-3.5 bg-[#0a0f1a] hover:bg-gray-800 text-white font-extrabold text-xs rounded-xl border-none transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Cpu size={14} className={isGeneratingBackupKey ? 'animate-spin' : ''} />
                    <span>{isGeneratingBackupKey ? 'Generating 256-bit Keying Materials...' : 'Dispense Cryptographic Recovery Key'}</span>
                  </button>

                  {aesBackupKey && (
                    <div className="p-4 bg-[#0a0f1a] border border-gray-800 rounded-2xl space-y-2 animate-in zoom-in-95 duration-200">
                      <div className="flex justify-between items-center">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-blue-400">Recovery Key Payload</span>
                        <span className="text-[8px] font-bold text-red-400 uppercase">Emergency Only</span>
                      </div>
                      <p className="text-[10px] font-mono text-green-400 break-all bg-black p-2 rounded-lg border border-gray-900 select-all font-bold">
                        {aesBackupKey}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
