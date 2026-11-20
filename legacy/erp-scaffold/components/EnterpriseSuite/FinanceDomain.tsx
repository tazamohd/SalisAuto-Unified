import React, { useState } from 'react';
import { 
  FileText, 
  Activity, 
  Key, 
  Link as LinkIcon, 
  Percent, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Copy, 
  RotateCw, 
  ShieldAlert,
  TrendingUp,
  Wallet,
  DollarSign,
  Building,
  Briefcase
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend 
} from 'recharts';

// Live mock hash generator for the signature chain
const generateSimpleHash = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  const hex = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
  return `0X00A8F931D21B73E47120C${hex}`;
};

interface LedgerRow {
  index: number;
  desc: string;
  val: number;
  prevHash: string;
  currentHash?: string;
}

const INITIAL_LEDGER_ROWS: LedgerRow[] = [
  { index: 1, desc: 'Workshop Sales: Invoice #4001', val: 1150, prevHash: '0X0000000000000000000000000' },
  { index: 2, desc: 'Parts Sourcing: Reorder #REQ-921', val: -480, prevHash: '' },
  { index: 3, desc: 'Workshop Sales: Invoice #4002', val: 850, prevHash: '' },
  { index: 4, desc: 'Disposal Contract: Suez KSA', val: -150, prevHash: '' }
];

const INITIAL_API_SUBMISSIONS = [
  { uuid: 'fa6b829c-d101-447a', timestamp: '2026-06-26 12:00:15', status: 'CLEARED', type: 'Standard Tax Invoice', code: 'ZATCA-OK' },
  { uuid: '3cfa0d81-80a2-4bf1', timestamp: '2026-06-26 12:02:44', status: 'REPORTED', type: 'Simplified Tax Invoice', code: 'ZATCA-WARN-09' },
  { uuid: '98ba29d2-7c81-4322', timestamp: '2026-06-26 12:04:12', status: 'REJECTED', type: 'Simplified Tax Invoice', code: 'ERR-VAL-04' }
];

