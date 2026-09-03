import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  Wrench, 
  Package, 
  ShieldCheck, 
  ShieldAlert, 
  Search, 
  CheckCircle2, 
  Play, 
  Loader2, 
  Activity, 
  Cpu, 
  Layers, 
  Settings, 
  Flame, 
  ArrowRight,
  Database
} from 'lucide-react';

interface FeatureItem {
  id: number;
  name: string;
  shortName: string;
  desc: string;
  domain: 'Workshop' | 'Inventory' | 'Finance' | 'AI' | 'Security';
  action: string;
  detail: string;
  status: 'Ready to Simulate' | 'Deploying...' | 'Deployed & Validated (Active)';
}

const DOMAINS: Array<'Workshop' | 'Inventory' | 'Finance' | 'AI' | 'Security'> = [
  'Workshop', 'Inventory', 'Finance', 'AI', 'Security'
];

const INITIAL_FEATURES: FeatureItem[] = (() => {
  const list: FeatureItem[] = [];
  for (let i = 51; i <= 150; i++) {
    let domain: 'Workshop' | 'Inventory' | 'Finance' | 'AI' | 'Security' = 'Workshop';
    let name = '';
    let desc = '';
    let action = '';
    let detail = '';

    if (i >= 51 && i <= 70) {
      domain = 'Workshop';
      const names = [
        'Hydraulic Bay Oil Temperature Telemetry',
        'Zebra RFID Torque Wrench Calibration Link',
        'Pneumatic Line Pressure Drop Auto-Alarm',
        'GCC Heavy Chassis Laser Alignment Scanner',
        'Exhaust Gas Extraction Hood Auto-Sensing',
        'Oven-Bake Paint Cycle Ambient Humidity Regulator',
        'Cylinder Compression Digitized Waveform Mapper',
        'Spark Plug Torque Gap Electronic Validator',
        'Active Brake Lathe Resurfacing Runout Alert',
        'AC Refrigerant Recovery Eco-Purge Balancer',
        'Automated Bay Door Obstruction Sensor Enforcer',
        'Suspension Shaker Table Acoustic Frequency Profiler',
        'Crankshaft Pulley Harmonic Balancer Scan-Sync',
        'Engine Stand Dynamic Load Cell Indicator',
        'Under-Chassis LED Light Grid Proximity Switch',
        'Brake Bleeder Fluid Level Optical Safety Shutoff',
        'EV High Voltage Glove Integrity Tester Node',
        'Radiator Coolant Pressure Decay Auto-Logger',
        'Wheel Balancer Laser Weight Placement Guider',
        'Pistol-Grip Infrared Hub Bearing Temp Gun Link'
      ];
      name = names[(i - 51) % names.length];
      desc = `Real-time physical telemetry logging and threshold alerts for ${name.toLowerCase()} operations.`;
      action = `Measure active ${name.toLowerCase()} thresholds and calibrate sensors.`;
      detail = `Calibrating GCC mechanical parameters. Transmitting telemetry feed to centralized workshop supervisor board.`;
    } else if (i >= 71 && i <= 90) {
      domain = 'Inventory';
      const names = [
        'Barcode Scanner Zebra TC21 Cloud Mirror',
        'Automated Bin Quantity Ultrasonic Depth Sensor',
        'Cross-Docking Part Matching Priority Router',
        'Reorder Threshold Predictive Safety Buffer Calc',
        'Hazardous Battery Storage Temp Auto-Sentry',
        'OEM Parts Catalog Live API Price Indexer',
        'Multi-Warehouse Stock Redistribution Solver',
        'Scrap Part Metal Weight & Valuation Tracker',
        'Intelligent Core Charge Return Timer & Sentry',
        'Zebra RFID Sleeve Dispatch Gate Validator',
        'Supplier Lead-Time Historic Deviation Scraper',
        'Consumable Fastener Weight-Scale Bin Monitor',
        'Friction Brake Pad Thickness Batch Matcher',
        'Custom KSA Custom Clearance Documentation Ledger',
        'Special Tool Kit Multi-Bay Reservation Lock',
        'Aerosol Chemical Storage Ventilation Fan Relay',
        'Pre-Picked Kit Bin LED Guidance Indicator',
        'Obsolescent Stock Pricing Markdown Estimator',
        'Expedited Air-Freight Part Tracking Webhook',
        'Heavy Engine Pallet Crane Forklift Beacon'
      ];
      name = names[(i - 71) % names.length];
      desc = `Advanced logistics, barcode syncing, and RFID validation for ${name.toLowerCase()} protocols.`;
      action = `Scan active batch, compute ${name.toLowerCase()} offsets, and sync ledger.`;
      detail = `Verifying barcode indexes with regional distribution catalogs. Updating physical SKU allocation.`;
    } else if (i >= 91 && i <= 110) {
      domain = 'Finance';
      const names = [
        'ZATCA Phase 2 Cryptographic XML Tamper-Guard',
        'Saudi VAT Split-Payment Ledger Allocator',
        'Automated General Ledger Double-Entry Auditor',
        'Saudi National Bank API Direct Bank Feed Sync',
        'SAR Multi-Currency Currency Hedging Evaluator',
        'POS Receipt Thermal Printer Arabization Engine',
        'GCC Customs Duty Reimbursement Document Maker',
        'Corporate Fleet Credit Line Authorization Validator',
        'Real-time Invoice Revenue Accrual Matcher',
        'Employee Monthly Wage Protection System (WPS) Sync',
        'Riyadh Chamber of Commerce Certificate Formatter',
        'Fixed Asset Depreciation Schedule Matrix',
        'Saudi Post WASIL Address Geo-Invoice Matcher',
        'KSA Corporate Tax Zakat Provisioning Calculator',
        'Supplier Payment Terms Dynamic Discount Optimizer',
        'Automated Purchase Order Three-Way Invoice Matcher',
        'Workshop Bay Hourly Rentability Analysis Engine',
        'Saudi Riyal Micro-Payment Rounding Balancer',
        'Customer Cash Advance & Deposit Ledger Escrow',
        'Petty Cash Mobile Receipt Optical Character Scanner'
      ];
      name = names[(i - 91) % names.length];
      desc = `Financial integrity and ZATCA compliance validator for ${name.toLowerCase()} transactions.`;
      action = `Compile cryptos, validate local SAR VAT allocations, and sign JSON.`;
      detail = `Securing cryptographic hash chain. Publishing signed payload matching KSA Ministry regulations.`;
    } else if (i >= 111 && i <= 130) {
      domain = 'AI';
      const names = [
        'Gemini Live Fuel Injector Sound Wave Classifier',
        'Spark Plug Carbon Corrosion Deep Vision Scan',
        'Diagnostic Trouble Code (DTC) Semantic Searcher',
        'Predictive Battery Cell Impedance Thermal Modeler',
        'Exhaust Gas CO2 Stoichiometric Trim Optimizer',
        'Transmission Solenoid Waveform Neural Recognizer',
        'Dynamic Road-Test Cabin Decibel NVH Filter',
        'Saudi Plate OCR Character Pattern Refiner',
        'Chassis Fracture Micro-Cracking Sonic Scanner',
        'AC System Pressure Balance Predictive Leak Estimator',
        'Synthetic Master Mechanic Custom Multi-Agent Chat',
        'Tire Wear Pattern Alignment Defect Estimator',
        'Alternator Ripple Voltage Rectifier Fault Solver',
        'Radiator Flow Rate Heat Rejection Degradation Map',
        'Clutch Slippage Dynamic Friction Coefficient Estimator',
        'High-Voltage Inverter Phase Short Early Predictor',
        'Turbocharger Boost Pressure Flutter Neural Detector',
        'Suspension Strut Rebound Damping AI Evaluator',
        'EGR Valve Carbon Flow Restriction Neural Profiler',
        'Brake Caliper Thermal Hotspot Thermal Scan Overlay'
      ];
      name = names[(i - 111) % names.length];
      desc = `Advanced neural network diagnostics and Gemini intelligence for ${name.toLowerCase()}.`;
      action = `Query Gemini model core to generate ${name.toLowerCase()} predictions.`;
      detail = `Generating synthetic repair procedures. Grounding models against Saudi TSB repository.`;
    } else {
      domain = 'Security';
      const names = [
        'Multi-Bay Security Camera Proximity Fence',
        'Mechanic Biometric Face-Verification Login Node',
        'SQL Injection Mitigation Edge Query Sentry',
        'IP Geo-Fencing Enforcer for Remote Diagnostic Ports',
        'Encrypted Wi-Fi Scan-Tool Device MAC White-lister',
        'Mechanic PPE Helmet & Goggle Vision Sentry',
        'High-Voltage Bay Authorized RFID Access Gate',
        'Automatic Session Session Timeout Guard Dog',
        'Daily Encrypted Database Backup Cloud Vault Sync',
        'Diagnostic Tool API Rate Limiter Sentry',
        'ISO 27001 Compliance Workshop Audit Trail',
        'Physical Workshop Key Cabinet RFID Tracker',
        'Hazardous Material Oil Waste Dispenser Biometric Lock',
        'Remote ECU Programming Multi-Factor Authenticator',
        'Emergency Evacuation Siren & Bay Door Trigger',
        'Audit Log Modification Prevention Cryptographic Seal',
        'Intruder Detection Siren with Proximity Laser',
        'Customer Personal Data GDPR/KSA PDPL Encrypter',
        'Server Resource Overhead Thermal Auto-Scaler',
        'Master Mechanic Permission Elevation Supervisor Log'
      ];
      name = names[(i - 131) % names.length];
      desc = `Compliance, authentication, and security monitoring for ${name.toLowerCase()} structures.`;
      action = `Verify credentials, evaluate active access vectors, and stamp keys.`;
      detail = `Locking security tokens. Emitting zero-trust session assertions to secure ledger gateways.`;
    }

    list.push({
      id: i,
      name: `Feature ${i}: ${name}`,
      shortName: name,
      desc,
      domain,
      action,
      detail,
      status: 'Ready to Simulate'
    });
  }
  return list;
})();

