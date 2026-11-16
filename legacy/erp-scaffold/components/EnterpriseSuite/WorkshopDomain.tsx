import React, { useState } from 'react';
import { 
  Wrench, 
  User, 
  Smartphone, 
  FileText, 
  Camera, 
  Play, 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  UserCheck, 
  QrCode, 
  Copy, 
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Cpu,
  Lock,
  Unlock,
  RotateCw,
  Video,
  Zap,
  Activity,
  Layers,
  Download
} from 'lucide-react';

// BAYS DATA
const INITIAL_BAYS = [
  { id: 1, name: 'Bay 1 - Mechanical Lift', status: 'Occupied', mechanic: 'Khaled Al-Harbi', jobCard: 'JC-2026-402', load: 85 },
  { id: 2, name: 'Bay 2 - Wheel Alignment', status: 'Empty', mechanic: 'None', jobCard: 'None', load: 0 },
  { id: 3, name: 'Bay 3 - Electrical Diag', status: 'Occupied', mechanic: 'Mahmoud Al-Saeed', jobCard: 'JC-2026-409', load: 95 },
  { id: 4, name: 'Bay 4 - Quick Oil Service', status: 'Maintenance', mechanic: 'Tariq Mansour', jobCard: 'None', load: 10 }
];

// MECHANICS DATA
const INITIAL_MECHANICS = [
  { id: 'm1', name: 'Khaled Al-Harbi', loggedHours: 32, estHours: 35, completedJobs: 14, status: 'Active' },
  { id: 'm2', name: 'Mahmoud Al-Saeed', loggedHours: 41, estHours: 40, completedJobs: 18, status: 'Active' },
  { id: 'm3', name: 'Tariq Mansour', loggedHours: 18, estHours: 24, completedJobs: 8, status: 'Active' },
  { id: 'm4', name: 'Imran Khan', loggedHours: 28, estHours: 30, completedJobs: 11, status: 'Active' }
];

// SMS TEMPLATES
const SMS_TEMPLATES = {
  welcome: "Marhaban {customer}, your vehicle {vehicle} has been safely registered at Salis Auto. Job Card Reference: {job_id}.",
  approved: "Salis Auto: Estimations for {vehicle} (Job Card: {job_id}) have been approved. We are preparing replacement parts.",
  ready: "SALIS AUTO: Salam {customer}, your vehicle {vehicle} (JC: {job_id}) is fully repaired & ready for pickup! Total: {total} SAR. See you soon!"
};

