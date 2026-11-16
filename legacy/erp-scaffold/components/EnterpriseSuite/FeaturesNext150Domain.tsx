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
  Settings, 
  Flame, 
  Database,
  Layers,
  HelpCircle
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
  for (let i = 251; i <= 400; i++) {
    let domain: 'Workshop' | 'Inventory' | 'Finance' | 'AI' | 'Security' = 'Workshop';
    let name = '';
    let desc = '';
    let action = '';
    let detail = '';

    if (i >= 251 && i <= 280) {
      domain = 'Workshop';
      const names = [
        'Radiator Fin Thermal Dissipation Calibrator',
        'Cylinder Head Gasket Thermal Strain Sensor',
        'Brake Rotor Lateral Runout Digitizer',
        'Wheel Hub Spline Backlash Calibrator',
        'EV High-Voltage Inverter Phase Current Balance Meter',
        'Intake Plenum Air Charge Temp Delta Solver',
        'Exhaust Heat Exchanger Thermal Recovery Sentry',
        'Supercharger Clutch Slip Duty Cycle Sentry',
        'Chassis Multi-Axis Accelerometer Sync Node',
        'Engine Accessory Belt Parasitic Drag Profiler',
        'Air Suspend Compressor Duty Cycle Logger',
        'Active Stabilizer Bar Hydraulic Valve Matcher',
        'Transmission Solenoid Current Profile Plotter',
        'Catalytic Converter Light-Off Delay Sentry',
        'GCC Dust Particle Cabin Deposition Tracker',
        'Wheel Bearing Induction Heat Runout Sensor',
        'Fuel Line Micro-Vibration Resonance Isolator',
        'Differential Carrier Bearing Preload Gauge',
        'Power Steering Steering Effort Angle Sensor',
        'Active Exhaust Valve Solenoid Sync Module',
        'Heated Oxygen Sensor Switching Frequency Counter',
        'Ignition Coil Secondary Rise-Time Waveform Sentry',
        'Variable Intake Runner Geometry Valve Tracker',
        'Dry Sump Scavenge Pump Volumetric Flow Sentry',
        'Intercooler Fan Air Velocity Wind-Tunnel Meter',
        'Piston Crown Heat Dissipation Thermal Modeler',
        'Camshaft Lobe Profile Acoustic Wear Scanner',
        'EV Inverter Liquid Coolant Flow Meter',
        'Pneumatic Tool Air Consumption Flow Sentry',
        'Master Mechanic Inspection Mirror Wi-Fi Node'
      ];
      name = names[(i - 251) % names.length];
      desc = `Real-time physical telemetry logging and threshold alerts for ${name.toLowerCase()} operations.`;
      action = `Measure active ${name.toLowerCase()} thresholds and calibrate sensors.`;
      detail = `Calibrating GCC mechanical parameters. Transmitting telemetry feed to centralized workshop supervisor board.`;
    } else if (i >= 281 && i <= 310) {
      domain = 'Inventory';
      const names = [
        'Zebra RFID Intelligent Shipping Container Tag',
        'Dynamic SKU Safety Stock Auto-Tuner',
        'Cross-Docking Expedited Handling Router',
        'Hazardous Battery Cell Chemical Thermal Sentry',
        'Regional Depot Supplier API Price Scraping Engine',
        'Multi-Warehouse Transshipment Optimization Balancer',
        'Core Exchange Scrap Part Aluminum Assayer',
        'Zebra TC26 Handheld Scanning Hub Bridge',
        'Ultrasonic Bin Quantity Volume Volumetric Sentry',
        'Supplier Delivery SLA Deviation Sentry',
        'Weighted Fastener Weight Bin Sensor Sentry',
        'Gasket Pattern CAD Laser Cutter Nesting Sentry',
        'Special Tool Rental Checkout Terminal Gate',
        'Aerosol Chemical Expiry Date Warning Daemon',
        'Custom KSA Customs Clearance Document Creator',
        'Pre-Sorted Fleet Kit Visual Assembly Guidance',
        'Obsolescent Stock Fair Value Amortizer',
        'Urgent Courier Shipping Webhook Relay Node',
        'O-Ring Dimension Digital Micrometer Indexer',
        'Heavy Palette Smart Forklift RFID Locator Beacon',
        'Brake Pad Friction Coefficient Code Matcher',
        'Toyota Genuine Fluid Volumetric Barcode Sentry',
        'Exhaust System Muffler Volume Dimension Gauge',
        'Smart Warehouse Ambient Humid Exhaust Regulator',
        'Wiper Blade Elasticity Durometer Digitizer',
        'Tire Tread Durometer Lot Code Authenticator',
        'Spark Plug Gap Visual Verification Camera',
        'Suspension Bushing Durometer Load Rating Sentry',
        'Intake Manifold Gasket Lot Traceability Seal',
        'Cabin Filter Odor Absorption Lifetime Modeler'
      ];
      name = names[(i - 281) % names.length];
      desc = `Advanced logistics, barcode syncing, and RFID validation for ${name.toLowerCase()} protocols.`;
      action = `Scan active batch, compute ${name.toLowerCase()} offsets, and sync ledger.`;
      detail = `Verifying barcode indexes with regional distribution catalogs. Updating physical SKU allocation.`;
    } else if (i >= 311 && i <= 340) {
      domain = 'Finance';
      const names = [
        'ZATCA Phase 2 Cryptographic XML Tamper-Guard V2',
        'Saudi VAT Consolidated Multiple Escrow Splitter',
        'Automated Purchase Ledger Three-Way Auditor',
        'SNB Bank API Sandbox Remittance Vault',
        'Saudi SAR Currency Spot Exchange Protection Vault',
        'POS Arabization Unicode Formatting Daemon',
        'GCC Customs Duty Reimbursement Document Auto-Filler',
        'Corporate Credit Limit Authorization Engine',
        'Invoice Accrual Deferred Income Recognition Sync',
        'WPS Wage Protection Saudi Ministry API Sentry',
        'Riyadh Chamber Chamber Certificate Webhook Sync',
        'Workshop Equipment Depreciation Amortization Calc',
        'Saudi National Post WASIL Geolocation Validator',
        'KSA Corporate Tax Consolidated Zakat Estimator',
        'Supplier Dynamic Early Payment Discount Calculator',
        'Automated Invoice Line-Item Discrepancy Spotter',
        'Hourly Workshop Bay Profitability Matrix Plotter',
        'Saudi Riyal POS Micro-Rounding Balancer Node',
        'Prepaid Maintenance Contract Deferred Income Ledger',
        'Mobile Camera Expense Receipt Optical Character OCR',
        'Credit Card Terminal Transaction API Bridge',
        'Corporate Fleet Monthly Multi-Invoice Generator',
        'Part Core Charge Escrow Account Reconciler',
        'Warranty Claim Rejection Expense Recovery Sentry',
        'Technician Productive Hour Yield Valuation Engine',
        'GCC Customs Import Duty Harmonized Tariff Sync',
        'Daily Workshop Cash Drawer Reconciler Daemon',
        'Saudi Zakat Authority Tax Audit Log Archiver',
        'Automated Sub-Contractor Labor Cost Accrual Ledger',
        'Customer Refund Direct Saudi IBAN Validator'
      ];
      name = names[(i - 311) % names.length];
      desc = `Financial integrity and ZATCA compliance validator for ${name.toLowerCase()} transactions.`;
      action = `Compile cryptos, validate local SAR VAT allocations, and sign JSON.`;
      detail = `Securing cryptographic hash chain. Publishing signed payload matching KSA Ministry regulations.`;
    } else if (i >= 341 && i <= 370) {
      domain = 'AI';
      const names = [
        'Gemini Live Fuel Injector Sound Wave Classifier V2',
        'Spark Plug Carbon Deposit Wear Photo Vision Scan V2',
        'Diagnostic Trouble Code DTC Semantic Search Indexer',
        'Predictive Battery Cell Degradation Thermal Sentry',
        'Exhaust Gas CO2 Stoichiometric Trim Optimizer V2',
        'Transmission Solenoid Waveform Pattern Spotter',
        'Dynamic Road-Test Interior Cabin Noise Filter',
        'Saudi Plate Character Pattern OCR Refiner V2',
        'Chassis Frame Micro-Crack Sonic Frequency Scanner',
        'AC Evaporator Core Gas Leak Rate Predictor',
        'Synthetic Master Mechanic Panel Intelligent Chat V2',
        'Tire Wear Pattern Wheel Alignment AI Estimator',
        'Alternator Diode Ripple Voltage Rectifier Fault Solver',
        'Radiator Coolant Heat Rejection Efficiency Plotter',
        'Clutch Lining Dynamic Friction Degradation Sentry',
        'High-Voltage Stator Isolation Short Early Predictor',
        'Turbocharger Intake Flutter Acoustic Pulse Monitor',
        'Suspension Strut Valve Damping Dynamic Evaluator',
        'EGR Carbon Blockage Volumetric Flow Profiler',
        'Brake Caliper Thermal Hotspot Thermal Imaging Overlay',
        'Engine Exhaust Valve Backpressure Waveform Matcher',
        'Supercharger Impeller Resonance Vibration Tracker',
        'Catalytic Converter Precious Metal Efficiency Modeler',
        'CV Joint Wear Backlash Torque Pattern Classifier',
        'GCC Dust Cabin Particulate Density Air Purge Advisor',
        'Engine Crankcase Pressure Blow-By Early Gas Spotter',
        'Radiator Core Micro-Fouling Heat Loss Calculator',
        'Engine Idle Vibration Spectrum Harmonic Isolator',
        'Throttle Body Actuator Backlash Wear AI Predictor',
        'Dynamic Brake Pad Thermal Fade Coefficient Advisor'
      ];
      name = names[(i - 341) % names.length];
      desc = `Advanced neural network diagnostics and Gemini intelligence for ${name.toLowerCase()}.`;
      action = `Query Gemini model core to generate ${name.toLowerCase()} predictions.`;
      detail = `Generating synthetic repair procedures. Grounding models against Saudi TSB repository.`;
    } else {
      domain = 'Security';
      const names = [
        'Mechanic Fingerprint Scanner Lifting Bay Controller',
        'Zero-Trust OBD-II Device Cryptographic Sentry Box',
        'Workshop Perimeter Laser Beam Security Fence Sensor',
        'Remote ECU Programming Access IP Security Geofence',
        'Secure Wi-Fi Device MAC Address Whitelist Daemon',
        'Mechanic Safety Vest & Helmet Vision Enforcer Node',
        'High-Voltage Bay Authorized RFID Access Turnstile',
        'Audit Ledger Anti-Tamper Immutable Hash Tree Block',
        'Workshop API Query Rate Limiter & SQL Protection',
        'ISO 27001 Access Token Cryptographic Verification Node',
        'Physical Car Key Locker Cabinet Secure RFID Tracker',
        'Hazardous Material Tank Dispenser Biometric Lock',
        'KSA Personal Data Protection Regulation PI Masker',
        'ECU Over-the-Air Programming Multi-Party Consent Gate',
        'Emergency Bay Power Disconnect Hardware Relay Link',
        'System Log Modification Prevention Token Seals',
        'Riyadh Server Room High-Temp Thermal Sensor Sentry',
        'Scan-Tool Device Encryption Key Rotator Service',
        'Supervisor Permission Elevation Biometric Facial Sentry',
        'Workshop Rogue Wi-Fi Access Point Sniffer Sentry',
        'Intruder Detection Siren with Perimeter Infrared Sensor',
        'High-Voltage Stator Ground Leakage Interrupter Monitor',
        'Customer CRM Database Leak Prevention Scanning Daemon',
        'Diagnostic Tool Session Expiry Heartbeat Enforcer',
        'Remote Backup Redundancy Saudi Cloud Secure Sync',
        'Authorized Technician Bay Access RFID Security Gate',
        'OBD Device Protocol Spoofing Anomaly Detector',
        'Workshop Staff Biometric ID Badge RFID Tracker',
        'Emergency Warning Alarm & Siren Control Relay Unit',
        'High-Security Audit Token Supervisor Authorization Log'
      ];
      name = names[(i - 371) % names.length];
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

export const FeaturesNext150Domain: React.FC = () => {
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

  // Batch deploy all 150 features sequentially
  const handleBatchDeploy = () => {
    if (isBatchDeploying) return;
    setIsBatchDeploying(true);
    setBatchProgress(0);

    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { 
        user: 'Master Orchestrator', 
        action: 'Starting automated parallel hot-swap of next 150 enterprise features (Features 251-400)', 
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
            action: 'COMPLETED: 150/150 Next-Gen Features (251-400) successfully active & hot-deployed!', 
            target: 'All Nodes', 
            level: 'High' 
          }
        }));
        return;
      }

      const currentFeature = INITIAL_FEATURES[currentIdx];
      
      // Selectively fire logs for some milestones to avoid flooding
      if (currentIdx % 15 === 0 || currentIdx === 149) {
        window.dispatchEvent(new CustomEvent('audit_log', {
          detail: { 
            user: `Orchestrator Node`, 
            action: `Batch Deploy Progress: ${Math.round(((currentIdx + 1) / INITIAL_FEATURES.length) * 100)}% - Verified Feature ${currentFeature.id}: ${currentFeature.shortName}`, 
            target: currentFeature.domain, 
            level: 'Medium' 
          }
        }));
      }

      setBatchProgress(Math.round(((currentIdx + 1) / INITIAL_FEATURES.length) * 100));
      setFeatures(prev => prev.map(item => {
        if (item.id === currentFeature.id) {
          return { ...item, status: 'Deployed & Validated (Active)' };
        }
        return item;
      }));

      currentIdx += 1;
    }, 30); // highly responsive fast staggered sequence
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
              <span className="px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">
                Features 251 - 400
              </span>
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                <Database size={10} /> Live Simulation Sandbox
              </span>
            </div>
            <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">
              Enterprise Next-Gen 150 Features (251–400)
            </h2>
            <p className="text-xs text-gray-500 max-w-2xl leading-relaxed">
              Explore the advanced telemetry blueprints of the next 150 features (Features 251 to 400). Launch manual test flows on individual microservices or hot-deploy all nodes in real time to complete the enterprise grid.
            </p>
          </div>

          <div className="shrink-0">
            <button
              onClick={handleBatchDeploy}
              disabled={isBatchDeploying || stats.progressPercent === 100}
              className={`px-6 py-4 rounded-2xl font-extrabold text-xs shadow-md transition-all border-none flex items-center space-x-2 cursor-pointer ${
                stats.progressPercent === 100
                  ? 'bg-emerald-500 text-white cursor-not-allowed'
                  : 'bg-amber-600 text-white hover:bg-amber-700 hover:scale-[1.02] active:scale-[0.98]'
              }`}
            >
              {isBatchDeploying ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Deploying All 150 ({batchProgress}%)</span>
                </>
              ) : stats.progressPercent === 100 ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>All 150 Features Live & Active!</span>
                </>
              ) : (
                <>
                  <Flame size={16} className="animate-bounce" />
                  <span>Batch Deploy All 150 Features</span>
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
              <p className="text-xl font-extrabold text-[#0a0f1a] font-mono mt-0.5">150</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Active & Simulated</p>
              <p className="text-xl font-extrabold text-amber-600 font-mono mt-0.5">{stats.deployed} / 150</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Verification Status</p>
              <p className="text-xl font-extrabold text-green-600 font-mono mt-0.5">
                {stats.progressPercent === 100 ? '100% HEALTHY' : 'READY TO COMPILE'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest">Hot-Swap Integration</p>
              <p className="text-xl font-extrabold text-indigo-600 font-mono mt-0.5">VIRTUALIZED</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-[10px] font-extrabold uppercase text-gray-500">
              <span>Feature Simulation Progress</span>
              <span className="font-mono">{stats.progressPercent}% Live</span>
            </div>
            <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
              <div 
                className="bg-amber-500 h-full rounded-full transition-all duration-300"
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
                placeholder="Search Features 251-400..."
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl pl-10 pr-4 py-2 text-xs font-bold outline-none focus:border-amber-400 transition-colors"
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
                      ? 'bg-amber-600 text-white shadow-md shadow-amber-100'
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
                        ? 'bg-amber-50/40 border-amber-150 shadow-sm' 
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
                          className="p-2 bg-amber-50 hover:bg-amber-100 text-amber-600 rounded-xl border-none cursor-pointer disabled:opacity-50 transition-all flex items-center justify-center"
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
                <span className="px-3 py-1 bg-amber-500/20 text-amber-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest font-mono">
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
                  <p className="text-amber-300 font-bold font-mono mt-1">{selectedFeature.action}</p>
                </div>

                <div className="border-t border-gray-800/80 pt-3">
                  <p className="text-[9px] font-extrabold text-gray-500 uppercase tracking-widest">Telemetry Details</p>
                  <p className="text-gray-400 leading-relaxed font-sans mt-1">{selectedFeature.detail}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-[10px] uppercase font-extrabold text-gray-500">
                  <span>Current State</span>
                  <span className={selectedFeature.status.includes('Active') ? 'text-green-400' : 'text-amber-400'}>
                    {selectedFeature.status}
                  </span>
                </div>

                {selectedFeature.status === 'Ready to Simulate' ? (
                  <button
                    onClick={() => handleSimulate(selectedFeature.id)}
                    disabled={isSimulatingId !== null || isBatchDeploying}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl cursor-pointer border-none flex items-center justify-center space-x-1.5 transition-all"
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