export const Features100Domain: React.FC = () => {
  const [features, setFeatures] = useState<FeatureItem[]>(INITIAL_FEATURES);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('All');
  const [selectedFeature, setSelectedFeature] = useState<FeatureItem | null>(INITIAL_FEATURES[0]);
  const [isSimulatingId, setIsSimulatingId] = useState<number | null>(null);
  const [isBatchDeploying, setIsBatchDeploying] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);

  // Compute metrics
  const stats = useMemo(() => {
    const total = features.length;
    const deployed = features.filter(f => f.status === 'Deployed & Validated (Active)').length;
    const ready = features.filter(f => f.status === 'Ready to Simulate').length;
    const progressPercent = Math.round((deployed / total) * 100);
    return { total, deployed, ready, progressPercent };
  }, [features]);

  // Filter features
  const filteredFeatures = useMemo(() => {
    return features.filter(f => {
      const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            f.desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            f.id.toString().includes(searchQuery);
      const matchesDomain = selectedDomain === 'All' || f.domain === selectedDomain;
      return matchesSearch && matchesDomain;
    });
  }, [features, searchQuery, selectedDomain]);

  // Simulate a single feature
  const handleSimulate = (featureId: number) => {
    const f = features.find(item => item.id === featureId);
    if (!f) return;

    setIsSimulatingId(featureId);
    
    // Dispatch a starting audit log
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { 
        user: 'Enterprise Orchestrator', 
        action: `Initializing pipeline simulation for Feature ${featureId}`, 
        target: f.domain, 
        level: 'Medium' 
      }
    }));

    setTimeout(() => {
      setFeatures(prev => prev.map(item => {
        if (item.id === featureId) {
          const updated: FeatureItem = { ...item, status: 'Deployed & Validated (Active)' };
          if (selectedFeature?.id === featureId) {
            setSelectedFeature(updated);
          }
          return updated;
        }
        return item;
      }));
      setIsSimulatingId(null);

      // Dispatch success audit log
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: { 
          user: `Service Node #${featureId}`, 
          action: `Successfully simulated & hot-swapped Feature ${featureId}: ${f.shortName}`, 
          target: f.domain, 
          level: 'High' 
        }
      }));
    }, 1200);
  };

  // Batch deploy all 100 features sequentially
  const handleBatchDeploy = () => {
    if (isBatchDeploying) return;
    setIsBatchDeploying(true);
    setBatchProgress(0);

    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { 
        user: 'Master Orchestrator', 
        action: 'Starting automated parallel hot-swap of all 100 enterprise features (Features 51-150)', 
        target: 'Global ERP', 
        level: 'High' 
      }
    }));

    let currentIdx = 0;
    const interval = setInterval(() => {
      if (currentIdx >= INITIAL_FEATURES.length) {
        clearInterval(interval);
        setIsBatchDeploying(false);
        setFeatures(prev => prev.map(item => ({ ...item, status: 'Deployed & Validated (Active)' })));
        if (selectedFeature) {
          setSelectedFeature({ ...selectedFeature, status: 'Deployed & Validated (Active)' });
        }
        
        window.dispatchEvent(new CustomEvent('audit_log', {
          detail: { 
            user: 'System Core Daemon', 
            action: 'COMPLETED: 100/100 Next-Gen Features successfully initialized, verified, and hot-deployed!', 
            target: 'All Nodes', 
            level: 'High' 
          }
        }));
        return;
      }

      const currentFeature = INITIAL_FEATURES[currentIdx];
      
      // Selectively fire logs for some milestones to avoid flooding
      if (currentIdx % 10 === 0 || currentIdx === 99) {
        window.dispatchEvent(new CustomEvent('audit_log', {
          detail: { 
            user: `Orchestrator Node`, 
            action: `Batch Deploy Progress: ${currentIdx}% - Verified Feature ${currentFeature.id}: ${currentFeature.shortName}`, 
            target: currentFeature.domain, 
            level: 'Medium' 
          }
        }));
      }

      setBatchProgress(currentIdx + 1);
      setFeatures(prev => prev.map(item => {
        if (item.id === currentFeature.id) {
          return { ...item, status: 'Deployed & Validated (Active)' };
        }
        return item;
      }));

      currentIdx += 1;
    }, 45); // highly responsive fast staggered sequence
  };

  const getDomainIcon = (domain: string) => {
    switch (domain) {
      case 'Workshop': return <Wrench size={16} className="text-blue-500" />;
      case 'Inventory': return <Package size={16} className="text-amber-500" />;
      case 'Finance': return <ShieldCheck size={16} className="text-emerald-500" />;
      case 'AI': return <Sparkles size={16} className="text-purple-500" />;
      case 'Security': return <ShieldAlert size={16} className="text-red-500" />;
      default: return <Settings size={16} className="text-gray-500" />;
    }
  };

  return (
    <div className="space-y-8">
      {/* ROADMAP OVERVIEW CARD */}
      <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">
                Features 51 - 150
              </span>
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                <Database size={10} /> Live Simulation Sandbox
              </span>
            </div>
            <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">
              Next-Gen 100 Feature Engine
            </h2>
            <p className="text-xs text-gray-500 max-w-2xl leading-relaxed">
              Explore the comprehensive blueprint list of the next 100 enterprise integrations. Perform micro-telemetry simulations on individual nodes or initiate a full automated compilation dispatch of the entire grid.
            </p>
          </div>

          <div className="shrink-0">
            <button
              onClick={handleBatchDeploy}
              disabled={isBatchDeploying || stats.progressPercent === 100}
              className={`px-6 py-4 rounded-2xl font-extrabold text-xs shadow-md transition-all border-none flex items-center space-x-2 cursor-pointer ${
                stats.progressPercent === 100
                  ? 'bg-emerald-500 text-white cursor-not-allowed'
                  : 'bg-blue-600 text-white hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98]'
              }`}
            >
              {isBatchDeploying ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Deploying All 100 ({batchProgress}%)</span>
                </>
              ) : stats.progressPercent === 100 ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>All 100 Features Live & Active!</span>
                </>
              ) : (
                <>
                  <Flame size={16} className="animate-bounce" />
                  <span>Batch Deploy All 100 Features</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* METRICS & PROGRESS BAR */}
        <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Planned Features</p>
              <p className="text-xl font-extrabold text-[#0a0f1a] font-mono mt-0.5">100</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Active & Simulated</p>
              <p className="text-xl font-extrabold text-blue-600 font-mono mt-0.5">{stats.deployed} / 100</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Verification Status</p>
              <p className="text-xl font-extrabold text-green-600 font-mono mt-0.5">
                {stats.progressPercent === 100 ? '100% HEALTHY' : 'READY TO COMPILE'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Hot-Swap Integration</p>
              <p className="text-xl font-extrabold text-purple-600 font-mono mt-0.5">VIRTUALIZED</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-[10px] font-extrabold uppercase text-gray-500">
              <span>Feature Simulation Progress</span>
              <span className="font-mono">{stats.progressPercent}% Live</span>
            </div>
            <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
              <div 
                className="bg-blue-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${stats.progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH, FILTER & DATA SPLIT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* MASTER LIST SECTION */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* SEARCH & DOMAIN FILTER TABS */}
          <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center">
            
            {/* Search */}
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Features 51-150..."
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl pl-10 pr-4 py-2 text-xs font-bold outline-none focus:border-blue-400 transition-colors"
              />
            </div>

            {/* Tabs */}
            <div className="flex gap-1 overflow-x-auto w-full md:w-auto no-scrollbar">
              {['All', ...DOMAINS].map((domain) => (
                <button
                  key={domain}
                  onClick={() => setSelectedDomain(domain)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap cursor-pointer border-none transition-all ${
                    selectedDomain === domain
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-100'
                      : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {domain}
                </button>
              ))}
            </div>

          </div>

          {/* LIST CONTAINER */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm max-h-[500px] overflow-y-auto no-scrollbar p-3 space-y-1">
            {filteredFeatures.length > 0 ? (
              filteredFeatures.map((f) => {
                const isSelected = selectedFeature?.id === f.id;
                const isSimulating = isSimulatingId === f.id;
                const isDeployed = f.status === 'Deployed & Validated (Active)';

                return (
                  <div
                    key={f.id}
                    onClick={() => setSelectedFeature(f)}
                    className={`p-3.5 rounded-2xl flex items-center justify-between gap-4 transition-all cursor-pointer border ${
                      isSelected 
                        ? 'bg-blue-50/40 border-blue-150 shadow-sm' 
                        : 'bg-white border-transparent hover:bg-gray-50/50'
                    }`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="p-2.5 bg-gray-50 rounded-xl shrink-0">
                        {getDomainIcon(f.domain)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-extrabold text-[#0a0f1a] truncate">
                            {f.name}
                          </span>
                          <span className="text-[9px] font-extrabold bg-gray-100 text-gray-500 px-1.5 py-0.2 rounded">
                            {f.domain}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 truncate mt-0.5">{f.desc}</p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center space-x-2">
                      {isDeployed ? (
                        <span className="text-[9px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
                          Active
                        </span>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSimulate(f.id);
                          }}
                          disabled={isSimulating || isBatchDeploying}
                          className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl border-none cursor-pointer disabled:opacity-50 transition-all flex items-center justify-center"
                        >
                          {isSimulating ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Play size={13} />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-12 text-center text-gray-400 italic text-xs">
                No features found matching the search filters.
              </div>
            )}
          </div>

        </div>

        {/* DETAIL SIDE PANEL */}
        <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
          {selectedFeature ? (
            <div className="space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest font-mono">
                  Feature ID: {selectedFeature.id}
                </span>
                <h3 className="text-lg font-extrabold font-montserrat text-white mt-3 leading-tight">
                  {selectedFeature.shortName}
                </h3>
                <p className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold mt-1">
                  Domain Segment: {selectedFeature.domain}
                </p>
              </div>

              <div className="bg-black/30 border border-gray-800 rounded-3xl p-5 space-y-4 text-xs">
                <div>
                  <p className="text-[9px] font-extrabold text-gray-500 uppercase tracking-widest">Architectural Summary</p>
                  <p className="text-gray-300 font-sans leading-relaxed mt-1">{selectedFeature.desc}</p>
                </div>

                <div className="border-t border-gray-800/80 pt-3">
                  <p className="text-[9px] font-extrabold text-gray-500 uppercase tracking-widest">Simulated Operations Callback</p>
                  <p className="text-blue-300 font-bold font-mono mt-1">{selectedFeature.action}</p>
                </div>

                <div className="border-t border-gray-800/80 pt-3">
                  <p className="text-[9px] font-extrabold text-gray-500 uppercase tracking-widest">Telemetry Details</p>
                  <p className="text-gray-400 leading-relaxed font-sans mt-1">{selectedFeature.detail}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-[10px] uppercase font-extrabold text-gray-500">
                  <span>Current State</span>
                  <span className={selectedFeature.status.includes('Active') ? 'text-green-400' : 'text-blue-400'}>
                    {selectedFeature.status}
                  </span>
                </div>

                {selectedFeature.status === 'Ready to Simulate' ? (
                  <button
                    onClick={() => handleSimulate(selectedFeature.id)}
                    disabled={isSimulatingId !== null || isBatchDeploying}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl cursor-pointer border-none flex items-center justify-center space-x-1.5 transition-all"
                  >
                    <Activity size={13} />
                    <span>Run Telemetry simulation</span>
                  </button>
                ) : (
                  <div className="w-full py-3 bg-green-500/10 border border-green-500/20 text-green-400 rounded-xl flex items-center justify-center space-x-2 text-xs font-bold font-sans">
                    <CheckCircle2 size={14} className="text-green-400" />
                    <span>Hot-Swapped into Live ERP Mesh!</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center h-full space-y-3 py-12 text-gray-500 italic text-xs">
              <Cpu size={32} className="text-gray-700 animate-pulse" />
              <span>Select any next-gen feature blueprint from the dashboard list to inspect its configuration or fire local simulated audits.</span>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