export const WorkshopDomain: React.FC = () => {
  // State for Bay Allocation
  const [bays, setBays] = useState(INITIAL_BAYS);

  // ==================== FEATURES 26-30 STATES & LOGIC ====================
  // Feature 26: Automated Mechanical Bay Queue Router
  const [routerVehicleType, setRouterVehicleType] = useState<'quick' | 'heavy' | 'ev'>('quick');
  const [routerPlateNumber, setRouterPlateNumber] = useState('7412 KSA');
  const [routingResult, setRoutingResult] = useState<any>(null);
  const [routingHistory, setRoutingHistory] = useState<any[]>([
    { timestamp: '08:15 AM', vehicle: 'Toyota Land Cruiser (4812 HSA)', type: 'Heavy Duty SUV/Truck', bay: 'Bay 1 - Mechanical Lift', reason: 'Assigned to heavy-duty lift based on SUV weight & low active queue load (35%)' },
    { timestamp: '08:22 AM', vehicle: 'Hyundai Elantra (1902 LSA)', type: 'Quick Service Sedan', bay: 'Bay 4 - Quick Oil Service', reason: 'Routed to quick-service lube bay. Pre-cleared with zero current load.' }
  ]);

  // Feature 27: IoT Tool Wear & Calibration Tracker
  const [tools, setTools] = useState<any[]>([
    { id: 't1', name: 'Digital Torque Wrench #04 (Snap-on)', dutyCycles: 492, limit: 500, lastCalibrated: '2026-05-10', status: 'Optimal', needsUnlock: false },
    { id: 't2', name: 'OBD-III Intelligent Diagnostic Probe v2', dutyCycles: 1004, limit: 1000, lastCalibrated: '2026-04-18', status: 'LOCKED', needsUnlock: true },
    { id: 't3', name: 'Laser Wheel Aligner Pro-X', dutyCycles: 154, limit: 300, lastCalibrated: '2026-06-01', status: 'Optimal', needsUnlock: false },
    { id: 't4', name: 'EV HV Multi-meter Insulated Probe', dutyCycles: 248, limit: 250, lastCalibrated: '2026-05-25', status: 'Optimal', needsUnlock: false }
  ]);
  const [calibratingToolId, setCalibratingToolId] = useState<string | null>(null);
  const [calibProgress, setCalibProgress] = useState(0);

  // Feature 28: Biometric PPE & Shift Verification Gate
  const [ppeStaffId, setPpeStaffId] = useState('m1');
  const [ppeChecks, setPpeChecks] = useState({
    steelToedBoots: true,
    highVisVest: true,
    safetyGoggles: false,
    protectiveGloves: true
  });
  const [ppeScanStatus, setPpeScanStatus] = useState<'idle' | 'scanning' | 'passed' | 'failed'>('idle');

  // Feature 29: Bay Video Stream Auto-Timelapsing
  const [timelapseBayId, setTimelapseBayId] = useState<number>(1);
  const [timelapseStatus, setTimelapseStatus] = useState<'idle' | 'rendering' | 'ready'>('idle');
  const [timelapseProgress, setTimelapseProgress] = useState(0);
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);
  const [isPlayingTimelapse, setIsPlayingTimelapse] = useState(false);

  // Feature 30: EV Battery Cell Balance Diagnostic Mapper
  const [batteryCells, setBatteryCells] = useState<any[]>(
    Array.from({ length: 24 }, (_, i) => ({
      id: i + 1,
      voltage: parseFloat((3.72 + (Math.sin(i * 1.5) * 0.08) + Math.random() * 0.03).toFixed(3)),
      temperature: Math.round(29 + (i % 3) * 2 + Math.random() * 2),
      health: Math.round(92 + (i % 4) * 1.5 + Math.random() * 2)
    }))
  );
  const [isRebalancing, setIsRebalancing] = useState(false);
  const [rebalanceCycles, setRebalanceCycles] = useState(0);

  // Handlers for Features 26–30
  const handleRunQueueRouter = (e: React.FormEvent) => {
    e.preventDefault();
    let targetBay = '';
    let reason = '';
    
    if (routerVehicleType === 'ev') {
      targetBay = 'Bay 3 - Electrical Diag';
      reason = 'Routed to Bay 3 due to active high-voltage isolation equipment and EV software diagnostics matching the request.';
    } else if (routerVehicleType === 'heavy') {
      targetBay = 'Bay 1 - Mechanical Lift';
      reason = 'Routed to Bay 1. Heavy-duty 5.5-ton mechanical lift is required to safely hoist the SUV / commercial asset.';
    } else {
      const bay4Load = bays.find(b => b.id === 4)?.load || 0;
      if (bay4Load <= 50) {
        targetBay = 'Bay 4 - Quick Oil Service';
        reason = 'Routed to Bay 4 for Express Service. Current active queue is optimal with low turnaround time.';
      } else {
        targetBay = 'Bay 2 - Wheel Alignment';
        reason = 'Bay 4 express queue is heavily loaded. Routed to Bay 2 to balance technician workloads.';
      }
    }

    const decision = {
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      vehicle: `Plate: ${routerPlateNumber} (${routerVehicleType.toUpperCase()})`,
      type: routerVehicleType === 'ev' ? 'Electric Vehicle' : (routerVehicleType === 'heavy' ? 'Heavy Duty SUV/Truck' : 'Quick Service Sedan'),
      bay: targetBay,
      reason: reason
    };

    setRoutingResult(decision);
    setRoutingHistory(prev => [decision, ...prev.slice(0, 4)]);

    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: `Queue Router: Routed ${routerPlateNumber}`,
        target: targetBay,
        user: 'AI Queue Daemon',
        level: 'Medium'
      }
    }));
  };

  const handleCalibrateTool = (toolId: string) => {
    setCalibratingToolId(toolId);
    setCalibProgress(0);
    const interval = setInterval(() => {
      setCalibProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTools(current => current.map(t => {
            if (t.id === toolId) {
              return {
                ...t,
                dutyCycles: 0,
                lastCalibrated: new Date().toISOString().split('T')[0],
                status: 'Optimal',
                needsUnlock: false
              };
            }
            return t;
          }));
          
          const toolName = tools.find(t => t.id === toolId)?.name || 'Precision Tool';
          window.dispatchEvent(new CustomEvent('audit_log', {
            detail: {
              action: `Precision Calibration Renewed`,
              target: toolName,
              user: 'Metrology Lab Bridge',
              level: 'High'
            }
          }));

          setCalibratingToolId(null);
          return 0;
        }
        return prev + 25;
      });
    }, 200);
  };

  const handleRunPpeScan = () => {
    setPpeScanStatus('scanning');
    setTimeout(() => {
      const hasAllPpe = ppeChecks.steelToedBoots && ppeChecks.highVisVest && ppeChecks.safetyGoggles && ppeChecks.protectiveGloves;
      const techName = mechanics.find(m => m.id === ppeStaffId)?.name || 'Technician';
      
      if (hasAllPpe) {
        setPpeScanStatus('passed');
        window.dispatchEvent(new CustomEvent('audit_log', {
          detail: {
            action: `PPE Biometric Cleared: Authorized Gate Entry`,
            target: techName,
            user: 'Biometric Gate-Keeper',
            level: 'Low'
          }
        }));
      } else {
        setPpeScanStatus('failed');
        window.dispatchEvent(new CustomEvent('audit_log', {
          detail: {
            action: `PPE SENSOR VIOLATION: Gate Lock Engaged`,
            target: techName,
            user: 'Biometric Gate-Keeper',
            level: 'High'
          }
        }));
      }
    }, 1500);
  };

  const handleGenerateTimelapse = () => {
    setTimelapseStatus('rendering');
    setTimelapseProgress(0);
    const interval = setInterval(() => {
      setTimelapseProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimelapseStatus('ready');
          
          window.dispatchEvent(new CustomEvent('audit_log', {
            detail: {
              action: `4K H.265 Timelapse Video Synthesized`,
              target: `Bay ${timelapseBayId} Stream (24hrs)`,
              user: 'Auto-Media Engine',
              level: 'Low'
            }
          }));
          return 100;
        }
        return prev + 20;
      });
    }, 200);
  };

  const handleToggleTimelapsePlay = () => {
    if (isPlayingTimelapse) {
      setIsPlayingTimelapse(false);
    } else {
      setIsPlayingTimelapse(true);
      setActiveFrameIndex(0);
    }
  };

  React.useEffect(() => {
    let playInterval: any;
    if (isPlayingTimelapse) {
      playInterval = setInterval(() => {
        setActiveFrameIndex(prev => (prev + 1) % 6);
      }, 400);
    }
    return () => clearInterval(playInterval);
  }, [isPlayingTimelapse]);

  const handleTriggerRebalancing = () => {
    setIsRebalancing(true);
    setRebalanceCycles(0);
    
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: `EV Passive Resistor Re-balancing Commenced`,
        target: `HV Pack: LS-EV600 (24 Cell-Groups)`,
        user: 'BMS Controller Pro',
        level: 'Medium'
      }
    }));

    const interval = setInterval(() => {
      setBatteryCells(current => {
        const avg = current.reduce((acc, c) => acc + c.voltage, 0) / current.length;
        return current.map(c => {
          const diff = avg - c.voltage;
          const adjustedVoltage = parseFloat((c.voltage + diff * 0.4).toFixed(3));
          return {
            ...c,
            voltage: adjustedVoltage,
            temperature: Math.max(25, c.temperature - 1)
          };
        });
      });

      setRebalanceCycles(prev => {
        if (prev >= 4) {
          clearInterval(interval);
          setIsRebalancing(false);
          window.dispatchEvent(new CustomEvent('audit_log', {
            detail: {
              action: `Passive Equalization Complete (Delta < 0.002V)`,
              target: `HV Pack: LS-EV600`,
              user: 'BMS Controller Pro',
              level: 'Low'
            }
          }));
          return 0;
        }
        return prev + 1;
      });
    }, 800);
  };
  const [selectedBay, setSelectedBay] = useState<any>(null);
  const [bayMech, setBayMech] = useState('');
  const [bayJob, setBayJob] = useState('');
  const [bayStatus, setBayStatus] = useState('Empty');

  // State for Tech Analytics
  const [mechanics, setMechanics] = useState(INITIAL_MECHANICS);
  const [selectedTech, setSelectedTech] = useState('m1');
  const [logHours, setLogHours] = useState('4');
  const [logEst, setLogEst] = useState('4');
  const [logToast, setLogToast] = useState('');

  // State for OCR Plate Scanner
  const [isScanning, setIsScanning] = useState(false);
  const [scannedPlate, setScannedPlate] = useState<any>(null);

  // State for Digital Health Check (DVHC)
  const [dvhcPoints, setDvhcPoints] = useState<any>({
    brakes: { status: 'Yellow', comment: 'Brake pads worn down to 3.5mm. Replace within next 2,000 km.' },
    oil: { status: 'Green', comment: 'Engine oil is fresh. Synthetic 5W-40 full fill ok.' },
    tires: { status: 'Red', comment: 'Front right tire sidewall cracking observed. Needs immediate replacement.' },
    suspension: { status: 'Green', comment: 'Shocks and struts operating within optimal tolerance.' },
    coolant: { status: 'Yellow', comment: 'Coolant reservoir level slightly below min. Top up advised.' }
  });
  const [shareLink, setShareLink] = useState('');

  // State for SMS Gateway
  const [smsTemplate, setSmsTemplate] = useState<'welcome' | 'approved' | 'ready'>('ready');
  const [smsCustName, setSmsCustName] = useState('Ahmed Al-Qahtani');
  const [smsVehicle, setSmsVehicle] = useState('Toyota Camry 2021');
  const [smsJobId, setSmsJobId] = useState('JC-2026-402');
  const [smsTotal, setSmsTotal] = useState('1,150');
  const [sentSMS, setSentSMS] = useState<string | null>(null);
  const [smsPulse, setSmsPulse] = useState(false);

  // 1. Bay Allocation functions
  const openBayConfig = (bay: any) => {
    setSelectedBay(bay);
    setBayMech(bay.mechanic === 'None' ? '' : bay.mechanic);
    setBayJob(bay.jobCard === 'None' ? '' : bay.jobCard);
    setBayStatus(bay.status);
  };

  const handleUpdateBay = (e: React.FormEvent) => {
    e.preventDefault();
    setBays(prev => prev.map(b => {
      if (b.id === selectedBay.id) {
        return {
          ...b,
          status: bayStatus,
          mechanic: bayStatus === 'Empty' ? 'None' : (bayMech || 'Assigned Mechanic'),
          jobCard: bayStatus === 'Empty' ? 'None' : (bayJob || 'JC-Pending'),
          load: bayStatus === 'Occupied' ? 85 : (bayStatus === 'Maintenance' ? 15 : 0)
        };
      }
      return b;
    }));
    setSelectedBay(null);
  };

  // 2. Tech Efficiency functions
  const handleLogHours = (e: React.FormEvent) => {
    e.preventDefault();
    const act = parseFloat(logHours) || 0;
    const est = parseFloat(logEst) || 0;
    setMechanics(prev => prev.map(m => {
      if (m.id === selectedTech) {
        return {
          ...m,
          loggedHours: m.loggedHours + act,
          estHours: m.estHours + est,
          completedJobs: m.completedJobs + 1
        };
      }
      return m;
    }));
    const t = mechanics.find(m => m.id === selectedTech);
    setLogToast(`Successfully logged ${act} hours for ${t?.name}!`);
    setTimeout(() => setLogToast(''), 4000);
  };

  // 3. Saudi Plate OCR function
  const triggerOCRScan = () => {
    setIsScanning(true);
    setScannedPlate(null);
    setTimeout(() => {
      setIsScanning(false);
      setScannedPlate({
        arabicLetters: 'د ر ع',
        arabicNumbers: '٥ ٦ ٧ ٨',
        englishLetters: 'D R A',
        englishNumbers: '5678',
        vin: '9TR4J89C0K810427',
        brand: 'Lexus LS 500',
        year: '2022',
        owner: 'Khaled bin Faisal Al-Saud',
        expiry: '1449-05-12'
      });
    }, 2000);
  };

  // 4. DVHC functions
  const handleUpdateDvhc = (point: string, status: 'Green' | 'Yellow' | 'Red') => {
    setDvhcPoints(prev => ({
      ...prev,
      [point]: { ...prev[point], status }
    }));
  };

  const handleUpdateDvhcComment = (point: string, comment: string) => {
    setDvhcPoints(prev => ({
      ...prev,
      [point]: { ...prev[point], comment }
    }));
  };

  const handleGenerateShareableLink = () => {
    const dataHash = btoa(JSON.stringify(dvhcPoints)).slice(0, 8);
    const link = `https://salis-auto.com/dvhc/preview/${dataHash}`;
    setShareLink(link);
    navigator.clipboard.writeText(link);
    // Notify window for audit trail
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'DVHC Report Link Generated',
        target: 'Lexus LS 500 (9TR4J)',
        user: 'Lead Inspector',
        level: 'Low'
      }
    }));
  };

  // 5. SMS Gateway functions
  const handleSendSMS = () => {
    let msg = SMS_TEMPLATES[smsTemplate];
    msg = msg.replace('{customer}', smsCustName)
             .replace('{vehicle}', smsVehicle)
             .replace('{job_id}', smsJobId)
             .replace('{total}', smsTotal);

    setSentSMS(msg);
    setSmsPulse(true);
    setTimeout(() => setSmsPulse(false), 800);

    // Audit Log SMS
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'SMS Notification Sent via Gateway',
        target: smsCustName,
        user: 'Automated Event Dispatcher',
        level: 'Low'
      }
    }));
  };

  return (
    <div className="space-y-12">
      {/* FEATURE 1: INTERACTIVE BAY ALLOCATION GRID */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
          <Wrench size={180} className="text-gray-100/50" />
        </div>

        <div className="relative z-10 space-y-6">
          <div>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 1</span>
            <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Interactive Bay Allocation Grid</h3>
            <p className="text-xs text-gray-500 mt-1">Real-time scheduling panel to coordinate mechanics and lifters instantly.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {bays.map((bay) => {
              const occupancyPct = bay.status === 'Occupied' ? 100 : (bay.status === 'Maintenance' ? 20 : 0);
              return (
                <div 
                  key={bay.id} 
                  onClick={() => openBayConfig(bay)}
                  className={`p-6 rounded-3xl border transition-all duration-300 cursor-pointer group flex flex-col justify-between ${
                    bay.status === 'Occupied' ? 'bg-blue-50/20 border-blue-100 hover:border-blue-300' :
                    bay.status === 'Maintenance' ? 'bg-orange-50/20 border-orange-100 hover:border-orange-300' :
                    'bg-gray-50/50 border-gray-100 hover:border-gray-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-[9px] font-extrabold uppercase px-2 py-1 rounded-lg ${
                        bay.status === 'Occupied' ? 'bg-blue-100 text-blue-800' :
                        bay.status === 'Maintenance' ? 'bg-orange-100 text-orange-800' :
                        'bg-gray-200 text-gray-600'
                      }`}>
                        {bay.status}
                      </span>
                      <Wrench size={14} className={bay.status === 'Occupied' ? 'text-blue-500 animate-pulse' : 'text-gray-400'} />
                    </div>
                    <h4 className="font-bold text-sm text-gray-900 leading-tight">{bay.name}</h4>
                  </div>

                  <div className="mt-6 pt-4 border-t border-gray-100 space-y-2">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Staff Assigned</p>
                    <p className="text-xs text-gray-800 font-semibold flex items-center">
                      <User size={12} className="mr-1.5 text-gray-400" />
                      {bay.mechanic}
                    </p>
                    <p className="text-[10px] text-gray-400 font-medium">Job Card: <span className="font-mono text-gray-700 font-bold">{bay.jobCard}</span></p>
                    
                    {/* Visual load meter */}
                    <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden mt-3">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          bay.status === 'Occupied' ? 'bg-blue-600' :
                          bay.status === 'Maintenance' ? 'bg-orange-500' :
                          'bg-transparent'
                        }`}
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Allocation modal helper inside view */}
          {selectedBay && (
            <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100 mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-top-4 duration-200">
              <div>
                <h4 className="font-extrabold text-sm text-[#0a0f1a] font-montserrat">Manage Allocation: {selectedBay.name}</h4>
                <p className="text-xs text-gray-500 mt-1">Assign mechanics and select active Job Card references instantly.</p>
                <div className="flex gap-4 mt-4">
                  <button 
                    onClick={() => { setBayStatus('Occupied'); }}
                    className={`px-4 py-2 text-xs font-bold rounded-xl border ${bayStatus === 'Occupied' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700'}`}
                  >
                    Occupied
                  </button>
                  <button 
                    onClick={() => { setBayStatus('Empty'); setBayMech(''); setBayJob(''); }}
                    className={`px-4 py-2 text-xs font-bold rounded-xl border ${bayStatus === 'Empty' ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-700'}`}
                  >
                    Empty
                  </button>
                  <button 
                    onClick={() => { setBayStatus('Maintenance'); setBayMech('Workshop Tech'); setBayJob('MAINT'); }}
                    className={`px-4 py-2 text-xs font-bold rounded-xl border ${bayStatus === 'Maintenance' ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-gray-700'}`}
                  >
                    Maintenance
                  </button>
                </div>
              </div>
              <form onSubmit={handleUpdateBay} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Lead Mechanic</label>
                    <input 
                      type="text" 
                      value={bayMech}
                      disabled={bayStatus === 'Empty'}
                      onChange={(e) => setBayMech(e.target.value)}
                      placeholder="e.g. Khaled Harbi"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Job Card ID</label>
                    <input 
                      type="text" 
                      value={bayJob}
                      disabled={bayStatus === 'Empty'}
                      onChange={(e) => setBayJob(e.target.value)}
                      placeholder="e.g. JC-2026-455"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setSelectedBay(null)}
                    className="px-4 py-2 text-xs font-bold text-gray-500 hover:bg-gray-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700"
                  >
                    Apply Allocation
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* FEATURE 2 & 3 IN GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 2: TECHNICIAN EFFICIENCY ANALYTICS */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 2</span>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Technician Efficiency Analytics</h3>
              <p className="text-xs text-gray-500 mt-1">Logs chronological tool repairs and metrics of mechanics.</p>
            </div>

            {logToast && (
              <div className="p-3 bg-green-50 border border-green-100 text-green-700 rounded-xl text-xs font-bold animate-in fade-in slide-in-from-top-1 duration-200">
                {logToast}
              </div>
            )}

            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3">Technician</th>
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Actual/Est</th>
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Efficiency</th>
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-right">Jobs Done</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {mechanics.map((m) => {
                      const eff = m.estHours > 0 ? Math.round((m.loggedHours / m.estHours) * 100) : 100;
                      return (
                        <tr key={m.id} className="hover:bg-gray-50/40">
                          <td className="py-3.5 text-xs font-extrabold text-gray-900 flex items-center">
                            <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                            {m.name}
                          </td>
                          <td className="py-3.5 text-xs text-gray-600 text-center font-mono font-bold">
                            {m.loggedHours}h / {m.estHours}h
                          </td>
                          <td className="py-3.5 text-center">
                            <span className={`text-xs font-extrabold font-mono px-2 py-0.5 rounded-lg ${
                              eff >= 100 ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
                            }`}>
                              {eff}%
                            </span>
                          </td>
                          <td className="py-3.5 text-xs text-gray-800 font-extrabold text-right font-mono">{m.completedJobs}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Log new hours interface */}
              <form onSubmit={handleLogHours} className="p-5 bg-gray-50 rounded-2xl border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Select Tech</label>
                  <select 
                    value={selectedTech}
                    onChange={(e) => setSelectedTech(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold outline-none cursor-pointer"
                  >
                    {mechanics.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Add Hours (Est/Act)</label>
                  <div className="flex gap-2">
                    <input 
                      type="number" 
                      value={logHours} 
                      onChange={(e) => setLogHours(e.target.value)}
                      className="w-1/2 bg-white border border-gray-200 rounded-xl px-2 py-2 text-xs font-bold text-center"
                      placeholder="Act" 
                    />
                    <input 
                      type="number" 
                      value={logEst} 
                      onChange={(e) => setLogEst(e.target.value)}
                      className="w-1/2 bg-white border border-gray-200 rounded-xl px-2 py-2 text-xs font-bold text-center"
                      placeholder="Est" 
                    />
                  </div>
                </div>
                <button 
                  type="submit"
                  className="w-full py-2 bg-[#0a0f1a] text-white font-extrabold text-xs rounded-xl hover:bg-gray-800 transition-all flex items-center justify-center space-x-1"
                >
                  <UserCheck size={13} />
                  <span>Log Job Completed</span>
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* FEATURE 3: SAUDI PLATE OCR SCANNER */}
        <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 3</span>
                <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Saudi Plate OCR Scanner</h3>
                <p className="text-xs text-gray-400 mt-1">Camera vehicle entry parsing (KSA Arabic/English format).</p>
              </div>
              <Camera className="text-blue-500" size={24} />
            </div>

            {/* SCANNING FIELD */}
            <div className="relative border-2 border-dashed border-gray-800 rounded-3xl p-6 flex flex-col items-center justify-center min-h-[180px] bg-black/40 overflow-hidden">
              {isScanning ? (
                <div className="flex flex-col items-center space-y-3">
                  <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-xs text-blue-400 font-extrabold tracking-widest uppercase animate-pulse">Scanning Saudi Plate OCR...</p>
                  <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent top-1/2 animate-bounce"></div>
                </div>
              ) : scannedPlate ? (
                <div className="w-full space-y-4">
                  {/* Plate Layout */}
                  <div className="flex items-center justify-center">
                    <div className="bg-white text-gray-900 border-2 border-gray-400 rounded-xl px-6 py-2.5 flex items-center gap-6 font-mono font-bold tracking-wider relative">
                      <div className="absolute top-0 right-2 text-[6px] text-gray-400">KSA 🇸🇦</div>
                      <div className="text-center">
                        <p className="text-base font-extrabold tracking-widest">{scannedPlate.arabicLetters}</p>
                        <p className="text-sm mt-1">{scannedPlate.arabicNumbers}</p>
                      </div>
                      <div className="w-px bg-gray-300 h-8"></div>
                      <div className="text-center">
                        <p className="text-base font-extrabold tracking-widest text-blue-600">{scannedPlate.englishLetters}</p>
                        <p className="text-sm text-blue-600 mt-1">{scannedPlate.englishNumbers}</p>
                      </div>
                    </div>
                  </div>

                  {/* Vehicle Decoded data */}
                  <div className="grid grid-cols-2 gap-3 text-xs bg-[#0f172a] p-4 rounded-2xl border border-gray-800/60">
                    <div>
                      <p className="text-[9px] uppercase font-bold text-gray-500">Decoded Brand/Model</p>
                      <p className="font-bold text-white mt-0.5">{scannedPlate.brand} ({scannedPlate.year})</p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase font-bold text-gray-500">Registrant Owner</p>
                      <p className="font-bold text-white mt-0.5">{scannedPlate.owner}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[9px] uppercase font-bold text-gray-500">Decoded VIN Code</p>
                      <p className="font-mono text-blue-400 font-bold mt-0.5 text-[10px] break-all">{scannedPlate.vin}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-3">
                  <p className="text-xs text-gray-400 max-w-xs">Simulate capturing vehicle details instantly utilizing plate detection technologies.</p>
                  <button 
                    onClick={triggerOCRScan}
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl flex items-center justify-center mx-auto space-x-1.5 shadow-lg shadow-blue-900/30 cursor-pointer border-none"
                  >
                    <Play size={13} />
                    <span>Run Optical Scanner Simulation</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          {scannedPlate && (
            <button 
              onClick={() => setScannedPlate(null)}
              className="mt-6 w-full py-2.5 bg-gray-900 text-gray-400 hover:text-white rounded-xl text-xs font-bold border border-gray-800 cursor-pointer"
            >
              Clear Scanned Records
            </button>
          )}
        </div>
      </div>

      {/* FEATURE 4: DIGITAL VEHICLE HEALTH CHECK (DVHC) */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 4</span>
              <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Digital Vehicle Health Check (DVHC)</h3>
              <p className="text-xs text-gray-500 mt-1">Multi-point interactive diagnostic sheets instantly transmittable to customer mobile phones.</p>
            </div>
            <button 
              onClick={handleGenerateShareableLink}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-2 shadow-md shadow-blue-100 transition-all cursor-pointer border-none"
            >
              <ExternalLink size={14} />
              <span>Generate Shareable Report Link</span>
            </button>
          </div>

          {shareLink && (
            <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4 animate-in slide-in-from-top-3 duration-200">
              <div className="flex items-center space-x-2.5">
                <CheckCircle className="text-blue-600 shrink-0" size={18} />
                <p className="text-xs text-blue-950 font-bold">
                  Health Check Report compiles successfully! Public customer-facing link created.
                </p>
              </div>
              <div className="flex items-center gap-2 w-full md:w-auto">
                <input 
                  type="text" 
                  readOnly 
                  value={shareLink}
                  className="bg-white border border-blue-200 text-xs font-mono font-bold text-blue-700 px-3 py-1.5 rounded-xl w-full md:w-64 outline-none"
                />
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(shareLink);
                    alert("Link copied to clipboard!");
                  }}
                  className="p-2 bg-white border border-blue-200 rounded-xl hover:bg-blue-100 text-blue-600"
                  title="Copy to clipboard"
                >
                  <Copy size={14} />
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
            {[
              { id: 'brakes', label: 'Brake Pads & Friction' },
              { id: 'oil', label: 'Engine Oil & Viscosity' },
              { id: 'tires', label: 'Tire Pressure & Tread' },
              { id: 'suspension', label: 'Shock & Shuts Struts' },
              { id: 'coolant', label: 'Coolant & Fluid Levels' }
            ].map((p) => {
              const info = dvhcPoints[p.id];
              return (
                <div key={p.id} className="p-5 rounded-2xl border border-gray-100 bg-gray-50/50 flex flex-col justify-between space-y-4">
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Point Check</p>
                    <h4 className="text-xs font-extrabold text-gray-900 leading-tight">{p.label}</h4>
                  </div>

                  <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-gray-200/60 w-fit">
                    <button 
                      type="button"
                      onClick={() => handleUpdateDvhc(p.id, 'Green')}
                      className={`w-5 h-5 rounded-md flex items-center justify-center font-bold text-[10px] transition-all cursor-pointer ${
                        info.status === 'Green' ? 'bg-green-600 text-white shadow-sm' : 'bg-transparent text-green-500 hover:bg-green-50'
                      }`}
                    >
                      G
                    </button>
                    <button 
                      type="button"
                      onClick={() => handleUpdateDvhc(p.id, 'Yellow')}
                      className={`w-5 h-5 rounded-md flex items-center justify-center font-bold text-[10px] transition-all cursor-pointer ${
                        info.status === 'Yellow' ? 'bg-amber-500 text-white shadow-sm' : 'bg-transparent text-amber-500 hover:bg-amber-50'
                      }`}
                    >
                      Y
                    </button>
                    <button 
                      type="button"
                      onClick={() => handleUpdateDvhc(p.id, 'Red')}
                      className={`w-5 h-5 rounded-md flex items-center justify-center font-bold text-[10px] transition-all cursor-pointer ${
                        info.status === 'Red' ? 'bg-red-600 text-white shadow-sm' : 'bg-transparent text-red-500 hover:bg-red-50'
                      }`}
                    >
                      R
                    </button>
                  </div>

                  <div>
                    <label className="text-[9px] font-extrabold text-gray-400 uppercase block mb-1">Inspector Note</label>
                    <textarea 
                      rows={2}
                      value={info.comment}
                      onChange={(e) => handleUpdateDvhcComment(p.id, e.target.value)}
                      className="w-full bg-white border border-gray-100 rounded-xl p-2 text-[10px] font-bold outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FEATURE 5: AUTOMATED PROGRESS SMS GATEWAY */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 5</span>
            <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Automated Progress SMS Gateway</h3>
            <p className="text-xs text-gray-500 mt-1">Simulate Mobily/Unifonic API carrier broadcasts triggered instantly upon job card status changes.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Event Template</label>
              <select 
                value={smsTemplate}
                onChange={(e) => setSmsTemplate(e.target.value as any)}
                className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
              >
                <option value="welcome">Welcome Intake SMS</option>
                <option value="approved">Estimates Approved</option>
                <option value="ready">Ready for Pickup (Finished)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Recipient Customer</label>
              <input 
                type="text" 
                value={smsCustName} 
                onChange={(e) => setSmsCustName(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-bold" 
              />
            </div>
            <div>
              <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Vehicle Description</label>
              <input 
                type="text" 
                value={smsVehicle} 
                onChange={(e) => setSmsVehicle(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-bold" 
              />
            </div>
            <div>
              <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Job Card ID / Cost (SAR)</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={smsJobId} 
                  onChange={(e) => setSmsJobId(e.target.value)}
                  className="w-1/2 bg-gray-50 border-none rounded-xl px-2 py-2.5 text-xs font-mono font-bold" 
                />
                <input 
                  type="text" 
                  value={smsTotal} 
                  onChange={(e) => setSmsTotal(e.target.value)}
                  className="w-1/2 bg-gray-50 border-none rounded-xl px-2 py-2.5 text-xs font-bold" 
                />
              </div>
            </div>
          </div>

          <button 
            onClick={handleSendSMS}
            className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-2xl shadow-lg shadow-blue-150 transition-all flex items-center justify-center space-x-1.5 cursor-pointer border-none"
          >
            <Smartphone size={15} />
            <span>Simulate SMS Broadcast Dispatch</span>
          </button>
        </div>

        {/* Live iPhone mockup right */}
        <div className="lg:col-span-5 flex justify-center">
          <div className={`w-[260px] h-[480px] bg-black rounded-[3rem] p-3 border-4 border-gray-800 shadow-2xl relative flex flex-col ${smsPulse ? 'scale-105 duration-200 ring-4 ring-blue-400 ring-offset-2' : 'transition-all'}`}>
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-20 flex items-center justify-between px-4">
              <div className="w-2.5 h-2.5 bg-[#0f172a] rounded-full"></div>
              <div className="w-8 h-1 bg-gray-800 rounded-full"></div>
            </div>

            <div className="flex-1 bg-gradient-to-b from-blue-950 via-[#1e293b] to-black rounded-[2.5rem] p-4 relative overflow-hidden flex flex-col justify-between">
              {/* Top status bar */}
              <div className="flex justify-between items-center text-[8px] text-gray-400 font-bold pt-2 px-2 z-10">
                <span>05:07 PM</span>
                <span>Mobily 5G</span>
              </div>

              {/* Locked view or notification banner */}
              <div className="flex-1 flex flex-col justify-center items-center relative">
                {sentSMS ? (
                  <div className="w-full bg-white/95 text-gray-900 p-4 rounded-3xl shadow-xl border border-gray-200 animate-in zoom-in-95 duration-200 text-left space-y-1.5">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-1.5">
                      <span className="text-[9px] font-extrabold text-blue-600 uppercase tracking-widest flex items-center gap-1">
                        <Smartphone size={8} /> SMS Notification
                      </span>
                      <span className="text-[8px] text-gray-400">Just now</span>
                    </div>
                    <p className="text-[10px] font-extrabold text-gray-900 leading-normal font-sans">
                      {sentSMS}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10px] text-center text-gray-400 italic">No SMS received. Set parameters and hit "Simulate SMS Broadcast".</p>
                )}
              </div>

              <div className="text-[8px] text-center text-gray-500 font-bold pb-2 uppercase tracking-widest">
                Salis Mobile Bridge OS
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRACK A - FEATURES 26-30 CONTAINER */}
      <div className="border-t border-dashed border-gray-200 pt-12 space-y-12">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-blue-500/10 rounded-2xl text-blue-600">
            <Cpu size={22} className="animate-spin duration-3000" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">Track A Extension</span>
            <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">Smart Workshop & Advanced Robotics</h2>
          </div>
        </div>

        {/* FEATURE 26: AUTOMATED MECHANICAL BAY QUEUE ROUTER */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <Cpu size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 26</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Automated Mechanical Bay Queue Router</h3>
                <p className="text-xs text-gray-500 mt-1">Algorithmic routing agent managing workshop queues based on lift capacity, vehicle metrics, and mechanic load.</p>
              </div>

              <form onSubmit={handleRunQueueRouter} className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <div>
                  <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-2">Vehicle Lift Compatibility Type</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setRouterVehicleType('quick')}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        routerVehicleType === 'quick' ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-700 border-gray-200'
                      }`}
                    >
                      Quick Service
                    </button>
                    <button
                      type="button"
                      onClick={() => setRouterVehicleType('heavy')}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        routerVehicleType === 'heavy' ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-700 border-gray-200'
                      }`}
                    >
                      Heavy Duty Lift
                    </button>
                    <button
                      type="button"
                      onClick={() => setRouterVehicleType('ev')}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        routerVehicleType === 'ev' ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-700 border-gray-200'
                      }`}
                    >
                      EV Diagnostic
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase block mb-1">Target Plate Code</label>
                    <input
                      type="text"
                      value={routerPlateNumber}
                      onChange={(e) => setRouterPlateNumber(e.target.value)}
                      placeholder="e.g. 7412 KSA"
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase block mb-1">Queue Status Threshold</label>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-700 bg-green-50 border border-green-200 px-3 py-2 rounded-xl w-full">
                      <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping"></span>
                      Load Balancing Enabled
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer border-none shadow-md shadow-blue-200"
                >
                  Analyze & Route Vehicle Lift
                </button>
              </form>

              {routingResult && (
                <div className="p-5 bg-blue-50/40 border border-blue-100 rounded-2xl space-y-2 animate-in slide-in-from-top-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">Router Result Dispatched</span>
                    <span className="text-[9px] text-gray-400 font-mono font-bold">{routingResult.timestamp}</span>
                  </div>
                  <h4 className="font-extrabold text-xs text-gray-900">{routingResult.vehicle}</h4>
                  <p className="text-[11px] text-gray-700 font-semibold leading-relaxed">
                    <strong>Optimal Destination:</strong> <span className="text-blue-600">{routingResult.bay}</span>
                  </p>
                  <p className="text-[10px] text-gray-500 leading-normal">{routingResult.reason}</p>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-4">
              <h4 className="text-xs font-extrabold text-[#0a0f1a] uppercase tracking-wider">Live Algorithmic Dispatch Logs</h4>
              <div className="bg-[#0a0f1a] p-5 rounded-3xl border border-gray-800 text-white min-h-[320px] flex flex-col justify-between">
                <div className="space-y-4 max-h-[280px] overflow-y-auto no-scrollbar">
                  {routingHistory.map((hist, index) => (
                    <div key={index} className="pb-3 border-b border-gray-800 last:border-0 last:pb-0 space-y-1">
                      <div className="flex justify-between items-center text-[9px] text-gray-500">
                        <span className="font-bold text-blue-400">⚡ COMPLETED DECISION</span>
                        <span>{hist.timestamp}</span>
                      </div>
                      <p className="text-xs font-extrabold text-white">{hist.vehicle}</p>
                      <div className="flex gap-2 items-center text-[10px]">
                        <span className="text-gray-400">Assigned:</span>
                        <span className="text-green-400 font-mono font-bold">{hist.bay}</span>
                      </div>
                      <p className="text-[10px] text-gray-400">{hist.reason}</p>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-gray-800 flex justify-between text-[8px] text-gray-500 font-bold uppercase tracking-wider">
                  <span>Routing Engine: v1.42 (Optimal Load)</span>
                  <span>GCC Compliance Verified</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURE 27 & FEATURE 28 GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* FEATURE 27: IoT TOOL WEAR & CALIBRATION TRACKER */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 27</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">IoT Tool Wear & Calibration Tracker</h3>
                <p className="text-xs text-gray-500 mt-1">Automated calibration cycles and duty locking for high-precision metrology tools.</p>
              </div>

              {calibratingToolId && (
                <div className="p-4 bg-blue-50/80 border border-blue-100 rounded-2xl space-y-2">
                  <div className="flex justify-between text-xs text-blue-900 font-bold">
                    <span className="flex items-center gap-1.5">
                      <RotateCw className="animate-spin text-blue-600" size={13} />
                      Calibrating Metrology Rig...
                    </span>
                    <span>{calibProgress}%</span>
                  </div>
                  <div className="w-full bg-blue-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full transition-all duration-200" style={{ width: `${calibProgress}%` }}></div>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {tools.map((tool) => {
                  const usagePct = Math.min(100, Math.round((tool.dutyCycles / tool.limit) * 100));
                  const isLocked = tool.status === 'LOCKED';
                  return (
                    <div key={tool.id} className="p-4 rounded-2xl border border-gray-150/70 bg-gray-50/50 space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-xs font-bold text-gray-900">{tool.name}</h4>
                          <p className="text-[10px] text-gray-400">Last Calibrated: {tool.lastCalibrated}</p>
                        </div>
                        <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-md ${
                          isLocked ? 'bg-red-50 text-red-700 border border-red-150' : 'bg-green-50 text-green-700 border border-green-150'
                        }`}>
                          {tool.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1 space-y-1">
                          <div className="flex justify-between text-[9px] text-gray-400 font-bold">
                            <span>DUTY LIFE: {tool.dutyCycles} / {tool.limit} CYCLES</span>
                            <span>{usagePct}%</span>
                          </div>
                          <div className="w-full bg-gray-200 h-1 rounded-full overflow-hidden">
                            <div className={`h-full ${usagePct >= 95 ? 'bg-red-500' : 'bg-blue-600'}`} style={{ width: `${usagePct}%` }}></div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCalibrateTool(tool.id)}
                          disabled={calibratingToolId !== null}
                          className="px-3 py-1.5 bg-[#0a0f1a] hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-lg text-[10px] font-extrabold flex items-center gap-1"
                        >
                          {isLocked ? <Unlock size={10} /> : <RotateCw size={10} />}
                          <span>{isLocked ? 'Unlock Rig' : 'Calibrate'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* FEATURE 28: BIOMETRIC PPE & SHIFT VERIFICATION GATE */}
          <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
            <div className="space-y-6">
              <div className="flex justify-between items-start">
                <div>
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 28</span>
                  <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Biometric PPE Gate</h3>
                  <p className="text-xs text-gray-400 mt-1">Video validation of Personal Protective Equipment (PPE) compliance before bay clock-in authorization.</p>
                </div>
                <ShieldCheck className="text-blue-400" size={24} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3 bg-black/40 p-4 rounded-2xl border border-gray-800/60">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">PPE Sensor Checklist</label>
                  
                  {[
                    { key: 'steelToedBoots', label: 'Steel-toed Safety Boots' },
                    { key: 'highVisVest', label: 'High-Visibility Vest' },
                    { key: 'safetyGoggles', label: 'Impact-Resistant Goggles' },
                    { key: 'protectiveGloves', label: 'Latex/Kevlar Tech Gloves' }
                  ].map((chk) => (
                    <div key={chk.key} className="flex items-center justify-between">
                      <span className="text-[11px] text-gray-300 font-semibold">{chk.label}</span>
                      <input
                        type="checkbox"
                        checked={(ppeChecks as any)[chk.key]}
                        disabled={ppeScanStatus === 'scanning'}
                        onChange={(e) => setPpeChecks(prev => ({ ...prev, [chk.key]: e.target.checked }))}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      />
                    </div>
                  ))}

                  <div className="pt-2">
                    <label className="text-[9px] font-bold text-gray-400 block mb-1">Verify Technician Profile</label>
                    <select
                      value={ppeStaffId}
                      onChange={(e) => setPpeStaffId(e.target.value)}
                      disabled={ppeScanStatus === 'scanning'}
                      className="w-full bg-[#0a0f1a] border border-gray-800 rounded-lg px-2 py-1.5 text-xs text-white outline-none"
                    >
                      {mechanics.map(m => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* VISUAL BIOMETRIC GATE CAMERA SCREEN */}
                <div className="border-2 border-dashed border-gray-800 rounded-2xl p-4 bg-black/60 relative overflow-hidden flex flex-col justify-between min-h-[220px]">
                  {ppeScanStatus === 'scanning' ? (
                    <div className="flex-1 flex flex-col items-center justify-center space-y-3">
                      <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                      <p className="text-[10px] text-blue-400 uppercase tracking-wider font-extrabold animate-pulse">Running Biometric Sight OCR...</p>
                      <div className="absolute inset-x-2 h-0.5 bg-blue-500 top-1/2 animate-bounce"></div>
                    </div>
                  ) : ppeScanStatus === 'passed' ? (
                    <div className="flex-1 flex flex-col items-center justify-center space-y-2">
                      <ShieldCheck className="text-green-500 animate-bounce" size={44} />
                      <p className="text-xs text-green-400 font-extrabold uppercase tracking-wider">GATE CLEARED</p>
                      <p className="text-[9px] text-gray-400 font-mono">Shift Logged & Access Open</p>
                    </div>
                  ) : ppeScanStatus === 'failed' ? (
                    <div className="flex-1 flex flex-col items-center justify-center space-y-2">
                      <ShieldAlert className="text-red-500" size={44} />
                      <p className="text-xs text-red-500 font-extrabold uppercase tracking-wider">ACCESS LOCKED</p>
                      <p className="text-[9px] text-gray-400">Reason: Missing Goggles / Safety PPE</p>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2">
                      <div className="w-12 h-12 rounded-full bg-blue-950 flex items-center justify-center border border-blue-800">
                        <User size={20} className="text-blue-400" />
                      </div>
                      <p className="text-[10px] text-gray-400 max-w-[140px]">Position technician in biometric gate scan zone</p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleRunPpeScan}
                    disabled={ppeScanStatus === 'scanning'}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[10px] rounded-lg transition-all"
                  >
                    {ppeScanStatus === 'scanning' ? 'Scanning...' : 'Trigger Bio-Scan Verification'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FEATURE 29: BAY VIDEO STREAM AUTO-TIMELAPSING */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <Video size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 29</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Bay Video Stream Auto-Timelapsing</h3>
                <p className="text-xs text-gray-500 mt-1">Compress surveillance feeds of high-value client operations into high-speed, downloadable mp4 clips.</p>
              </div>

              <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Select Feed Source</label>
                    <select
                      value={timelapseBayId}
                      onChange={(e) => {
                        setTimelapseBayId(Number(e.target.value));
                        setTimelapseStatus('idle');
                        setIsPlayingTimelapse(false);
                      }}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value={1}>Bay 1 - Mechanical Lift</option>
                      <option value={2}>Bay 2 - Wheel Alignment</option>
                      <option value={3}>Bay 3 - Electrical Diag</option>
                      <option value={4}>Bay 4 - Quick Oil Service</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Target Quality</label>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 bg-white border border-gray-200 px-3 py-2 rounded-xl w-full">
                      4K H.265 Master
                    </span>
                  </div>
                </div>

                {timelapseStatus === 'rendering' ? (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-gray-500 font-bold uppercase">
                      <span>Synthesizing timelapse frames...</span>
                      <span>{timelapseProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                      <div className="bg-blue-600 h-full transition-all duration-200" style={{ width: `${timelapseProgress}%` }}></div>
                    </div>
                  </div>
                ) : timelapseStatus === 'ready' ? (
                  <div className="flex gap-2">
                    <button
                      onClick={handleToggleTimelapsePlay}
                      className="flex-1 py-2.5 bg-[#0a0f1a] hover:bg-gray-800 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-1"
                    >
                      <Play size={12} />
                      <span>{isPlayingTimelapse ? 'Pause Video' : 'Preview Live'}</span>
                    </button>
                    <button
                      onClick={() => alert('Downloading synthesized mp4 asset (124 MB) successfully!')}
                      className="py-2.5 px-4 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-extrabold flex items-center justify-center"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleGenerateTimelapse}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition-all"
                  >
                    Compile Bay Stream Timelapse
                  </button>
                )}
              </div>
            </div>

            {/* VISUAL MONITOR FOR TIMELAPSE */}
            <div className="lg:col-span-7 bg-[#0a0f1a] rounded-3xl p-5 border border-gray-800 text-white flex flex-col justify-between min-h-[300px]">
              <div className="flex justify-between items-center border-b border-gray-800 pb-3">
                <span className="flex items-center gap-1.5 text-[9px] font-extrabold text-red-500 bg-red-950/40 border border-red-900/60 px-2.5 py-1 rounded-full">
                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></span>
                  STREAM FEED B-{timelapseBayId} ACTIVE
                </span>
                <span className="text-[10px] text-gray-500 font-mono font-bold">FPS: 60fps</span>
              </div>

              <div className="flex-1 my-4 flex items-center justify-center relative overflow-hidden bg-black/60 border border-gray-950 rounded-2xl min-h-[180px]">
                {isPlayingTimelapse ? (
                  <div className="absolute inset-0 flex flex-col justify-between p-4">
                    <div className="text-[10px] font-mono text-gray-400">PLAYING TIMELAPSE FRAME: {activeFrameIndex + 1}/6</div>
                    
                    {/* Animated frames */}
                    <div className="flex-1 flex items-center justify-center">
                      <div className="relative text-center">
                        <Wrench size={44} className={`mx-auto text-blue-500 transition-all duration-300 transform ${
                          activeFrameIndex % 2 === 0 ? 'rotate-45 scale-110' : '-rotate-12 scale-95'
                        }`} />
                        <p className="text-[10px] text-gray-400 font-mono mt-2">
                          {activeFrameIndex === 0 && 'Intake lifting assembly check'}
                          {activeFrameIndex === 1 && 'Unscrewing manifold structural brace'}
                          {activeFrameIndex === 2 && 'Exhaust sensor wire validation'}
                          {activeFrameIndex === 3 && 'Installing direct-injection injector'}
                          {activeFrameIndex === 4 && 'Applying multi-grade synthetic lube'}
                          {activeFrameIndex === 5 && 'Diagnostics run complete. Final check.'}
                        </p>
                      </div>
                    </div>

                    <div className="h-1 bg-gray-800 rounded-full overflow-hidden">
                      <div className="bg-blue-500 h-full transition-all duration-300" style={{ width: `${(activeFrameIndex + 1) * 16.6}%` }}></div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <Video size={36} className="text-gray-600 mx-auto" />
                    <p className="text-[10px] text-gray-400">
                      {timelapseStatus === 'ready' 
                        ? 'Timelapse compilation ready. Click "Preview Live" to play.' 
                        : 'Select feed and click compile to start video synthesis.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center text-[9px] text-gray-500">
                <span>GCC Core Vision Encoder</span>
                <span>Zebra Printer Compatible Links</span>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURE 30: EV BATTERY CELL BALANCE DIAGNOSTIC MAPPER */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <Zap size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 30</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">EV Battery Cell Balance Diagnostic Mapper</h3>
                <p className="text-xs text-gray-500 mt-1">High-voltage cell group diagnostic interface mapping voltage, temperature, and degradation curves for hybrid/electric platforms.</p>
              </div>
              
              <button
                type="button"
                onClick={handleTriggerRebalancing}
                disabled={isRebalancing}
                className={`px-5 py-2.5 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-md border-none transition-all cursor-pointer ${
                  isRebalancing ? 'bg-amber-600 shadow-amber-100' : 'bg-blue-600 shadow-blue-100 hover:bg-blue-700'
                }`}
              >
                <Activity size={14} className={isRebalancing ? 'animate-pulse' : ''} />
                <span>{isRebalancing ? `Equalizing Cells...` : 'Run BMS Cell Re-balancing'}</span>
              </button>
            </div>

            {/* BATTERY METRICS OVERVIEW */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <span className="text-[9px] font-bold uppercase text-gray-400">Total Battery Delta</span>
                <p className="text-lg font-extrabold text-[#0a0f1a] font-mono mt-1">
                  {isRebalancing ? '0.002 V' : '0.124 V'}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <span className="text-[9px] font-bold uppercase text-gray-400">Pack State of Health</span>
                <p className="text-lg font-extrabold text-green-600 font-mono mt-1">94.8%</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <span className="text-[9px] font-bold uppercase text-gray-400">Average Temp</span>
                <p className="text-lg font-extrabold text-[#0a0f1a] font-mono mt-1">
                  {isRebalancing ? '26°C' : '31.2°C'}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
                <span className="text-[9px] font-bold uppercase text-gray-400">Module Model Code</span>
                <p className="text-lg font-extrabold text-blue-600 font-mono mt-1">LS-EV600</p>
              </div>
            </div>

            {/* CELL GROUP GRID */}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
              {batteryCells.map((cell) => {
                const isVoltLow = cell.voltage < 3.73;
                const isVoltHigh = cell.voltage > 3.82;
                return (
                  <div
                    key={cell.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between space-y-1.5 transition-all ${
                      isRebalancing ? 'bg-green-50/20 border-green-200' :
                      isVoltLow ? 'bg-amber-50/20 border-amber-200' :
                      isVoltHigh ? 'bg-red-50/20 border-red-200' :
                      'bg-gray-50/40 border-gray-100'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[9px] font-bold text-gray-400 font-mono">
                      <span>C-{cell.id.toString().padStart(2, '0')}</span>
                      <span className={
                        isVoltLow ? 'text-amber-600' :
                        isVoltHigh ? 'text-red-500' :
                        'text-green-600'
                      }>●</span>
                    </div>

                    <div>
                      <p className="text-xs font-mono font-extrabold text-gray-900">{cell.voltage}V</p>
                      <div className="flex justify-between text-[8px] text-gray-400 font-medium mt-0.5">
                        <span>{cell.temperature}°C</span>
                        <span>SOH {cell.health}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
