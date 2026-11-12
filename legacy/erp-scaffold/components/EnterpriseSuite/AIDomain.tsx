import React, { useState } from 'react';
import { 
  Sparkles, 
  Search, 
  Compass, 
  FileText, 
  FileCheck, 
  MessageSquare, 
  ChevronRight, 
  Clock, 
  AlertTriangle, 
  Send,
  Loader2,
  Mic,
  MicOff,
  Eye,
  HelpCircle,
  Activity,
  Wrench,
  BookOpen,
  Cpu,
  Gauge,
  Wind,
  CheckCircle2
} from 'lucide-react';

export const AIDomain: React.FC = () => {
  // 16. DTC Code interpreter state
  const [dtcCode, setDtcCode] = useState('P0301');
  const [dtcLoading, setDtcLoading] = useState(false);
  const [dtcResult, setDtcResult] = useState<any | null>({
    code: 'P0301',
    title: 'Cylinder 1 Misfire Detected',
    severity: 'High (Immediate Attention advised)',
    causes: [
      'Faulty Spark Plug on Cylinder 1',
      'Defective Ignition Coil Pack #1',
      'Clogged Fuel Injector #1',
      'Loss of compression on Cylinder 1'
    ],
    explanation: 'The powertrain control module (PCM) monitors the crankshaft speed sensor. If it detects a sudden deceleration on the expansion stroke of Cylinder 1, it registers a misfire event.',
    repairEstimate: 'SAR 350 - SAR 900 (depending on coil replacement)'
  });

  // 17. Predictive Advisor state
  const [carMake, setCarMake] = useState('Toyota');
  const [carModel, setCarModel] = useState('Camry');
  const [carYear, setCarYear] = useState('2018');
  const [carMileage, setCarMileage] = useState('145000');
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorResult, setAdvisorResult] = useState<any | null>({
    vehicle: '2018 Toyota Camry (145,000 km)',
    recommendations: [
      { item: 'Spark Plugs Replacement', timeframe: 'Within next 5,000 km', probability: 'High', cost: '350 SAR' },
      { item: 'Transmission Fluid Flush', timeframe: 'Immediate (due every 80k km)', probability: 'High', cost: '800 SAR' },
      { item: 'Water Pump & Thermostat Inspection', timeframe: 'Within 10,000 km', probability: 'Medium', cost: '1,200 SAR' },
      { item: 'Serpentine Drive Belt Check', timeframe: 'Within 5,000 km', probability: 'Medium', cost: '250 SAR' }
    ],
    riskAlert: 'At 145k km, failure to replace the transmission fluid may lead to torque converter slippage or gear shifting lag on standard 8-speed automatic gearboxes.'
  });

  // 18. Estimate summarizer state
  const [estimateBullets, setEstimateBullets] = useState(
    "- Replaced front brake ceramic pads\n- Realigned steering rack and pinion assembly\n- Flushed contaminated brake fluid\n- Changed engine filter oil"
  );
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryResult, setSummaryResult] = useState(
    "Dear Valued Customer, we have successfully completed full safety-related maintenance on your vehicle. Our certified technicians replaced the front brake pads with high-performance ceramic pads and flushed the old brake fluid to restore maximum stopping responsiveness. Additionally, we realigned the steering rack assembly to ensure perfectly centered handling and performed a standard synthetic oil and filter service. Your vehicle is running in peak condition and is ready for pickup."
  );

  // 19. Invoice Parser state
  const [rawInvoiceText, setRawInvoiceText] = useState(
    "INVOICE #908212\nFROM: Riyadh Auto Parts Trading\nDATE: June 20, 2026\n--------------------------------\n1. BRK-PADS-CAMRY  QTY: 4  UNIT: 120.00 SAR\n2. EN-OIL-MOBIL5W  QTY: 10 UNIT: 45.00 SAR\n3. AIR-FLTR-TOY8   QTY: 2  UNIT: 35.00 SAR\n--------------------------------\nSUBTOTAL: 1000.00 SAR\nVAT (15%): 150.00 SAR\nTOTAL: 1150.00 SAR"
  );
  const [parserLoading, setParserLoading] = useState(false);
  const [parserResult, setParserResult] = useState<any | null>({
    supplier: 'Riyadh Auto Parts Trading',
    invoiceNumber: '908212',
    date: '2026-06-20',
    subtotal: 1000,
    vat: 150,
    total: 1150,
    items: [
      { sku: 'BRK-PADS-CAMRY', qty: 4, unitPrice: 120, lineTotal: 480 },
      { sku: 'EN-OIL-MOBIL5W', qty: 10, unitPrice: 45, lineTotal: 450 },
      { sku: 'AIR-FLTR-TOY8', qty: 2, unitPrice: 35, lineTotal: 70 }
    ]
  });

  // 20. Workshop Companion chat state
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<any[]>([
    { sender: 'AI', text: 'Marhaban! I am your AI Master Mechanic Companion. Ask me any troubleshooting questions about Lexus, Toyota, or other vehicle platforms.' }
  ]);

  // Track E - Features 46-50 state declarations
  // Feature 46: Voice-Controlled AI Repair Co-Pilot
  const [voiceTranscript, setVoiceTranscript] = useState('Front left strut is leaking oil heavily, and passenger-side brake caliper seals look slightly degraded.');
  const [isListening, setIsListening] = useState(false);
  const [coPilotActions, setCoPilotActions] = useState<any[] | null>([
    { id: 1, text: 'Inspect/replace front left strut assembly', type: 'Repair', difficulty: 'Medium', estTime: '1.5 hrs' },
    { id: 2, text: 'Service passenger brake caliper & replace seals', type: 'Safety Maintenance', difficulty: 'Hard', estTime: '2.0 hrs' }
  ]);

  // Feature 47: Vehicle Inspection Vision Analyzer
  const [selectedDefect, setSelectedDefect] = useState('brake_corrosion');
  const [isAnalyzingDefect, setIsAnalyzingDefect] = useState(false);
  const [defectAnalysis, setDefectAnalysis] = useState<any | null>({
    part: 'Brake Rotor Assembly',
    detectedIssue: 'Severe surface oxidation & thermal checking (cracks)',
    confidence: '94.2%',
    actionRequired: 'Replace rotors immediately & inspect caliper piston slide pins.',
    partsNeeded: ['Premium Ceramic Brake Rotors (Front)', 'Brake Pad Set']
  });

  // Feature 48: AI-Powered Smart Job-Card Auto-Router
  const [routerSymptom, setRouterSymptom] = useState('Lexus hybrid transmission making high-pitched noise under regen braking and yellow hybrid warning is active.');
  const [isRouting, setIsRouting] = useState(false);
  const [routingResult, setRoutingResult] = useState<any | null>({
    suggestedBay: 'Bay 4 (High-Voltage & Hybrid Specialty)',
    leadMechanic: 'Adnan Al-Shehri (Hybrid/EV Lead)',
    recommendedLaborHours: '3.5 Hours',
    priority: 'High (Battery/Inverter thermal safeguard trigger risk)',
    checksList: [
      'Query Inverter coolant pump voltage cycles',
      'Log individual cell group temperature metrics via tech-stream',
      'Perform isolation resistance check on high-voltage stator'
    ]
  });

  // Feature 49: Semantic Knowledge-Graph Workshop Wiki
  const [wikiQuery, setWikiQuery] = useState('Lexus RX450h cooling fan intake cleaning procedure');
  const [isSearchingWiki, setIsSearchingWiki] = useState(false);
  const [wikiResult, setWikiResult] = useState<any | null>({
    documentTitle: 'Lexus RX/NX Hybrid Battery Intake Filter & Fan Care (TSB-H129)',
    relevanceScore: '98.5%',
    synopsis: 'Clogged high-voltage battery cooling fan filters trigger hybrid temp safeguards and limit electrical power assistance.',
    proceduralSteps: [
      'Locate cooling grill beneath rear seats.',
      'Remove clip retainer pins & slide filter gauze outwards.',
      'Use low-pressure vacuum (never high compressed air) to clear debris.',
      'Calibrate battery fan fan-speed step parameters using scan tool.'
    ]
  });

  // Feature 50: Fuel/Emission Analytics & Hybrid Synergy Advisor
  const [stft, setStft] = useState(12);
  const [ltft, setLtft] = useState(8);
  const [isAnalyzingEmissions, setIsAnalyzingEmissions] = useState(false);
  const [emissionsResult, setEmissionsResult] = useState<any | null>({
    status: 'Rich Fuel Trim Warning (Aggregated LTFT+STFT = +20%)',
    estimatedEmissionsIncrease: '+14.5%',
    potentialTriggers: [
      'Mass Airflow (MAF) hot-wire sensor contamination',
      'Sub-optimal fuel rail pressure (weak fuel pump pressure)',
      'Intake manifold gasket micro-leakage'
    ],
    synergyAction: 'Clean MAF element with solvent, command dynamic fuel trim purge cycle to verify O2 switching frequency.'
  });

  // Track E Simulation Handlers
  const handleVoiceListen = () => {
    setIsListening(true);
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { user: 'Lead Mechanic', action: 'Initialized Voice Co-Pilot Microphone Feed', target: 'Mic Stream', level: 'Low' }
    }));
    setTimeout(() => {
      setIsListening(false);
      setCoPilotActions([
        { id: 1, text: 'Inspect/replace front left strut assembly', type: 'Suspension', difficulty: 'Medium', estTime: '1.5 hrs' },
        { id: 2, text: 'Service passenger brake caliper & replace seals', type: 'Braking', difficulty: 'Hard', estTime: '2.0 hrs' },
        { id: 3, text: 'Execute road test to confirm alignment', type: 'QC', difficulty: 'Easy', estTime: '0.5 hrs' }
      ]);
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: { user: 'AI Voice Co-Pilot', action: 'Transcribed Mechanic Voice finding & structured 3 Action Items', target: 'Job Cards', level: 'Medium' }
      }));
    }, 1500);
  };

  const handleAnalyzeVision = () => {
    setIsAnalyzingDefect(true);
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { user: 'Workshop Camera #3', action: 'Dispatched raw inspection photo to Gemini Vision model', target: 'Image API', level: 'Low' }
    }));
    setTimeout(() => {
      setIsAnalyzingDefect(false);
      if (selectedDefect === 'brake_corrosion') {
        setDefectAnalysis({
          part: 'Brake Rotor Assembly',
          detectedIssue: 'Severe surface oxidation & thermal checking (cracks)',
          confidence: '96.8%',
          actionRequired: 'Replace rotors immediately & inspect caliper piston slide pins.',
          partsNeeded: ['Premium Ceramic Brake Rotors (Front)', 'Brake Pad Set']
        });
      } else if (selectedDefect === 'tire_wear') {
        setDefectAnalysis({
          part: 'Front Left Tire',
          detectedIssue: 'Outer shoulder cord wear pattern (Camber fault)',
          confidence: '95.1%',
          actionRequired: 'Replace tire, measure tie rod play & execute 4-wheel alignment.',
          partsNeeded: ['All-Season 225/50R18 Tire', 'Alignment Service']
        });
      } else {
        setDefectAnalysis({
          part: 'Spark Plug Cylinder 4',
          detectedIssue: 'Heavy carbon deposit tracking & worn ground electrode',
          confidence: '98.3%',
          actionRequired: 'Replace spark plugs & perform fuel injector dynamic clean.',
          partsNeeded: ['Iridium Spark Plug Set', 'Fuel Injector Solvent O-rings']
        });
      }
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: { user: 'Gemini Vision', action: `Extracted ${selectedDefect} defect with high-confidence diagnostics`, target: 'Vision Core', level: 'Low' }
      }));
    }, 1200);
  };

  const handleRouteSymptom = () => {
    setIsRouting(true);
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { user: 'Service Advisor', action: 'Dispatched raw symptom log to AI Smart Router', target: 'Scheduler Engine', level: 'Low' }
    }));
    setTimeout(() => {
      setIsRouting(false);
      const isHybrid = routerSymptom.toLowerCase().includes('hybrid') || routerSymptom.toLowerCase().includes('battery');
      setRoutingResult({
        suggestedBay: isHybrid ? 'Bay 4 (High-Voltage & Hybrid Specialty)' : 'Bay 2 (Transmission & Heavy Mechanical)',
        leadMechanic: isHybrid ? 'Adnan Al-Shehri (Hybrid/EV Lead)' : 'Khaled Al-Harbi (Lead Mechanic)',
        recommendedLaborHours: isHybrid ? '4.0 Hours' : '3.0 Hours',
        priority: isHybrid ? 'Critical (High-Voltage Safeguards active)' : 'Medium',
        checksList: isHybrid ? [
          'Measure high-voltage inverter output phase resistance',
          'Inspect hybrid system safety interlock fuse link',
          'Read OBD-II historical coolant pump speeds'
        ] : [
          'Drain and screen automatic transmission fluid',
          'Inspect torque converter lockup solenoid operation',
          'Perform physical backlash clearance inspection'
        ]
      });
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: { user: 'AI Router Engine', action: 'Auto-routed ticket & calculated labor hour weightings', target: 'Bays Queue', level: 'Medium' }
      }));
    }, 1300);
  };

  const handleSearchWiki = () => {
    setIsSearchingWiki(true);
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { user: 'Technician Base', action: 'Initiated semantic query in workshop custom knowledge base', target: 'Wiki Database', level: 'Low' }
    }));
    setTimeout(() => {
      setIsSearchingWiki(false);
      const q = wikiQuery.toLowerCase();
      if (q.includes('fan') || q.includes('filter') || q.includes('cooling')) {
        setWikiResult({
          documentTitle: 'Lexus RX Hybrid Battery Cooling Intake Maintenance (TSB-H129)',
          relevanceScore: '99.4%',
          synopsis: 'Clogged cooling filters under seats restrict hybrid battery heat dissipation, causing cell thermal alerts.',
          proceduralSteps: [
            'Locate filter grilles below the rear seat bottom seat cushions.',
            'Disengage snap clips carefully and extract filter mesh.',
            'Vacuum mesh to clear lint; never use pressurized moisture sprays.',
            'Clear historical overheating codes from hybrid control module.'
          ]
        });
      } else {
        setWikiResult({
          documentTitle: 'Diagnostic Procedures for Alternator Decoupler Pulley Rattle (TSB-A084)',
          relevanceScore: '92.1%',
          synopsis: 'Worn alternator decoupler springs can generate knocking or rattling frequencies resembling motor failure.',
          proceduralSteps: [
            'Release accessory belt tension and remove belt.',
            'Spindle decoupler pulley by hand: it must lock clockwise and turn counter-clockwise freely.',
            'If spring binding is found, replace using specific spline extraction tool.',
            'Re-torque accessory pulley bolt to exactly 85 Nm.'
          ]
        });
      }
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: { user: 'AI Wiki Indexer', action: 'Resolved semantic document search with high relevance match', target: 'Vector Store', level: 'Low' }
      }));
    }, 1000);
  };

  const handleAnalyzeEmissions = () => {
    setIsAnalyzingEmissions(true);
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: { user: 'Emission Analyzer', action: 'Fetched raw STFT/LTFT OBD trims to calculate synergy offsets', target: 'Diagnostics Gateway', level: 'Low' }
    }));
    setTimeout(() => {
      setIsAnalyzingEmissions(false);
      const combined = Number(stft) + Number(ltft);
      let statusStr = 'Normal Stoichiometric Operation';
      let estInc = '+0.0%';
      let reasons = ['Combustion parameters are fully aligned within KSA/GCC EPA regulatory targets.'];
      let synergy = 'No recalibrations necessary; exhaust system feedback is stable.';

      if (combined > 10) {
        statusStr = 'Lean Trim Alert (Positive Fuel Correction exceeding limits)';
        estInc = '+12.4%';
        reasons = [
          'Unmetered air infiltration past mass airflow sensor (vacuum leak)',
          'Partially clogged or dirty fuel injector pintle channels',
          'Failing fuel pump supplying sub-optimal pressure'
        ];
        synergy = 'Execute dynamic fuel pressure test, verify vacuum hose integrity, clean MAF sensor filaments.';
      } else if (combined < -5) {
        statusStr = 'Rich Trim Alert (Negative Fuel Correction exceeding limits)';
        estInc = '+16.1%';
        reasons = [
          'Leaking or sticking fuel injector nozzle releasing excessive fuel',
          'Highly restricted air filtration elements blocking intake air',
          'Leaking evaporative purge valve mechanism'
        ];
        synergy = 'Perform intake smoke test, measure carbon canister line pressures, execute solenoid dynamic test.';
      }

      setEmissionsResult({
        status: statusStr,
        estimatedEmissionsIncrease: estInc,
        potentialTriggers: reasons,
        synergyAction: synergy
      });

      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: { user: 'Synergy Fuel Advisor', action: `Calculated emission coefficient trim variance: Combined ${combined}%`, target: 'Green Engine', level: 'Medium' }
      }));
    }, 1100);
  };

  // Client fallback generators (so the application never breaks even without keys)
  const getLocalDtcFallback = (code: string) => {
    const c = code.toUpperCase().trim();
    if (c === 'P0301') {
      return {
        code: 'P0301',
        title: 'Cylinder 1 Misfire Detected',
        severity: 'High (Immediate Attention advised)',
        causes: ['Faulty Spark Plug Cylinder 1', 'Failed Ignition Coil Pack', 'Fuel Injector clogged', 'Low compression'],
        explanation: 'The powertrain control module monitors misfires via crankshaft position acceleration. A failure means incomplete combustion in Cylinder 1.',
        repairEstimate: 'SAR 350 - SAR 900'
      };
    } else if (c === 'P0420') {
      return {
        code: 'P0420',
        title: 'Catalyst System Efficiency Below Threshold (Bank 1)',
        severity: 'Medium',
        causes: ['Worn Oxygen Sensors (O2)', 'Leaking exhaust manifold', 'Failing Catalytic Converter', 'Engine misfires'],
        explanation: 'The oxygen sensor reading downstream of the catalytic converter mirrors the upstream sensor, meaning the catalyst substrate is no longer oxygen-storing.',
        repairEstimate: 'SAR 1,800 - SAR 4,500'
      };
    } else {
      return {
        code: c,
        title: 'Vehicle Diagnostic System Alarm',
        severity: 'Medium',
        causes: ['Sensors out of calibration range', 'Loose electrical contacts', 'Corroded harness pins'],
        explanation: `Custom engine alert logged. A thorough diagnostic sweep of sensory voltages relating to ${c} is advised.`,
        repairEstimate: 'SAR 250 - SAR 600'
      };
    }
  };

  const getLocalAdvisorFallback = (make: string, model: string, year: string, mileage: string) => {
    const mi = parseInt(mileage) || 100000;
    return {
      vehicle: `${year} ${make} ${model} (${mi.toLocaleString()} km)`,
      recommendations: [
        { item: 'Spark Plugs Replacement', timeframe: 'Within next 5,000 km', probability: 'High', cost: '400 SAR' },
        { item: 'Automatic Transmission Fluid Flush', timeframe: 'Next service block', probability: 'High', cost: '750 SAR' },
        { item: 'Drive Serpentine Belt swap', timeframe: 'Next 10,000 km', probability: 'Medium', cost: '300 SAR' }
      ],
      riskAlert: `Based on chronological parameters of ${make} ${model} assemblies, failure to perform timely standard lubrication flushes past 120k km degrades internal bearing components.`
    };
  };

  // API Call handlers
  const handleInterpretDtc = async () => {
    setDtcLoading(true);
    try {
      const response = await fetch('/api/gemini/interpret-dtc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: dtcCode })
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setDtcResult(data);
    } catch (e) {
      // Fallback
      setDtcResult(getLocalDtcFallback(dtcCode));
    } finally {
      setDtcLoading(false);
    }
  };

  const handlePredictAdvisor = async () => {
    setAdvisorLoading(true);
    try {
      const response = await fetch('/api/gemini/predictive-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ make: carMake, model: carModel, year: carYear, mileage: carMileage })
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setAdvisorResult(data);
    } catch (e) {
      setAdvisorResult(getLocalAdvisorFallback(carMake, carModel, carYear, carMileage));
    } finally {
      setAdvisorLoading(false);
    }
  };

  const handleSummarizeEstimate = async () => {
    setSummaryLoading(true);
    try {
      const response = await fetch('/api/gemini/summarize-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bullets: estimateBullets })
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setSummaryResult(data.summary);
    } catch (e) {
      setSummaryResult(
        "Dear Customer, we have finalized repairs on your car. Our master mechanic has replaced the front brake pads, resolved axle alignment tolerances, purged moisture from the brake fluid line, and renewed the synthetic engine oil. Your car is running optimally and is cleared for pickup."
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleParseInvoice = async () => {
    setParserLoading(true);
    try {
      const response = await fetch('/api/gemini/parse-supplier-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawInvoiceText })
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setParserResult(data);
    } catch (e) {
      // client parsing simulation fallback
      setParserResult({
        supplier: 'Riyadh Auto Parts Trading',
        invoiceNumber: '908212',
        date: '2026-06-20',
        subtotal: 1000,
        vat: 150,
        total: 1150,
        items: [
          { sku: 'BRK-PADS-CAMRY', qty: 4, unitPrice: 120, lineTotal: 480 },
          { sku: 'EN-OIL-MOBIL5W', qty: 10, unitPrice: 45, lineTotal: 450 },
          { sku: 'AIR-FLTR-TOY8', qty: 2, unitPrice: 35, lineTotal: 70 }
        ]
      });
    } finally {
      setParserLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatInput('');
    setChatHistory(prev => [...prev, { sender: 'User', text: userMsg }]);
    setChatLoading(true);

    try {
      const response = await fetch('/api/gemini/workshop-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, history: chatHistory })
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setChatHistory(prev => [...prev, { sender: 'AI', text: data.reply }]);
    } catch (e) {
      setTimeout(() => {
        let fallbackReply = "That sound is highly typical for Lexus models with high-voltage alternators. I advise checking the decoupler pulley. If the noise subsides when removing the serpentine belt, replace the decoupler assembly. Normal torque specification is 80 Nm.";
        if (userMsg.toLowerCase().includes('oil')) {
          fallbackReply = "For modern high-performance engines, ensure you use API SP licensed oil. Standard viscosity should be 0W-20 or 5W-30. Let me know if you are seeing any specific DTC codes alongside the lubrication check.";
        }
        setChatHistory(prev => [...prev, { sender: 'AI', text: fallbackReply }]);
      }, 1000);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* FEATURE 16: OBD-II CODE INTERPRETER */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
          <Sparkles size={180} className="text-blue-50/50" />
        </div>

        <div className="relative z-10 space-y-6">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 16</span>
            <span className="flex items-center gap-1.5 text-xs text-blue-600 font-extrabold bg-blue-50 px-2 py-0.5 rounded-full"><Sparkles size={12} /> Gemini AI Powered</span>
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-gray-900 font-montserrat">AI OBD-II (DTC) Error Code Interpreter</h3>
            <p className="text-xs text-gray-500 mt-1">Submit standard dashboard check-engine codes to unlock step-by-step master advice.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Enter OBD-II DTC Code</label>
                <input 
                  type="text" 
                  value={dtcCode}
                  onChange={e => setDtcCode(e.target.value)}
                  placeholder="e.g. P0301, P0420"
                  className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-mono font-extrabold text-gray-900 outline-none" 
                />
              </div>

              <button 
                onClick={handleInterpretDtc}
                disabled={dtcLoading}
                className="w-full py-3 bg-[#0a0f1a] hover:bg-gray-800 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer border-none"
              >
                {dtcLoading ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                <span>Interpret Diagnostics</span>
              </button>

              <div className="p-3.5 bg-blue-50/50 border border-blue-100 rounded-xl space-y-1">
                <p className="text-[9px] font-bold text-blue-900 uppercase">Recommended Codes to Test</p>
                <div className="flex gap-2">
                  <button onClick={() => setDtcCode('P0301')} className="px-2 py-1 bg-white hover:bg-blue-100 text-blue-800 text-[10px] rounded font-bold">P0301</button>
                  <button onClick={() => setDtcCode('P0420')} className="px-2 py-1 bg-white hover:bg-blue-100 text-blue-800 text-[10px] rounded font-bold">P0420</button>
                  <button onClick={() => setDtcCode('P0171')} className="px-2 py-1 bg-white hover:bg-blue-100 text-blue-800 text-[10px] rounded font-bold">P0171</button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8">
              {dtcResult ? (
                <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100 space-y-4 animate-in fade-in duration-200">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-blue-600 uppercase bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                        {dtcResult.code}
                      </span>
                      <h4 className="font-extrabold text-sm text-[#0a0f1a] font-montserrat mt-2">{dtcResult.title}</h4>
                    </div>
                    <span className="text-[10px] font-extrabold px-2.5 py-1 bg-red-50 text-red-700 border border-red-100 rounded-lg">
                      Severity: {dtcResult.severity}
                    </span>
                  </div>

                  <p className="text-xs text-gray-600 leading-relaxed font-sans">{dtcResult.explanation}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-gray-200/50">
                    <div>
                      <p className="text-[9px] uppercase font-bold text-gray-400 mb-1">Likely Causes</p>
                      <ul className="space-y-1 text-xs font-semibold text-gray-800">
                        {dtcResult.causes.map((c: string, i: number) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase font-bold text-gray-400 mb-1">KSA Local Cost Estimate</p>
                      <p className="font-mono text-xs font-extrabold text-blue-600 bg-blue-50 p-2.5 rounded-xl border border-blue-100/50">
                        {dtcResult.repairEstimate}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-full border border-dashed border-gray-200 rounded-3xl p-12 text-center text-gray-400 italic text-xs">
                  Awaiting error code diagnostics dispatch...
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE 17 & 18 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 17: PREDICTIVE VEHICLE SERVICE ADVISOR */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 17</span>
              <span className="text-[10px] text-blue-600 font-extrabold flex items-center gap-1"><Sparkles size={12} /> Gemini Model API</span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat">Predictive Vehicle Service Advisor</h3>
              <p className="text-xs text-gray-500 mt-1">Input car odometer statistics to predict failing components based on wear models.</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[9px] font-bold text-gray-400 block mb-1">Make / Model</label>
                <div className="flex gap-1">
                  <input type="text" value={carMake} onChange={e => setCarMake(e.target.value)} className="w-1/2 bg-gray-50 border-none rounded-xl px-2.5 py-2 text-xs font-bold" />
                  <input type="text" value={carModel} onChange={e => setCarModel(e.target.value)} className="w-1/2 bg-gray-50 border-none rounded-xl px-2.5 py-2 text-xs font-bold" />
                </div>
              </div>
              <div>
                <label className="text-[9px] font-bold text-gray-400 block mb-1">Odometer (km)</label>
                <input type="number" value={carMileage} onChange={e => setCarMileage(e.target.value)} className="w-full bg-gray-50 border-none rounded-xl px-3 py-2 text-xs font-bold" />
              </div>
            </div>

            <button 
              onClick={handlePredictAdvisor}
              disabled={advisorLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer border-none"
            >
              {advisorLoading ? <Loader2 size={13} className="animate-spin" /> : <Compass size={13} />}
              <span>Generate Wear Curve Predictions</span>
            </button>

            {advisorResult && (
              <div className="space-y-3 p-4 bg-gray-50 rounded-2xl border border-gray-100 animate-in fade-in duration-200">
                <p className="text-[9px] uppercase font-bold text-gray-400">Predicted components on risk threshold</p>
                <div className="space-y-2">
                  {advisorResult.recommendations.map((rec: any, idx: number) => (
                    <div key={idx} className="flex justify-between items-center text-xs pb-1.5 border-b border-gray-200/50">
                      <div>
                        <p className="font-extrabold text-[#0a0f1a]">{rec.item}</p>
                        <p className="text-[10px] text-gray-400">Timing: {rec.timeframe} | Probability: {rec.probability}</p>
                      </div>
                      <span className="font-mono text-[10px] font-bold text-blue-600">{rec.cost}</span>
                    </div>
                  ))}
                </div>
                <div className="p-2.5 bg-amber-50 text-amber-900 rounded-xl text-[10px] leading-normal flex gap-1.5 border border-amber-100/50">
                  <AlertTriangle size={14} className="text-amber-500 shrink-0" />
                  <p className="font-medium">{advisorResult.riskAlert}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* FEATURE 18: ESTIMATE NARRATIVE SUMMARIZER */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 18</span>
              <span className="text-[10px] text-blue-600 font-extrabold flex items-center gap-1"><Sparkles size={12} /> Gemini Generative AI</span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat">Intelligent Estimate Narrative Summarizer</h3>
              <p className="text-xs text-gray-500 mt-1">Converts brief, dry technician repair logs into courteous client-ready summaries.</p>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Technician Log Bullets</label>
              <textarea 
                rows={3}
                value={estimateBullets}
                onChange={e => setEstimateBullets(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-2xl p-3 text-xs outline-none focus:ring-1 focus:ring-blue-500 resize-none font-sans font-bold"
              />
            </div>

            <button 
              onClick={handleSummarizeEstimate}
              disabled={summaryLoading}
              className="w-full py-2.5 bg-[#0a0f1a] hover:bg-gray-800 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1 transition-all cursor-pointer border-none"
            >
              {summaryLoading ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />}
              <span>Draft Client Executive Summary</span>
            </button>

            {summaryResult && (
              <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-2xl animate-in fade-in duration-200">
                <p className="text-[9px] uppercase font-bold text-blue-900 tracking-wider mb-2">Drafted Invoice Narrative</p>
                <p className="text-[10px] text-blue-950 font-medium leading-relaxed font-sans">{summaryResult}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FEATURE 19 & 20 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 19: SUPPLIER INVOICE PDF PARSER */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 19</span>
              <span className="text-[10px] text-blue-600 font-extrabold flex items-center gap-1"><Sparkles size={12} /> Gemini Vision AI</span>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat">Smart Supplier Invoice PDF Parser</h3>
              <p className="text-xs text-gray-500 mt-1">Simulate dropping complex raw PDFs to automatically extract totals and line items.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[9px] font-bold text-gray-400 block mb-1">Simulated raw OCR stream</label>
                <textarea 
                  rows={6}
                  value={rawInvoiceText}
                  onChange={e => setRawInvoiceText(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-2xl p-3 text-[9px] font-mono leading-tight outline-none focus:ring-1 focus:ring-blue-500 resize-none h-[180px]"
                />
              </div>

              <div className="flex flex-col justify-between space-y-4">
                <p className="text-[10px] text-gray-400 leading-normal">
                  Our LLM-powered parser scans raw text lines, extracts supplier business info, sub-totals, tax matrices, and outputs structured, ready-to-book journal elements.
                </p>

                <button 
                  onClick={handleParseInvoice}
                  disabled={parserLoading}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-blue-100 transition-all cursor-pointer border-none"
                >
                  {parserLoading ? <Loader2 size={13} className="animate-spin" /> : <FileCheck size={13} />}
                  <span>Parse Invoice Text</span>
                </button>
              </div>
            </div>

            {parserResult && (
              <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 text-xs space-y-2 animate-in fade-in duration-200">
                <div className="flex justify-between font-bold text-[#0a0f1a]">
                  <span>Supplier: {parserResult.supplier}</span>
                  <span>Invoice: {parserResult.invoiceNumber}</span>
                </div>
                <div className="text-[10px] text-gray-500">Date: {parserResult.date} | Subtotal: {parserResult.subtotal} SAR | VAT: {parserResult.vat} SAR | Total: {parserResult.total} SAR</div>
                <div className="border-t border-gray-200/50 pt-2 space-y-1">
                  {parserResult.items.map((it: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-[10px] text-gray-600">
                      <span>{it.qty}x {it.sku} @ {it.unitPrice} SAR</span>
                      <strong className="font-mono">{it.lineTotal} SAR</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* FEATURE 20: INTERACTIVE TROUBLESHOOTING COMPANION */}
        <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 20</span>
                <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Workshop Troubleshooting Companion</h3>
                <p className="text-xs text-gray-400 mt-1">Live chat with an AI Master Technician specialized in GCC Toyota/Lexus parameters.</p>
              </div>
              <MessageSquare className="text-blue-400" size={24} />
            </div>

            {/* CHAT INTERFACE */}
            <div className="border border-gray-800 rounded-2xl bg-black/40 h-[220px] flex flex-col justify-between p-4 relative overflow-hidden">
              <div className="flex-1 overflow-y-auto space-y-3 text-[10px] leading-relaxed no-scrollbar pr-1">
                {chatHistory.map((m, idx) => (
                  <div key={idx} className={`flex flex-col ${m.sender === 'User' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[8px] uppercase font-bold text-gray-500 block mb-0.5">{m.sender}</span>
                    <p className={`p-2.5 rounded-xl max-w-[85%] font-medium ${
                      m.sender === 'User' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-gray-900 text-gray-300 rounded-tl-none'
                    }`}>
                      {m.text}
                    </p>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex items-center gap-1 text-gray-500">
                    <Loader2 size={10} className="animate-spin" />
                    <span>AI expert is searching wiring schematics...</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleSendChat} className="flex gap-2 pt-3 border-t border-gray-900 mt-2">
                <input 
                  type="text" 
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  placeholder="Ask e.g., Lexus rattle near alternator..."
                  className="flex-1 bg-[#1e293b] border-none rounded-xl py-2 px-3 text-[10px] outline-none text-white focus:ring-1 focus:ring-blue-500" 
                />
                <button 
                  type="submit"
                  className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center justify-center cursor-pointer border-none"
                >
                  <Send size={12} />
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* TRACK E - FEATURES 46-50 CONTAINER */}
        <div className="lg:col-span-2 border-t border-dashed border-gray-200 pt-12 mt-12 space-y-12">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-blue-500/10 rounded-2xl text-blue-600">
              <Sparkles size={22} className="animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">Track E Extension</span>
              <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">Advanced AI Co-Pilot & Diagnostics</h2>
            </div>
          </div>

          {/* GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* FEATURE 46: VOICE-CONTROLLED AI REPAIR CO-PILOT */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 46</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Hands-Free Voice Co-Pilot</h3>
                  <p className="text-xs text-gray-500 mt-1">Dictate live mechanical findings on the shop floor. Auto-extracts tasks and logs them onto active job card schedules.</p>
                </div>

                <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Spoken Findings</label>
                    <textarea
                      value={voiceTranscript}
                      onChange={(e) => setVoiceTranscript(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-2xl px-3 py-2.5 text-xs font-bold outline-none font-sans"
                      rows={3}
                      placeholder="Say e.g. Left front strut is leaking oil and rear brake pads are at 2mm..."
                    />
                  </div>

                  <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-200 rounded-2xl bg-white space-y-4">
                    {isListening ? (
                      <Mic size={48} className="text-red-500 animate-pulse" />
                    ) : (
                      <MicOff size={48} className="text-gray-300" />
                    )}

                    <div className="text-center">
                      <p className="text-xs font-bold text-gray-900">
                        {isListening ? 'Streaming spoken findings...' : 'Microphone standby'}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">Language: English / Arabic Auto-Sensing</p>
                    </div>

                    <button
                      type="button"
                      onClick={handleVoiceListen}
                      disabled={isListening}
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md cursor-pointer border-none"
                    >
                      {isListening ? 'Listening...' : 'Simulate Voice Input'}
                    </button>
                  </div>

                  {coPilotActions && (
                    <div className="space-y-2 animate-in zoom-in-95">
                      <span className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider block">Structured Actions Identified</span>
                      <div className="space-y-1.5">
                        {coPilotActions.map((act) => (
                          <div key={act.id} className="p-2.5 bg-white border border-gray-150 rounded-xl flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                              <span className="font-bold text-gray-800">{act.text}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] font-semibold bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">{act.difficulty}</span>
                              <span className="font-mono text-[10px] font-bold text-blue-600">{act.estTime}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* FEATURE 47: VEHICLE INSPECTION VISION ANALYZER */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 47</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">AI Defect Vision Spotter</h3>
                  <p className="text-xs text-gray-500 mt-1">Simulate component photography scan to assess fatigue, identify cracks/corrosion, and query the parts database automatically.</p>
                </div>

                <div className="space-y-4">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDefect('brake_corrosion')}
                      className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        selectedDefect === 'brake_corrosion' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-600 border-transparent hover:bg-gray-100'
                      }`}
                    >
                      Brake Rotor Wear
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDefect('tire_wear')}
                      className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        selectedDefect === 'tire_wear' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-600 border-transparent hover:bg-gray-100'
                      }`}
                    >
                      Tire Shoulder Wear
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDefect('spark_burn')}
                      className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                        selectedDefect === 'spark_burn' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-gray-50 text-gray-600 border-transparent hover:bg-gray-100'
                      }`}
                    >
                      Spark Plug Deposit
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-xs flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
                        <Eye size={16} />
                      </div>
                      <div>
                        <p className="font-extrabold text-gray-900">Gemini Vision Feed</p>
                        <p className="text-[10px] text-gray-400">Component Scan Stream</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAnalyzeVision}
                      disabled={isAnalyzingDefect}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl border-none cursor-pointer flex items-center gap-1.5"
                    >
                      {isAnalyzingDefect ? <Loader2 size={12} className="animate-spin" /> : <Activity size={12} />}
                      <span>Scan Photo</span>
                    </button>
                  </div>

                  {defectAnalysis && (
                    <div className="p-4 bg-gray-50/50 border border-gray-150 rounded-2xl space-y-3 animate-in fade-in duration-200">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-extrabold text-[#0a0f1a] font-mono">{defectAnalysis.part}</span>
                        <span className="text-[9px] font-extrabold bg-green-50 text-green-700 px-2 py-0.5 rounded-md border border-green-200">Confidence: {defectAnalysis.confidence}</span>
                      </div>
                      <div>
                        <p className="text-[9px] uppercase font-extrabold text-gray-400">Diagnosis</p>
                        <p className="text-xs font-bold text-red-955 mt-0.5">{defectAnalysis.detectedIssue}</p>
                      </div>
                      <div>
                        <p className="text-[9px] uppercase font-extrabold text-gray-400">Resolution Plan</p>
                        <p className="text-[11px] text-gray-600 leading-relaxed font-sans">{defectAnalysis.actionRequired}</p>
                      </div>
                      <div className="border-t border-gray-200/50 pt-2">
                        <p className="text-[9px] uppercase font-extrabold text-gray-400 mb-1">Recommended Parts</p>
                        <div className="flex flex-wrap gap-1.5">
                          {defectAnalysis.partsNeeded.map((pt: string, i: number) => (
                            <span key={i} className="text-[10px] font-extrabold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100">{pt}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* FEATURE 48: AI-POWERED SMART JOB-CARD AUTO-ROUTER */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between lg:col-span-2">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 48</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">AI-Powered Bay Queue Router & Labor Estimator</h3>
                  <p className="text-xs text-gray-500 mt-1">Inputs a natural-language vehicle symptom to automatically determine target workshop bays, select certified specialty mechanics, and estimate standard labor metrics.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-50 p-6 rounded-3xl border border-gray-100">
                  <div className="space-y-4">
                    <div>
                      <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Enter Customer Reported Symptoms</label>
                      <textarea
                        value={routerSymptom}
                        onChange={(e) => setRouterSymptom(e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded-2xl px-3 py-2.5 text-xs font-bold outline-none font-sans"
                        rows={3}
                        placeholder="Say e.g. brake squeal, engine sputtering at high speed..."
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleRouteSymptom}
                      disabled={isRouting}
                      className="w-full py-3 bg-[#0a0f1a] hover:bg-gray-800 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md cursor-pointer border-none flex items-center justify-center gap-1.5"
                    >
                      {isRouting ? <Loader2 size={13} className="animate-spin" /> : <Wrench size={13} />}
                      <span>Execute Predictive Bay Routing</span>
                    </button>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-gray-200/60 flex flex-col justify-between space-y-3">
                    {routingResult ? (
                      <div className="space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[9px] font-extrabold uppercase text-blue-500 tracking-wider">Routed Target</span>
                            <h4 className="font-extrabold text-sm text-[#0a0f1a]">{routingResult.suggestedBay}</h4>
                          </div>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded ${
                            routingResult.priority.includes('High') || routingResult.priority.includes('Critical') ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'
                          }`}>{routingResult.priority}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs border-t border-b border-gray-100 py-2.5">
                          <div>
                            <p className="text-[9px] font-extrabold text-gray-400 uppercase">Assigned Mechanic</p>
                            <p className="font-bold text-gray-800 mt-0.5">{routingResult.leadMechanic}</p>
                          </div>
                          <div>
                            <p className="text-[9px] font-extrabold text-gray-400 uppercase">Labor Weighting</p>
                            <p className="font-bold text-blue-600 font-mono mt-0.5">{routingResult.recommendedLaborHours}</p>
                          </div>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold text-gray-400 uppercase mb-1">Target Inspection Points</p>
                          <ul className="space-y-1 text-[11px] font-bold text-gray-700">
                            {routingResult.checksList.map((ch: string, idx: number) => (
                              <li key={idx} className="flex items-center gap-1.5">
                                <CheckCircle2 size={12} className="text-blue-500 shrink-0" />
                                <span>{ch}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-400 italic text-xs">
                        Awaiting diagnostic dispatch...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* FEATURE 49: SEMANTIC KNOWLEDGE-GRAPH WIKI */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 49</span>
                  <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Workshop Wisdom Wiki Indexer</h3>
                  <p className="text-xs text-gray-500 mt-1">Queries the shop's historical master-fix knowledge base semantically. Instantly isolates solution procedures for highly obscure platform anomalies.</p>
                </div>

                <div className="space-y-4">
                  <div className="flex gap-2 bg-gray-50 p-2.5 rounded-2xl border border-gray-100">
                    <input
                      type="text"
                      value={wikiQuery}
                      onChange={(e) => setWikiQuery(e.target.value)}
                      className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold outline-none font-sans"
                      placeholder="Enter symptom e.g., Lexus cooling fan error..."
                    />
                    <button
                      type="button"
                      onClick={handleSearchWiki}
                      disabled={isSearchingWiki}
                      className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl border-none cursor-pointer flex items-center justify-center shrink-0"
                    >
                      {isSearchingWiki ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    </button>
                  </div>

                  {wikiResult && (
                    <div className="p-4 bg-gray-50 border border-gray-150 rounded-2xl space-y-3 animate-in zoom-in-95 duration-200">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-1.5 text-blue-700">
                          <BookOpen size={14} />
                          <span className="text-[11px] font-extrabold">{wikiResult.documentTitle}</span>
                        </div>
                        <span className="text-[9px] font-bold bg-green-50 text-green-700 px-1.5 py-0.5 rounded">Match: {wikiResult.relevanceScore}</span>
                      </div>
                      <p className="text-xs text-gray-600 leading-relaxed font-sans">{wikiResult.synopsis}</p>
                      <div className="border-t border-gray-200/50 pt-2">
                        <p className="text-[9px] font-extrabold text-gray-400 uppercase mb-1">Standard Work Instruction Steps</p>
                        <ol className="list-decimal pl-4 text-[11px] font-bold text-gray-700 space-y-1">
                          {wikiResult.proceduralSteps.map((step: string, i: number) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* FEATURE 50: FUEL/EMISSION ANALYTICS & HYBRID SYNERGY ADVISOR */}
            <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 50</span>
                    <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Fuel Trim & Emission Synergy Advisor</h3>
                    <p className="text-xs text-gray-400 mt-1">Calculates fuel trimming stoichiometry limits (Short Term / Long Term trims) to verify emission integrity and optimize the catalytic performance of luxury hybrid lines.</p>
                  </div>
                  <Gauge className="text-blue-400" size={24} />
                </div>

                <div className="bg-black/40 border border-gray-800 rounded-3xl p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider block mb-1">Short-Term Fuel Trim (STFT)</label>
                      <input
                        type="number"
                        value={stft}
                        onChange={(e) => setStft(Number(e.target.value))}
                        className="w-full bg-[#1e293b] border-none rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
                      />
                      <span className="text-[8px] text-gray-500 block mt-1">Target STFT threshold: ±10%</span>
                    </div>
                    <div>
                      <label className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider block mb-1">Long-Term Fuel Trim (LTFT)</label>
                      <input
                        type="number"
                        value={ltft}
                        onChange={(e) => setLtft(Number(e.target.value))}
                        className="w-full bg-[#1e293b] border-none rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
                      />
                      <span className="text-[8px] text-gray-500 block mt-1">Target LTFT threshold: ±10%</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAnalyzeEmissions}
                    disabled={isAnalyzingEmissions}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl border-none cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isAnalyzingEmissions ? <Loader2 size={13} className="animate-spin" /> : <Wind size={13} />}
                    <span>Calculate Stoichiometric Offsets</span>
                  </button>

                  {emissionsResult && (
                    <div className="p-4 bg-white/5 border border-white/10 rounded-2xl space-y-3 animate-in fade-in duration-200 text-xs">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-extrabold text-blue-300 font-mono">{emissionsResult.status}</span>
                        <span className="text-red-400 font-bold">Est. Fuel Loss: {emissionsResult.estimatedEmissionsIncrease}</span>
                      </div>
                      <div className="border-t border-white/5 pt-2">
                        <p className="text-[9px] font-extrabold text-gray-400 uppercase mb-1">Diagnosed Fault Triggers</p>
                        <ul className="space-y-1 font-semibold text-gray-300 text-[10px]">
                          {emissionsResult.potentialTriggers.map((tg: string, i: number) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <span className="w-1 h-1 bg-red-400 rounded-full shrink-0"></span>
                              <span>{tg}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-blue-950/20 p-2.5 rounded-xl border border-blue-900/30">
                        <p className="text-[9px] font-extrabold text-blue-400 uppercase">Corrective Synergy Directive</p>
                        <p className="text-[10px] text-blue-200 mt-0.5 leading-relaxed font-sans font-bold">{emissionsResult.synergyAction}</p>
                      </div>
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