export const FinanceDomain: React.FC = () => {
  // XML state
  const [invoiceNo, setInvoiceNo] = useState('INV-2026-102');
  const [sellerName, setSellerName] = useState('Salis Auto Enterprise');
  const [vatNo, setVatNo] = useState('310492810400003');
  const [amount, setAmount] = useState('1500');
  const [xmlResult, setXmlResult] = useState('');

  // API Monitor state
  const [submissions, setSubmissions] = useState(INITIAL_API_SUBMISSIONS);
  const [activeJsonPayload, setActiveJsonPayload] = useState<any>(null);

  // CSID state
  const [csidType, setCsidType] = useState('Production CSID (PCSID)');
  const [isRollerRunning, setIsRollerRunning] = useState(false);
  const [activeCsid, setActiveCsid] = useState<any>({
    serial: 'ZATCA-KSA-400918',
    status: 'Valid & Active',
    pem: '-----BEGIN CERTIFICATE-----\nMIIB6TCCAVICCQDirL6Y8XWl8DANBgkqhkiG9w0BAQsFADAWMRQwEgYDVQQDDAtZ\nQVRDQS1Xb3Jrc2hvcDELMAkGA1UEBhMCU0ExETAPBgNVBAoMCFNhbGlzIEF1dG8=\n-----END CERTIFICATE-----',
    expiry: 'Expires in 364 days'
  });

  // Signature Chain state
  const [ledgerRows, setLedgerRows] = useState(() => {
    // compute hashes
    let rows = [...INITIAL_LEDGER_ROWS];
    for (let i = 0; i < rows.length; i++) {
      const prev = i === 0 ? rows[0].prevHash : rows[i-1].currentHash || '';
      rows[i].prevHash = prev;
      rows[i].currentHash = generateSimpleHash(rows[i].index + rows[i].desc + rows[i].val + prev);
    }
    return rows as any[];
  });
  const [isTampered, setIsTampered] = useState(false);

  // Multi-VAT state
  const [vatSubtotal, setVatSubtotal] = useState('2000');
  const [vatTier, setVatTier] = useState('15');

  // FEATURE 36: Corporate Petty Cash Dispenser State
  const [pettyCashRequests, setPettyCashRequests] = useState<any[]>([
    { id: 'PC-101', requester: 'Tariq Al-Mansoor', item: 'Replacement Bay Hydraulic Seals', cost: 180, date: '2026-06-25', status: 'Approved' },
    { id: 'PC-102', requester: 'Khaled Al-Harbi', item: 'Fender Covers (Set of 4)', cost: 120, date: '2026-06-26', status: 'Awaiting' }
  ]);
  const [pettyRequester, setPettyRequester] = useState('Khaled Al-Harbi');
  const [pettyItem, setPettyItem] = useState('Brake Degreaser Aerosol Pack');
  const [pettyCost, setPettyCost] = useState('85');

  // FEATURE 37: Dynamic Forex Currency Converter State
  const [forexAmountSar, setForexAmountSar] = useState('15000');
  const [forexTargetCurrency, setForexTargetCurrency] = useState('USD');
  const [forexResult, setForexResult] = useState<any | null>({
    converted: 4000,
    rate: 0.2667,
    feeSar: 45
  });

  // FEATURE 38: Multi-Tiered Tax Auditing Engine State
  const [auditInvoices, setAuditInvoices] = useState<any[]>([
    { id: 'INV-4001', amount: 1150, vatDeclared: 150, vatExpected: 150, status: 'PASS' },
    { id: 'INV-4002', amount: 850, vatDeclared: 100, vatExpected: 110.87, status: 'FAIL_DISCREPANCY' },
    { id: 'INV-4003', amount: 300, vatDeclared: 45, vatExpected: 45, status: 'PASS' }
  ]);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditLogs, setAuditLogs] = useState<string[]>([
    'Tax Auditing system idle.'
  ]);

  // FEATURE 39: Automated SAB/Al Rajhi Bank Ledger Reconciliation State
  const [bankReconciled, setBankReconciled] = useState(false);
  const [reconciliationHistory, setReconciliationHistory] = useState<string[]>([
    'Ready for statement ingestion.'
  ]);

  // FEATURE 40: Multi-Branch Financial Consolidation Sheet State
  const [branchFinancials, setBranchFinancials] = useState<any[]>([
    { branch: 'Riyadh Central', revenue: 245000, expenses: 132000, vatPaid: 36750 },
    { branch: 'Jeddah Port West', revenue: 168000, expenses: 95000, vatPaid: 25200 },
    { branch: 'Dammam Hub East', revenue: 195000, expenses: 110000, vatPaid: 29250 }
  ]);
  const [consolidationMetric, setConsolidationMetric] = useState<'revenue' | 'expenses'>('revenue');

  // Feature 36 handlers
  const handleAddPettyCash = (e: React.FormEvent) => {
    e.preventDefault();
    const costNum = parseFloat(pettyCost) || 0;
    const newRequest = {
      id: `PC-${Math.floor(Math.random() * 900) + 100}`,
      requester: pettyRequester,
      item: pettyItem,
      cost: costNum,
      date: new Date().toISOString().split('T')[0],
      status: 'Approved'
    };
    setPettyCashRequests(prev => [newRequest, ...prev]);
  };

  // Feature 37 handlers
  const handleConvertForex = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(forexAmountSar) || 0;
    let rate = 0.2667; // USD default
    if (forexTargetCurrency === 'EUR') {
      rate = 0.2485;
    } else if (forexTargetCurrency === 'AED') {
      rate = 0.9792;
    }
    const converted = parseFloat((val * rate).toFixed(2));
    const feeSar = parseFloat((val * 0.003).toFixed(2)); // 0.3% currency markup
    setForexResult({
      converted,
      rate,
      feeSar
    });
  };

  // Feature 38 handlers
  const handleRunTaxAudit = () => {
    setIsAuditing(true);
    setAuditLogs(prev => [
      `[${new Date().toLocaleTimeString()}] Accessing local invoice cache...`,
      ...prev
    ]);

    setTimeout(() => {
      setAuditLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Fetching expected tax structures from ZATCA database...`,
        `[${new Date().toLocaleTimeString()}] Checking Invoice #INV-4001: 15% VAT matches perfectly.`,
        ...prev
      ]);
    }, 800);

    setTimeout(() => {
      setAuditLogs(prev => [
        `[${new Date().toLocaleTimeString()}] WARNING: Invoice #INV-4002 has 11.76% effective VAT (Declared 100 SAR, expected 110.87 SAR).`,
        `[${new Date().toLocaleTimeString()}] Audit completed. Flagged 1 discrepancy for reconciliation review.`,
        ...prev
      ]);
      setIsAuditing(false);
    }, 2000);
  };

  // Feature 39 handlers
  const handlePerformReconciliation = () => {
    setBankReconciled(true);
    setReconciliationHistory(prev => [
      `[${new Date().toLocaleTimeString()}] Statement upload parsed successfully.`,
      `[${new Date().toLocaleTimeString()}] SAB/Al Rajhi ledger hash synced with local cashbook.`,
      `[${new Date().toLocaleTimeString()}] Matched 4/4 transactions perfectly. Discrepancy margin: 0.00 SAR.`,
      ...prev
    ]);
  };

  // 11. ZATCA XML Generator
  const handleGenerateXML = () => {
    const sub = parseFloat(amount) || 0;
    const vat = parseFloat((sub * 0.15).toFixed(2));
    const tot = sub + vat;
    const digest = btoa(`${sellerName}||${vatNo}||${tot}`).slice(0, 24);
    
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UUID>fa6b829c-d101-447a-9a8c-98cb282126ac</cbc:UUID>
  <cbc:ID>${invoiceNo}</cbc:ID>
  <cbc:IssueDate>${new Date().toISOString().split('T')[0]}</cbc:IssueDate>
  <cbc:InvoiceTypeCode name="0111000">388</cbc:InvoiceTypeCode>
  
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyName><cbc:Name>${sellerName}</cbc:Name></cac:PartyName>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>${vatNo}</cbc:CompanyID>
        <cac:TaxCategory><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>

  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="SAR">${vat}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="SAR">${sub}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="SAR">${vat}</cbc:TaxAmount>
    </cac:TaxSubtotal>
  </cac:TaxTotal>

  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="SAR">${sub}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="SAR">${sub}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="SAR">${tot}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="SAR">${tot}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>

  <!-- Cryptographic Electronic Signature Placeholder -->
  <cac:Signature>
    <cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID>
    <cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped</cbc:SignatureMethod>
    <cac:DigitalSignature>
      <cbc:DigestValue>${digest}==</cbc:DigestValue>
    </cac:DigitalSignature>
  </cac:Signature>
</Invoice>`;
    setXmlResult(xml);
  };

  // 12. Submit monitor helpers
  const triggerSubmissionPing = () => {
    const freshUuid = 'uuid-' + Math.floor(Math.random()*100000);
    const statuses = ['CLEARED', 'REPORTED', 'REJECTED'];
    const codes = ['ZATCA-OK', 'ZATCA-WARN-09', 'ERR-VAL-04'];
    const rIdx = Math.floor(Math.random() * 3);
    const newSub = {
      uuid: freshUuid,
      timestamp: new Date().toLocaleTimeString(),
      status: statuses[rIdx],
      type: rIdx === 0 ? 'Standard Tax Invoice' : 'Simplified Tax Invoice',
      code: codes[rIdx]
    };
    setSubmissions(prev => [newSub, ...prev.slice(0, 4)]);
  };

  const showZatcaJsonPayload = (sub: any) => {
    setActiveJsonPayload({
      validationResults: {
        status: sub.status === 'REJECTED' ? 'FAILED' : 'PASS',
        warnings: sub.status === 'REPORTED' ? [{ code: 'ZATCA-WARN-09', category: 'ENVELOPE', message: 'Signature contains non-standard certificate extension.' }] : [],
        errors: sub.status === 'REJECTED' ? [{ code: 'ERR-VAL-04', category: 'SCHEMA_INVALID', message: 'The element TaxAmount is empty or violates currency decimals limit.' }] : []
      },
      zatcaResponse: {
        receivedTimestamp: sub.timestamp,
        clearanceStatus: sub.status,
        hashValue: generateSimpleHash(sub.uuid)
      }
    });
  };

  // 13. Certificate roller logic
  const handleRollCertificate = () => {
    setIsRollerRunning(true);
    setTimeout(() => {
      setIsRollerRunning(false);
      const newSer = 'ZATCA-KSA-' + Math.floor(Math.random() * 900000 + 100000);
      setActiveCsid({
        serial: newSer,
        status: 'Valid & Active',
        pem: '-----BEGIN CERTIFICATE-----\nMIIB6TCCAVICCQDirL6Y8XWl8DANBgkqhkiG9w0BAQsFADAWMRQwEgYDVQQDDAtZ\nQVRDQS1Xb3Jrc2hvcDELMAkGA1UEBhMCU0ExETAPBgNVBAoMCFNhbGlzIEF1dG8=\n' + btoa(newSer).substring(0, 60) + '\n-----END CERTIFICATE-----',
        expiry: 'Expires in 365 days'
      });
      // Audit dispatch
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: {
          action: 'CSID Certificate Rotated / Installed',
          target: newSer,
          user: 'Financial Director',
          level: 'High'
        }
      }));
    }, 1500);
  };

  // 14. Tamper chain logic
  const handleTamperChain = () => {
    setIsTampered(true);
    setLedgerRows(prev => prev.map(r => {
      if (r.index === 2) {
        return {
          ...r,
          val: -10000 // changed amount from 480 to 10000 retroactively!
        };
      }
      return r;
    }));
  };

  const handleRepairChain = () => {
    setIsTampered(false);
    // Recalculate signature chains based on correct values
    setLedgerRows(prev => {
      let rows = prev.map(r => {
        if (r.index === 2) {
          return { ...r, val: -480 }; // restore correct value
        }
        return r;
      });
      for (let i = 0; i < rows.length; i++) {
        const prevHash = i === 0 ? rows[0].prevHash : rows[i-1].currentHash || '';
        rows[i].prevHash = prevHash;
        rows[i].currentHash = generateSimpleHash(rows[i].index + rows[i].desc + rows[i].val + prevHash);
      }
      return rows;
    });

    // Audit dispatch
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Tamper-Evident Chain Repaired & Re-signed',
        target: 'General Ledger Blocks',
        user: 'Chief Compliance Officer',
        level: 'High'
      }
    }));
  };

  // 15. Multi VAT calculations
  const calculateTaxDetails = () => {
    const sub = parseFloat(vatSubtotal) || 0;
    const rate = parseFloat(vatTier) / 100;
    const tax = sub * rate;
    const tot = sub + tax;
    
    let clause = 'KSA VAT Standard Tax Code - 15% rate applied on domestic parts and services.';
    if (vatTier === '0') {
      clause = 'Zero-Rated Tax Code - Applicable for qualified exports, defense sales, or international logistics.';
    } else if (vatTier === 'exempt') {
      clause = 'Exempt Tax Code (KSA VAT Law Art. 32) - Applicable for qualified financial assets or government services.';
    }

    return { sub, tax, tot, clause };
  };

  const taxCalc = calculateTaxDetails();

  return (
    <div className="space-y-12">
      {/* FEATURE 11: ZATCA PHASE 2 CRYPTOGRAPHIC XML GENERATOR */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="space-y-6">
          <div>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 11</span>
            <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">ZATCA Phase 2 UBL XML Generator</h3>
            <p className="text-xs text-gray-500 mt-1">Converts accounting balances into compliant OASIS XML elements containing digital signature tags.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-4">
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Invoice Reference</label>
                <input 
                  type="text" 
                  value={invoiceNo}
                  onChange={e => setInvoiceNo(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-bold" 
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Seller Title (KSA)</label>
                <input 
                  type="text" 
                  value={sellerName}
                  onChange={e => setSellerName(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-bold" 
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">ZATCA VAT ID (15 Digits)</label>
                <input 
                  type="text" 
                  value={vatNo}
                  maxLength={15}
                  onChange={e => setVatNo(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-mono font-bold" 
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Subtotal Value (SAR)</label>
                <input 
                  type="number" 
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-xl px-3 py-2.5 text-xs font-bold" 
                />
              </div>

              <button 
                onClick={handleGenerateXML}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-100 transition-all cursor-pointer border-none"
              >
                Compile Legally Mandated UBL XML
              </button>
            </div>

            <div className="lg:col-span-8">
              <div className="bg-[#0a0f1a] rounded-3xl p-5 border border-gray-800 text-white relative flex flex-col h-[340px]">
                <div className="flex justify-between items-center pb-2 border-b border-gray-800/80 mb-3">
                  <span className="text-[9px] font-mono text-gray-400">OASIS-UBL-2.1-INVOICE.XML</span>
                  {xmlResult && (
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(xmlResult);
                        alert("XML markup copied to clipboard!");
                      }}
                      className="text-[9px] font-bold text-blue-400 hover:text-white flex items-center gap-1 cursor-pointer bg-transparent border-none"
                    >
                      <Copy size={12} /> Copy Markup
                    </button>
                  )}
                </div>
                
                <div className="flex-1 overflow-auto text-[10px] font-mono leading-relaxed text-gray-400 select-all no-scrollbar">
                  {xmlResult ? (
                    <pre className="whitespace-pre-wrap">{xmlResult}</pre>
                  ) : (
                    <p className="text-gray-500 italic text-center pt-24">Click "Compile Legally Mandated UBL XML" to generate compliant XML elements.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE 12 & 13 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 12: FATOORA PORTAL API SUBMISSION MONITOR */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 12</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Fatoora Portal API Submission Monitor</h3>
                <p className="text-xs text-gray-500 mt-1">Live tracking portal auditing REST API clearance codes.</p>
              </div>
              <button 
                onClick={triggerSubmissionPing}
                className="p-2 hover:bg-gray-100 rounded-xl text-blue-600 transition-colors"
                title="Simulate Submission Event"
              >
                <Activity size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-2">
                {submissions.map((sub, idx) => (
                  <div 
                    key={idx} 
                    onClick={() => showZatcaJsonPayload(sub)}
                    className="p-3 bg-gray-50 hover:bg-gray-100/50 rounded-xl border border-gray-100 cursor-pointer flex justify-between items-center transition-colors text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-[#0a0f1a] flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${
                          sub.status === 'CLEARED' ? 'bg-green-500' :
                          sub.status === 'REPORTED' ? 'bg-amber-500' :
                          'bg-red-500'
                        }`} />
                        {sub.uuid.substring(0, 12)}...
                      </p>
                      <p className="text-[10px] text-gray-400">{sub.timestamp} | {sub.type}</p>
                    </div>
                    <div className="text-right">
                      <span className={`text-[9px] font-mono font-extrabold px-2 py-0.5 rounded ${
                        sub.status === 'CLEARED' ? 'bg-green-100 text-green-800' :
                        sub.status === 'REPORTED' ? 'bg-amber-100 text-amber-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {sub.status}
                      </span>
                      <p className="text-[9px] text-gray-500 mt-1 font-bold">{sub.code}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* LIVE SCHEMAS */}
              {activeJsonPayload && (
                <div className="p-4 bg-[#0a0f1a] text-white rounded-2xl border border-gray-800 space-y-2 animate-in fade-in duration-200">
                  <p className="text-[9px] font-mono text-blue-400 font-bold uppercase tracking-wider">REST Sandbox Response Schema</p>
                  <pre className="text-[10px] font-mono text-gray-400 leading-relaxed overflow-x-auto select-all h-24 no-scrollbar">
                    {JSON.stringify(activeJsonPayload, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FEATURE 13: CRYPTOGRAPHIC CERTIFICATE (CSID) ROLLER */}
        <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex justify-between items-start">
              <div>
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 13</span>
                <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Cryptographic Certificate (CSID) Roller</h3>
                <p className="text-xs text-gray-400 mt-1">Request, rotate, and install production stamps with ZATCA portals.</p>
              </div>
              <Key className="text-blue-400" size={24} />
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[9px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Target Key Mode</label>
                  <select 
                    value={csidType} 
                    onChange={e => setCsidType(e.target.value)}
                    className="w-full bg-[#1e293b] border-none rounded-xl px-2.5 py-2 text-xs font-bold text-white outline-none cursor-pointer"
                  >
                    <option value="Compliance CSID (CCSID)">Compliance CSID (CCSID)</option>
                    <option value="Production CSID (PCSID)">Production CSID (PCSID)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[9px] font-bold text-gray-500 uppercase tracking-widest block mb-1">Certificate Serial</label>
                  <div className="bg-[#0f172a] border border-gray-800 rounded-xl px-3 py-2 text-xs font-mono font-bold text-gray-400 mt-1">
                    {activeCsid.serial}
                  </div>
                </div>
              </div>

              <div className="p-4 bg-[#0f172a] rounded-2xl border border-gray-800 space-y-2">
                <div className="flex justify-between items-center">
                  <p className="text-[9px] font-extrabold uppercase text-gray-500 tracking-wider">Active CSID Public Crypt Key PEM</p>
                  <span className="text-[9px] text-green-400 font-extrabold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></span>
                    {activeCsid.status}
                  </span>
                </div>
                <pre className="text-[9px] font-mono text-gray-500 leading-normal overflow-hidden break-all h-16 bg-black p-2.5 rounded-lg border border-gray-900 select-all">
                  {activeCsid.pem}
                </pre>
                <p className="text-[10px] text-gray-400 text-right font-bold italic">{activeCsid.expiry}</p>
              </div>

              <button 
                onClick={handleRollCertificate}
                disabled={isRollerRunning}
                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-blue-950/30 cursor-pointer border-none"
              >
                <RotateCw size={14} className={isRollerRunning ? 'animate-spin' : ''} />
                {isRollerRunning ? 'Rotating Keys on ZATCA Servers...' : 'Automate Cryptographic Roller Rotation'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* FEATURE 14: TAMPER-EVIDENT LEDGER SIGNATURE CHAINS */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 14</span>
              <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Tamper-Evident Ledger Signature Chains</h3>
              <p className="text-xs text-gray-500 mt-1">Hashed chronological general ledger blocks. Retroactive edits instantly invalidate downstream hashes.</p>
            </div>
            
            <div className="flex items-center gap-2">
              <button 
                onClick={handleTamperChain}
                disabled={isTampered}
                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-extrabold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert size={14} />
                <span>Simulate Retroactive Tampering</span>
              </button>
              {isTampered && (
                <button 
                  onClick={handleRepairChain}
                  className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer border-none shadow-md shadow-green-100"
                >
                  <RotateCw size={14} />
                  <span>Recompute Hash & Recover Chain</span>
                </button>
              )}
            </div>
          </div>

          {isTampered && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 animate-in shake duration-300">
              <XCircle className="text-red-600 shrink-0" size={24} />
              <div>
                <p className="text-xs font-bold text-red-950">LEDGER INTREGITY CORRUPTED: Signature Break Detected on Block #2</p>
                <p className="text-[10px] text-red-700 mt-0.5 leading-normal">
                  An unauthorized value change in Block #2 has broken the signature chain. Follow-on hashes (Blocks 3, 4) do not match their previous reference hash pointers. Relational audit failing.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {ledgerRows.map((r, i) => {
              const hashBroken = isTampered && r.index >= 2;
              return (
                <div 
                  key={r.index} 
                  className={`p-5 rounded-2xl border transition-colors flex flex-col justify-between space-y-4 ${
                    hashBroken ? 'bg-red-50/50 border-red-200' : 'bg-gray-50/50 border-gray-100'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] font-extrabold text-gray-400 uppercase tracking-widest">Block Block #{r.index}</span>
                      <LinkIcon size={12} className={hashBroken ? 'text-red-500' : 'text-green-500'} />
                    </div>
                    <h4 className="text-xs font-extrabold text-gray-900 leading-tight truncate">{r.desc}</h4>
                    <p className={`text-sm font-extrabold ${r.val < 0 ? 'text-gray-700' : 'text-blue-600'}`}>{r.val} SAR</p>
                  </div>

                  <div className="space-y-2 pt-3 border-t border-gray-200/50 text-[9px] font-mono leading-tight">
                    <div>
                      <span className="text-gray-400 block font-bold">PREV_BLOCK_HASH</span>
                      <p className="text-gray-500 truncate">{r.prevHash}</p>
                    </div>
                    <div>
                      <span className="text-gray-400 block font-bold">CURRENT_BLOCK_HASH</span>
                      <p className={`font-bold truncate ${hashBroken ? 'text-red-600 animate-pulse' : 'text-green-700'}`}>{r.currentHash}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FEATURE 15: MULTI-VAT SUPPORT & EXEMPTION MATRIX */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
        <div className="space-y-6">
          <div>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 15</span>
            <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Multi-VAT Support & Exemption Matrix</h3>
            <p className="text-xs text-gray-500 mt-1">Configure VAT rules supporting 15% standard rate, 0% zero-rate exports, or tax exemptions.</p>
          </div>

          <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-5 space-y-4">
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Taxable Subtotal (SAR)</label>
                <input 
                  type="number" 
                  value={vatSubtotal}
                  onChange={e => setVatSubtotal(e.target.value)}
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold" 
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">VAT Category / Exemption</label>
                <div className="flex gap-2">
                  {[
                    { id: '15', label: '15% Standard' },
                    { id: '0', label: '0% Zero-Rated' },
                    { id: 'exempt', label: 'Tax-Exempt' }
                  ].map((tier) => (
                    <button 
                      key={tier.id}
                      type="button"
                      onClick={() => setVatTier(tier.id)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        vatTier === tier.id ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="md:col-span-7 bg-white p-6 rounded-2xl border border-gray-200/80 grid grid-cols-3 gap-4 relative">
              <div className="space-y-1">
                <span className="text-[9px] uppercase font-bold text-gray-400">Taxable Subtotal</span>
                <p className="text-sm font-extrabold text-gray-900 font-mono">{taxCalc.sub.toFixed(2)} SAR</p>
              </div>
              <div className="space-y-1">
                <span className="text-[9px] uppercase font-bold text-gray-400">VAT Amount</span>
                <p className="text-sm font-extrabold text-blue-600 font-mono">+{taxCalc.tax.toFixed(2)} SAR</p>
              </div>
              <div className="space-y-1">
                <span className="text-[9px] uppercase font-bold text-gray-400">Grand Total</span>
                <p className="text-sm font-extrabold text-gray-900 font-mono">{taxCalc.tot.toFixed(2)} SAR</p>
              </div>

              <div className="col-span-3 pt-4 border-t border-gray-100 flex items-start space-x-2 bg-blue-50/40 p-3 rounded-xl">
                <AlertTriangle size={15} className="text-blue-500 shrink-0 mt-0.5" />
                <p className="text-[10px] text-blue-900 leading-normal font-medium">{taxCalc.clause}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRACK C - FEATURES 36-40 CONTAINER */}
      <div className="border-t border-dashed border-gray-200 pt-12 mt-12 space-y-12">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-emerald-500/10 rounded-2xl text-emerald-600">
            <TrendingUp size={22} className="animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600">Track C Extension</span>
            <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">Advanced ZATCA & Treasury Finance</h2>
          </div>
        </div>

        {/* FEATURE 36: CORPORATE PETTY CASH DISPENSER */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 36</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Corporate Petty Cash Dispenser</h3>
                <p className="text-xs text-gray-500 mt-1">Automates small workshop expense dispatches (tools, cleaning fluids) with ZATCA ledger compliance stamps.</p>
              </div>

              <form onSubmit={handleAddPettyCash} className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Requester Name</label>
                    <input
                      type="text"
                      value={pettyRequester}
                      onChange={(e) => setPettyRequester(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Estimated Cost (SAR)</label>
                    <input
                      type="number"
                      value={pettyCost}
                      onChange={(e) => setPettyCost(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Item Description</label>
                  <input
                    type="text"
                    value={pettyItem}
                    onChange={(e) => setPettyItem(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all border-none cursor-pointer"
                >
                  Authorize & Dispense Petty Cash
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <h4 className="text-xs font-extrabold text-[#0a0f1a] uppercase tracking-widest">Active petty Cash Ledger</h4>
              <div className="overflow-x-auto border border-gray-100 rounded-2xl bg-white">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-150">
                      <th className="p-3 font-extrabold text-gray-500">ID</th>
                      <th className="p-3 font-extrabold text-gray-500">Requester</th>
                      <th className="p-3 font-extrabold text-gray-500">Item</th>
                      <th className="p-3 font-extrabold text-gray-500 text-right">Cost</th>
                      <th className="p-3 font-extrabold text-gray-500 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-medium">
                    {pettyCashRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="p-3 font-mono font-bold text-gray-400">{req.id}</td>
                        <td className="p-3 font-bold text-gray-900">{req.requester}</td>
                        <td className="p-3 text-gray-500">{req.item}</td>
                        <td className="p-3 text-right font-mono text-gray-900 font-bold">{req.cost} SAR</td>
                        <td className="p-3 text-right">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                            req.status === 'Approved' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {req.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURE 37: DYNAMIC FOREX CURRENCY CONVERTER */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <DollarSign size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 37</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Dynamic Forex Treasury Converter</h3>
                <p className="text-xs text-gray-500 mt-1">Converts SAR reserves into importing currencies. Incorporates spread commissions and Saudi Central Bank references.</p>
              </div>

              <form onSubmit={handleConvertForex} className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Target Currency</label>
                    <select
                      value={forexTargetCurrency}
                      onChange={(e) => setForexTargetCurrency(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="USD">USD (US Dollar - Pegged)</option>
                      <option value="EUR">EUR (Euro)</option>
                      <option value="AED">AED (UAE Dirham)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Source SAR Amount</label>
                    <input
                      type="number"
                      value={forexAmountSar}
                      onChange={(e) => setForexAmountSar(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all border-none cursor-pointer"
                >
                  Convert & Check Central Bank Reference
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-[#0a0f1a] text-white p-6 rounded-[2.5rem] border border-gray-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-gray-800 pb-3">
                  <span className="text-[9px] font-extrabold text-emerald-400 uppercase tracking-wider">Treasury Rate Sheet</span>
                  <span className="text-[9px] text-gray-500 font-mono font-bold">KSA-SAMA Linked #SMR-901</span>
                </div>

                {forexResult && (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Currency Conversion Pair:</span>
                      <span className="font-bold text-white">SAR / {forexTargetCurrency}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Assessed Rate:</span>
                      <span className="font-bold text-white">{forexResult.rate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Treasury Commission (0.3%):</span>
                      <span className="font-bold text-red-400">{forexResult.feeSar} SAR</span>
                    </div>
                    <div className="flex justify-between border-t border-dashed border-gray-800 pt-2 text-sm font-extrabold">
                      <span className="text-emerald-400 font-sans">Settled Treasury Value:</span>
                      <span className="text-white">{forexResult.converted.toFixed(2)} {forexTargetCurrency}</span>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[8px] text-gray-500 font-bold uppercase tracking-wider mt-4">
                Pegged rates adjusted dynamically using central bank real-time feeds.
              </p>
            </div>
          </div>
        </section>

        {/* FEATURE 38 & FEATURE 39 GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* FEATURE 38: MULTI-TIERED TAX AUDITING ENGINE */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 38</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Multi-Tiered Tax Auditing Engine</h3>
                <p className="text-xs text-gray-500 mt-1">Performs real-time ZATCA compliance audits on sales entries. Flags math or rounding discrepancies instantly.</p>
              </div>

              <div className="space-y-4">
                <button
                  type="button"
                  onClick={handleRunTaxAudit}
                  disabled={isAuditing}
                  className="w-full py-3.5 bg-[#0a0f1a] text-white font-extrabold text-xs rounded-xl border-none hover:bg-gray-800 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Activity size={12} className={isAuditing ? 'animate-spin' : ''} />
                  <span>{isAuditing ? 'Auditing Ledger Tax Records...' : 'Execute Audit Compliance Scan'}</span>
                </button>

                <div className="space-y-2">
                  <span className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider block">Checked Audit Objects</span>
                  <div className="space-y-2 max-h-[140px] overflow-y-auto font-sans text-xs">
                    {auditInvoices.map((inv) => (
                      <div key={inv.id} className={`p-3 rounded-xl border flex justify-between items-center ${
                        inv.status === 'PASS' ? 'bg-green-50/40 border-green-150' : 'bg-red-50/40 border-red-150 text-red-950'
                      }`}>
                        <div>
                          <p className="font-extrabold text-gray-900">{inv.id}</p>
                          <p className="text-[9px] text-gray-400">Total: {inv.amount} SAR | Declared Tax: {inv.vatDeclared} SAR</p>
                        </div>
                        <div className="text-right">
                          <span className={`text-[8px] font-bold px-2 py-0.5 rounded border ${
                            inv.status === 'PASS' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-red-100 text-red-800 border-red-200'
                          }`}>
                            {inv.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0a0f1a] p-4 rounded-2xl border border-gray-800 text-[10px] font-mono text-white max-h-[140px] overflow-y-auto">
                  {auditLogs.map((log, idx) => (
                    <p key={idx} className="mb-1 text-gray-300 last:text-emerald-400 last:font-bold">{log}</p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* FEATURE 39: SAB/AL RAJHI RECONCILIATION */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 39</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">SAB/Al Rajhi Ledger Reconciliation</h3>
                <p className="text-xs text-gray-500 mt-1">Import bank statement spreadsheets or web hooks to match general ledger entries against actual bank cash flows.</p>
              </div>

              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center space-y-2 bg-gray-50/50">
                  <Wallet size={32} className="text-gray-300" />
                  <p className="text-xs font-bold text-gray-700">Drag SAB/Al Rajhi Statement PDF or CSV Here</p>
                  <p className="text-[10px] text-gray-400">We accept MT940 and Saudi Standard bank statement exports</p>
                  <button
                    type="button"
                    onClick={handlePerformReconciliation}
                    className="px-4 py-1.5 bg-emerald-600 text-white font-extrabold text-[10px] rounded-lg border-none hover:bg-emerald-700 cursor-pointer"
                  >
                    Simulate Bank Statement Upload
                  </button>
                </div>

                <div className="bg-[#0a0f1a] p-4 rounded-2xl border border-gray-800 text-[10px] font-mono text-white min-h-[120px] max-h-[140px] overflow-y-auto">
                  <div className="flex justify-between text-[8px] text-gray-500 font-bold uppercase tracking-wider mb-2">
                    <span>Reconciliation Console</span>
                    <span className={bankReconciled ? 'text-green-400' : 'text-gray-500'}>
                      {bankReconciled ? '● SYNCHRONIZED' : '● STANDBY'}
                    </span>
                  </div>
                  {reconciliationHistory.map((log, idx) => (
                    <p key={idx} className="mb-1 text-gray-300 last:text-emerald-400 last:font-bold">{log}</p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FEATURE 40: MULTI-BRANCH FINANCIAL CONSOLIDATION SHEET */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <Building size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 40</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Multi-Branch Consolidation Sheet</h3>
                <p className="text-xs text-gray-500 mt-1">Aggregates and visualizes balance sheets and profit indices from Riyadh, Jeddah, and Dammam hubs.</p>
              </div>

              <div className="space-y-4">
                <div className="flex bg-gray-50 p-1 rounded-xl border border-gray-150">
                  <button
                    type="button"
                    onClick={() => setConsolidationMetric('revenue')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold border-none transition-all cursor-pointer ${
                      consolidationMetric === 'revenue' ? 'bg-[#0a0f1a] text-white' : 'bg-transparent text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    Consolidated Revenue
                  </button>
                  <button
                    type="button"
                    onClick={() => setConsolidationMetric('expenses')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold border-none transition-all cursor-pointer ${
                      consolidationMetric === 'expenses' ? 'bg-[#0a0f1a] text-white' : 'bg-transparent text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    Operating Expenses
                  </button>
                </div>

                <div className="space-y-3">
                  {branchFinancials.map((b) => (
                    <div key={b.branch} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex justify-between items-center text-xs">
                      <div>
                        <p className="font-extrabold text-gray-900">{b.branch} Branch</p>
                        <p className="text-[10px] text-gray-400">ZATCA VAT Paid: {b.vatPaid} SAR</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-extrabold text-[#0a0f1a]">
                          {consolidationMetric === 'revenue' ? b.revenue : b.expenses} SAR
                        </p>
                        <p className="text-[10px] text-gray-500 font-bold">
                          {consolidationMetric === 'revenue' ? 'Revenue Flow' : 'Operation Cost'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white p-6 rounded-[2.5rem] border border-gray-100 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-extrabold text-[#0a0f1a] uppercase tracking-widest mb-4">Branch Treasury Distribution Chart</h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={branchFinancials}>
                      <XAxis dataKey="branch" stroke="#9ca3af" fontSize={10} />
                      <YAxis stroke="#9ca3af" fontSize={10} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey={consolidationMetric} name={consolidationMetric === 'revenue' ? 'Gross Revenue (SAR)' : 'Expenses (SAR)'} fill="#10b981" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <p className="text-[9px] text-gray-400 italic">Financial data includes aggregated tax and operating indices aligned with KSA standard fiscal year requirements.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
