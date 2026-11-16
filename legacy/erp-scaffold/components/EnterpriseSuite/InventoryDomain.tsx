import React, { useState } from 'react';
import { 
  Package, 
  BarChart3, 
  Trash2, 
  QrCode, 
  Search, 
  Plus, 
  FileCheck, 
  TrendingDown, 
  Sliders, 
  Check, 
  Camera, 
  RotateCcw,
  Star,
  Globe,
  Layers,
  Cpu,
  Truck,
  ArrowLeftRight,
  MapPin
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  Cell 
} from 'recharts';

// SPARE PARTS INVENTORY
const INITIAL_SPARES = [
  { id: '1', sku: 'BK-TOY-001', name: 'Premium Brake Pads - Toyota Camry', stock: 4, minStock: 10, unitPrice: 120, supplier: 'Al-Khobar Parts Ltd' },
  { id: '2', sku: 'OL-SYN-5W30', name: 'Synthetic Oil 5W30 (4L) - Mobil', stock: 45, minStock: 30, unitPrice: 180, supplier: 'Riyadh Oil Distributors' },
  { id: '3', sku: 'AF-NIS-202', name: 'Cabin Air Filter - Nissan Altima', stock: 2, minStock: 8, unitPrice: 45, supplier: 'Jeddah Filter Corp' },
  { id: '4', sku: 'SP-NGK-IRID', name: 'Iridium Spark Plug NGK', stock: 120, minStock: 50, unitPrice: 35, supplier: 'Al-Khobar Parts Ltd' },
  { id: '5', sku: 'RD-HON-009', name: 'Cooling Radiator - Honda Accord', stock: 3, minStock: 5, unitPrice: 450, supplier: 'Jeddah Filter Corp' }
];

// COMPATIBILITY DATA
const COMPAT_DATABASE = [
  { partSku: 'BK-TOY-001', make: 'Toyota', models: ['Camry', 'Avalon', 'RAV4'], years: '2018-2024', engine: '2.5L / 3.5L V6' },
  { partSku: 'OL-SYN-5W30', make: 'Universal', models: ['All Makes'], years: '2000-2026', engine: 'All Gasoline Engines' },
  { partSku: 'AF-NIS-202', make: 'Nissan', models: ['Altima', 'Maxima', 'Sentra'], years: '2019-2025', engine: '2.0T / 2.5L' },
  { partSku: 'SP-NGK-IRID', make: 'Toyota / Honda', models: ['Camry', 'Civic', 'Accord', 'CR-V'], years: '2015-2025', engine: '4-Cylinder Engines' },
  { partSku: 'RD-HON-009', make: 'Honda', models: ['Accord'], years: '2018-2023', engine: '1.5T / 2.0T Turbo' }
];

// SUPPLIERS SCORECARD
const SUPPLIER_SCORES = [
  { name: 'Al-Khobar Parts', reliability: 94, priceStability: 85, speed: 90, returns: 1.2 },
  { name: 'Riyadh Oil Dist', reliability: 98, priceStability: 92, speed: 88, returns: 0.5 },
  { name: 'Jeddah Filter Corp', reliability: 82, priceStability: 78, speed: 75, returns: 3.4 }
];

// DEFECTIVE DISPOSAL LOG
const INITIAL_DISPOSAL = [
  { id: 'DSP-001', date: '2026-06-15', part: 'Used Engine Oil (60 Liters)', company: 'Be\'eah Recycling KSA', certHash: 'DISP-8F8D98C', status: 'Certified' },
  { id: 'DSP-002', date: '2026-06-22', part: '12V Lead-Acid Batteries (8 units)', company: 'Saudi Environment Safety', certHash: 'DISP-2A4B8C1', status: 'Certified' }
];

export const InventoryDomain: React.FC = () => {
  // Threshold state
  const [spares, setSpares] = useState(INITIAL_SPARES);
  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [requisitionDraft, setRequisitionDraft] = useState<any | null>(null);

  // Barcode State
  const [selectedSku, setSelectedSku] = useState('BK-TOY-001');
  const [receivingQty, setReceivingQty] = useState('10');
  const [binLocation, setBinLocation] = useState('Zone A - Shelf 3');
  const [receivingHistory, setReceivingHistory] = useState<any[]>([]);
  const [isReceivingScanning, setIsReceivingScanning] = useState(false);

  // Fitment Database State
  const [fitmentSearch, setFitmentSearch] = useState('');
  const [selectedFitment, setSelectedFitment] = useState<any>(null);

  // Disposal State
  const [disposalLog, setDisposalLog] = useState(INITIAL_DISPOSAL);
  const [newDispPart, setNewDispPart] = useState('Used Brake Fluid (20 Liters)');
  const [newDispCompany, setNewDispCompany] = useState("Be'eah Recycling KSA");
  const [signedCert, setSignedCert] = useState<any | null>(null);

  // FEATURE 31: GCC Customs & Tariffs State
  const [customsCargoValue, setCustomsCargoValue] = useState('25000');
  const [customsOrigin, setCustomsOrigin] = useState('Japan');
  const [customsHsCode, setCustomsHsCode] = useState('8708.29.90'); // Brake Parts
  const [customsResult, setCustomsResult] = useState<any | null>({
    dutyRate: 5,
    dutyFee: 1250,
    exciseRate: 0,
    exciseFee: 0,
    vatFee: 3937.5,
    customsClearanceFee: 150,
    totalFees: 5337.5
  });

  // FEATURE 32: Indoor RFID Asset Spatial Mapper State
  const [rfidSelectedShelf, setRfidSelectedShelf] = useState('Shelf A-3');
  const [rfidScanOutput, setRfidScanOutput] = useState<any[]>([]);
  const [isRfidScanning, setIsRfidScanning] = useState(false);

  // FEATURE 33: Direct Distributor API (JIT Procurement) State
  const [jitDistributor, setJitDistributor] = useState('Bosch Genuine KSA');
  const [jitPartSku, setJitPartSku] = useState('BK-TOY-001');
  const [jitQty, setJitQty] = useState('50');
  const [jitStatus, setJitStatus] = useState<'idle' | 'transmitting' | 'confirmed'>('idle');
  const [jitLogs, setJitLogs] = useState<string[]>([
    'System initialized in standby mode. JIT proxy ready.'
  ]);

  // FEATURE 34: Hazmat Safe-Disposal Chain Ledger State
  const [hazmatMaterial, setHazmatMaterial] = useState('Sulfuric Acid (Lead-Acid Battery Fluid)');
  const [hazmatVolume, setHazmatVolume] = useState('45 Liters');
  const [hazmatContractor, setHazmatContractor] = useState('Suez Environment KSA');
  const [hazmatLedger, setHazmatLedger] = useState<any[]>([
    { id: 'HZ-101', chemical: 'Spent Engine Oil (120L)', contractor: 'Be\'eah Recycling KSA', timestamp: '2026-06-25 09:12:44', blockHash: '0x3ACD8F2B1498C2EA', compliance: 'Approved' }
  ]);

  // FEATURE 35: Multi-Warehouse Inventory Rebalancer State
  const [rebalancePartSku, setRebalancePartSku] = useState('BK-TOY-001');
  const [transferSource, setTransferSource] = useState('Riyadh Central');
  const [transferDest, setTransferDest] = useState('Jeddah Port West');
  const [transferQty, setTransferQty] = useState('15');
  const [warehouseStocks, setWarehouseStocks] = useState<any>({
    'Riyadh Central': { stock: 120, status: 'Surplus' },
    'Jeddah Port West': { stock: 12, status: 'Deficit' },
    'Dammam Hub East': { stock: 45, status: 'Optimal' }
  });
  const [transferHistory, setTransferHistory] = useState<any[]>([]);

  // FEATURE 31 Handlers
  const handleCalculateCustoms = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customsCargoValue) || 0;
    let dutyRate = 5;
    let exciseRate = 0;
    if (customsOrigin === 'China') {
      dutyRate = 8;
    } else if (customsOrigin === 'Japan') {
      dutyRate = 5;
    } else {
      dutyRate = 0; // GCC Origin
    }

    if (customsHsCode.startsWith('8708.29')) {
      exciseRate = 0;
    } else {
      exciseRate = 10; // Other high-tax custom categories
    }

    const dutyFee = parseFloat((val * (dutyRate / 100)).toFixed(2));
    const exciseFee = parseFloat(((val + dutyFee) * (exciseRate / 100)).toFixed(2));
    const vatFee = parseFloat(((val + dutyFee + exciseFee) * 0.15).toFixed(2));
    const customsClearanceFee = 150;
    const totalFees = parseFloat((dutyFee + exciseFee + vatFee + customsClearanceFee).toFixed(2));

    setCustomsResult({
      dutyRate,
      dutyFee,
      exciseRate,
      exciseFee,
      vatFee,
      customsClearanceFee,
      totalFees
    });
  };

  // FEATURE 32 Handlers
  const handleScanRfid = () => {
    setIsRfidScanning(true);
    setRfidScanOutput([]);
    setTimeout(() => {
      setIsRfidScanning(false);
      setRfidScanOutput([
        { tag: 'EPC-3014-9B', item: 'Ceramic Brake Pads (Toy-001)', bin: 'Bin A1-A', status: 'VERIFIED' },
        { tag: 'EPC-3014-9C', item: 'Ignition Coil Pack (Lexus-G)', bin: 'Bin A1-B', status: 'VERIFIED' },
        { tag: 'EPC-3014-9D', item: 'Synthetic Oil 4L (Mobil)', bin: 'Bin A2-A', status: 'MISSING', warning: true }
      ]);
    }, 1500);
  };

  // FEATURE 33 Handlers
  const handleTriggerJit = () => {
    setJitStatus('transmitting');
    setJitLogs(prev => [
      `[${new Date().toLocaleTimeString()}] Establishing REST session with ${jitDistributor} API...`,
      ...prev
    ]);

    setTimeout(() => {
      setJitLogs(prev => [
        `[${new Date().toLocaleTimeString()}] Handshake complete. Authenticated with Saudi SABER/Distributor platform.`,
        `[${new Date().toLocaleTimeString()}] Outbound RFQ sent: SKU: ${jitPartSku}, Quantity: ${jitQty}`,
        ...prev
      ]);
    }, 1000);

    setTimeout(() => {
      setJitStatus('confirmed');
      setJitLogs(prev => [
        `[${new Date().toLocaleTimeString()}] API Callback received: Order Confirmed. Cargo ID: JIT-TX-${Math.floor(Math.random() * 90000) + 10000}`,
        `[${new Date().toLocaleTimeString()}] ETA Riyadh Warehouse: 4 Hours (JIT-Dispatch initiated).`,
        ...prev
      ]);

      // Add to inventory
      setSpares(prev => prev.map(s => {
        if (s.sku === jitPartSku) {
          return { ...s, stock: s.stock + parseInt(jitQty) };
        }
        return s;
      }));
    }, 2500);
  };

  // FEATURE 34 Handlers
  const handleSignHazmatLedger = (e: React.FormEvent) => {
    e.preventDefault();
    const hash = '0x' + Array.from({length: 16}, () => Math.floor(Math.random()*16).toString(16)).join('').toUpperCase();
    const newRow = {
      id: `HZ-${Math.floor(Math.random() * 900) + 100}`,
      chemical: hazmatMaterial,
      contractor: hazmatContractor,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      blockHash: hash,
      compliance: 'Approved'
    };
    setHazmatLedger(prev => [newRow, ...prev]);
  };

  // FEATURE 35 Handlers
  const handleRebalanceWarehouse = () => {
    const qty = parseInt(transferQty) || 0;
    if (warehouseStocks[transferSource].stock < qty) {
      alert('Insufficient stock at source warehouse!');
      return;
    }

    setWarehouseStocks(prev => {
      const sourceStock = prev[transferSource].stock - qty;
      const destStock = prev[transferDest].stock + qty;
      return {
        ...prev,
        [transferSource]: { stock: sourceStock, status: sourceStock < 20 ? 'Deficit' : sourceStock > 100 ? 'Surplus' : 'Optimal' },
        [transferDest]: { stock: destStock, status: destStock < 20 ? 'Deficit' : destStock > 100 ? 'Surplus' : 'Optimal' }
      };
    });

    setTransferHistory(prev => [
      {
        partSku: rebalancePartSku,
        qty,
        source: transferSource,
        dest: transferDest,
        timestamp: new Date().toLocaleTimeString()
      },
      ...prev
    ]);
  };

  // 6. smart reorder threshold logic
  const triggerReorderDraft = (part: any) => {
    const qtyToOrder = part.minStock * 2 - part.stock;
    const req = {
      id: `REQ-${Math.floor(Math.random() * 9000) + 1000}`,
      sku: part.sku,
      name: part.name,
      qty: qtyToOrder,
      estimatedCost: qtyToOrder * part.unitPrice,
      supplier: part.supplier,
      date: new Date().toISOString().split('T')[0],
      status: 'Awaiting Authorization'
    };
    setRequisitionDraft(req);
  };

  const confirmRequisition = () => {
    if (requisitionDraft) {
      setRequisitions(prev => [requisitionDraft, ...prev]);
      setRequisitionDraft(null);

      // Log audit
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: {
          action: 'Smart Purchase Requisition Drafted',
          target: requisitionDraft.id,
          user: 'Procurement Bot',
          level: 'Low'
        }
      }));
    }
  };

  // 7. Barcoded stock receiving
  const handleSimulateScan = () => {
    setIsReceivingScanning(true);
    setTimeout(() => {
      setIsReceivingScanning(false);
      const qty = parseInt(receivingQty) || 5;
      
      // Update inventory stock
      setSpares(prev => prev.map(s => {
        if (s.sku === selectedSku) {
          return { ...s, stock: s.stock + qty };
        }
        return s;
      }));

      // Log transaction
      const part = spares.find(s => s.sku === selectedSku);
      setReceivingHistory(prev => [
        {
          sku: selectedSku,
          name: part?.name,
          qty,
          bin: binLocation,
          timestamp: new Date().toLocaleTimeString()
        },
        ...prev
      ]);

      // Log Audit Trail
      window.dispatchEvent(new CustomEvent('audit_log', {
        detail: {
          action: 'Stock Received via Barcode Scan',
          target: `${selectedSku} (Qty: ${qty})`,
          user: 'Warehouse Clerk',
          level: 'Medium'
        }
      }));
    }, 1500);
  };

  // 8. Fitment cross reference lookup
  const runFitmentLookup = (sku: string) => {
    const data = COMPAT_DATABASE.find(c => c.partSku === sku);
    setSelectedFitment(data || null);
  };

  // 10. Waste disposal generator
  const handleLogDisposal = (e: React.FormEvent) => {
    e.preventDefault();
    const certHash = 'DISP-' + Math.random().toString(16).substr(2, 7).toUpperCase();
    const newEntry = {
      id: `DSP-00${disposalLog.length + 1}`,
      date: new Date().toISOString().split('T')[0],
      part: newDispPart,
      company: newDispCompany,
      certHash,
      status: 'Certified'
    };

    setDisposalLog(prev => [newEntry, ...prev]);
    setSignedCert(newEntry);

    // Dispatch audit
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Fluid / Heavy Metal Disposal Certified',
        target: newEntry.id,
        user: 'Safety Compliance Officer',
        level: 'Medium'
      }
    }));
  };

  return (
    <div className="space-y-12">
      {/* FEATURE 6: SMART REORDER THRESHOLD ENGINE */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
          <Package size={180} className="text-gray-100/50" />
        </div>

        <div className="relative z-10 space-y-6">
          <div>
            <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 6</span>
            <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Smart Reorder Threshold Engine</h3>
            <p className="text-xs text-gray-500 mt-1">Automated alerts that draft purchase requisitions before critical stock runouts.</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3">SKU Code</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3">Spare Part Title</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Active Stock</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Safety Threshold</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-center">Status</th>
                  <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {spares.map((p) => {
                  const lowStock = p.stock <= p.minStock;
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/20">
                      <td className="py-4 text-xs font-mono font-extrabold text-blue-600">{p.sku}</td>
                      <td className="py-4 text-xs font-bold text-gray-900">{p.name}</td>
                      <td className="py-4 text-xs font-mono font-extrabold text-center text-gray-800">{p.stock} units</td>
                      <td className="py-4 text-xs font-mono text-center text-gray-400 font-bold">{p.minStock} units</td>
                      <td className="py-4 text-center">
                        <span className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-lg ${
                          lowStock ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-green-50 text-green-700'
                        }`}>
                          {lowStock ? 'Low Stock' : 'Adequate'}
                        </span>
                      </td>
                      <td className="py-4 text-right">
                        {lowStock ? (
                          <button 
                            onClick={() => triggerReorderDraft(p)}
                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[10px] rounded-xl transition-all cursor-pointer border-none"
                          >
                            Draft Procurement
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400 font-bold">Auto-Monitored</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* DRAFT MODAL */}
          {requisitionDraft && (
            <div className="p-6 bg-blue-50/70 border border-blue-100 rounded-3xl grid grid-cols-1 md:grid-cols-2 gap-6 items-center animate-in slide-in-from-top-3 duration-200">
              <div>
                <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 rounded-full text-[9px] font-bold uppercase tracking-wider">Internal Requisition</span>
                <h4 className="font-extrabold text-base text-blue-950 font-montserrat mt-2">Authorize Requisition: {requisitionDraft.id}</h4>
                <p className="text-xs text-blue-800 leading-relaxed mt-1">
                  Drafting procurement request for <strong>{requisitionDraft.qty} units</strong> of <strong>{requisitionDraft.name}</strong> from <em>{requisitionDraft.supplier}</em>. Estimated value: <strong>{requisitionDraft.estimatedCost} SAR</strong>.
                </p>
              </div>
              <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setRequisitionDraft(null)}
                  className="px-4 py-2 bg-white hover:bg-gray-100 text-gray-600 font-bold rounded-xl text-xs border border-gray-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmRequisition}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer border-none"
                >
                  <FileCheck size={13} />
                  <span>Approve & Dispatch PO</span>
                </button>
              </div>
            </div>
          )}

          {/* DISPATCHED REQUISITIONS LOG */}
          {requisitions.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
              <h4 className="text-xs font-extrabold text-gray-400 uppercase tracking-widest">Active Procurement pipeline</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {requisitions.map(r => (
                  <div key={r.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-[#0a0f1a]">{r.id} - {r.name}</p>
                      <p className="text-[10px] text-gray-500">Qty: {r.qty} | Est: {r.estimatedCost} SAR | Date: {r.date}</p>
                    </div>
                    <span className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-100 font-extrabold text-[9px] uppercase rounded-lg">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* FEATURE 7 & 8 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 7: BARCODED PARTS RECEIVING & STOCKTAKE */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 7</span>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Barcoded Parts Receiving & Mobile Stocktake</h3>
              <p className="text-xs text-gray-500 mt-1">Generates and scans EAN labels to quickly increment bin units.</p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Target Part SKU</label>
                  <select 
                    value={selectedSku} 
                    onChange={e => setSelectedSku(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-xl px-2.5 py-2 text-xs font-bold outline-none cursor-pointer"
                  >
                    {spares.map(s => (
                      <option key={s.id} value={s.sku}>{s.sku} - {s.name.substring(0, 20)}...</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Incoming Units</label>
                  <input 
                    type="number" 
                    value={receivingQty} 
                    onChange={e => setReceivingQty(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-xl px-3 py-2 text-xs font-bold" 
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Bin Location Routing</label>
                  <input 
                    type="text" 
                    value={binLocation} 
                    onChange={e => setBinLocation(e.target.value)}
                    className="w-full bg-gray-50 border-none rounded-xl px-3 py-2 text-xs font-bold" 
                  />
                </div>
              </div>

              {/* BARCODE LAYOUT */}
              <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl text-center space-y-2 relative overflow-hidden">
                <p className="text-[9px] uppercase font-bold text-gray-400">Generated EAN barcode representation</p>
                <div className="flex flex-col items-center justify-center p-2 bg-white rounded-lg">
                  <div className="flex gap-0.5 h-10 items-stretch bg-gray-950 px-4 py-1">
                    {[1,2,1,3,1,1,2,1,3,2,1,2,1,1,3,1,2,1,2,1,3,1,1,2,1,2,1,1,3].map((w, idx) => (
                      <div key={idx} className={`w-${w} bg-black`} style={{ width: `${w * 2}px` }}></div>
                    ))}
                  </div>
                  <p className="text-[9px] font-mono tracking-widest mt-1 text-gray-700 font-extrabold">{selectedSku}-KSA</p>
                </div>

                <button 
                  onClick={handleSimulateScan}
                  disabled={isReceivingScanning}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-100 cursor-pointer border-none"
                >
                  <Camera size={13} />
                  {isReceivingScanning ? 'Scanning Code...' : 'Simulate Mobile Laser Stocktake'}
                </button>
              </div>

              {/* Transactions log */}
              {receivingHistory.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[9px] uppercase font-bold text-gray-400">Warehouse intake history</p>
                  <div className="max-h-24 overflow-y-auto space-y-1.5">
                    {receivingHistory.map((h, i) => (
                      <p key={i} className="text-[10px] text-gray-600 leading-normal bg-gray-50 p-1.5 rounded-lg border border-gray-100">
                        Received <strong>+{h.qty} units</strong> of <span className="font-mono">{h.sku}</span> into <u>{h.bin}</u> at {h.timestamp}.
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* FEATURE 8: AUTOMOTIVE FITMENT & COMPATIBILITY DATABASE */}
        <div className="bg-[#0a0f1a] text-white p-8 rounded-[2.5rem] border border-gray-800 shadow-xl flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 8</span>
              <h3 className="text-lg font-extrabold text-white font-montserrat mt-2">Automotive Fitment & Compatibility Database</h3>
              <p className="text-xs text-gray-400 mt-1">Cross-reference parts with compatible engine sizes, makes, and years.</p>
            </div>

            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 text-gray-500" size={16} />
                <input 
                  type="text" 
                  value={fitmentSearch}
                  onChange={e => setFitmentSearch(e.target.value)}
                  placeholder="Type make, model or SKU (e.g. Toyota, Nissan, Accord)"
                  className="w-full bg-[#1e293b] border-none rounded-xl py-2 pl-10 pr-4 outline-none focus:ring-1 focus:ring-blue-500 text-xs text-white" 
                />
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto no-scrollbar">
                {COMPAT_DATABASE.filter(c => 
                  c.make.toLowerCase().includes(fitmentSearch.toLowerCase()) ||
                  c.partSku.toLowerCase().includes(fitmentSearch.toLowerCase()) ||
                  c.models.some(m => m.toLowerCase().includes(fitmentSearch.toLowerCase()))
                ).map((c) => (
                  <div 
                    key={c.partSku} 
                    onClick={() => setSelectedFitment(c)}
                    className="p-3 bg-[#0f172a] hover:bg-[#1e293b] border border-gray-800/80 rounded-xl cursor-pointer transition-colors flex justify-between items-center"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{c.make} Compatibility</p>
                      <p className="text-[10px] text-gray-400">Models: {c.models.join(', ')} | Years: {c.years}</p>
                    </div>
                    <span className="text-[9px] font-mono font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                      {c.partSku}
                    </span>
                  </div>
                ))}
              </div>

              {/* FITMENT OUTPUT DETAILED */}
              {selectedFitment && (
                <div className="p-4 bg-[#1e293b]/60 border border-blue-500/30 rounded-2xl space-y-2 animate-in fade-in duration-200">
                  <h4 className="text-xs font-extrabold text-blue-400">Fitment Specifications: {selectedFitment.partSku}</h4>
                  <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-300">
                    <div>
                      <span className="text-gray-500 font-bold">Manufacturer Make</span>
                      <p className="font-extrabold text-white mt-0.5">{selectedFitment.make}</p>
                    </div>
                    <div>
                      <span className="text-gray-500 font-bold">Model Lines</span>
                      <p className="font-extrabold text-white mt-0.5">{selectedFitment.models.join(', ')}</p>
                    </div>
                    <div>
                      <span className="text-gray-500 font-bold">Active Engine Sizes</span>
                      <p className="font-extrabold text-white mt-0.5">{selectedFitment.engine}</p>
                    </div>
                    <div>
                      <span className="text-gray-500 font-bold">Model Year Range</span>
                      <p className="font-extrabold text-white mt-0.5">{selectedFitment.years}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FEATURE 9 & 10 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* FEATURE 9: SUPPLIER LEAD-TIME & SCORECARD ANALYTICS */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 9</span>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Supplier Lead-Time & Scorecard Analytics</h3>
              <p className="text-xs text-gray-500 mt-1">Tracks and scores spare part vendor delivery delays and stability indices.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SUPPLIER_SCORES.map((s, i) => (
                <div key={i} className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 space-y-2">
                  <p className="text-xs font-extrabold text-[#0a0f1a] truncate">{s.name}</p>
                  <div className="flex items-center text-amber-500 text-xs">
                    <Star size={12} className="fill-current" />
                    <Star size={12} className="fill-current" />
                    <Star size={12} className="fill-current" />
                    <Star size={12} className="fill-current" />
                    <span className="text-gray-400 ml-1">({Math.round(s.reliability/20)})</span>
                  </div>
                  <div className="space-y-1 text-[10px] text-gray-600">
                    <p className="flex justify-between"><span>Reliability:</span> <strong className="text-gray-950 font-mono">{s.reliability}%</strong></p>
                    <p className="flex justify-between"><span>Delivery:</span> <strong className="text-gray-950 font-mono">{s.speed}%</strong></p>
                    <p className="flex justify-between"><span>Returns:</span> <strong className="text-red-600 font-mono">{s.returns}%</strong></p>
                  </div>
                </div>
              ))}
            </div>

            {/* VISUAL CHART FOR LEAD-TIMES */}
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SUPPLIER_SCORES}>
                  <XAxis dataKey="name" stroke="#9ca3af" fontSize={9} />
                  <YAxis stroke="#9ca3af" fontSize={9} />
                  <Tooltip />
                  <Bar dataKey="reliability" name="Reliability Score" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="speed" name="Delivery Index" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* FEATURE 10: DEFECTIVE PARTS & TOXIC FLUID DISPOSAL LOG */}
        <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 10</span>
              <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Fluid & Defective Parts Disposal Log</h3>
              <p className="text-xs text-gray-500 mt-1">Legally mandated toxic waste logistics & environment safety logging.</p>
            </div>

            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-2">Hazardous Item</th>
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-2">Licensed Contractor</th>
                      <th className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 pb-2 text-right">Regulatory Cert</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 text-xs">
                    {disposalLog.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 font-bold text-gray-900">{log.part}</td>
                        <td className="py-2.5 text-gray-500">{log.company}</td>
                        <td className="py-2.5 text-right">
                          <span className="text-[10px] font-mono font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded border border-green-100">
                            {log.certHash}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* LOG DISPOSAL INPUT */}
              <form onSubmit={handleLogDisposal} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Scrap Fluid / Item</label>
                    <input 
                      type="text" 
                      value={newDispPart}
                      onChange={e => setNewDispPart(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold outline-none" 
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Disposal Company</label>
                    <input 
                      type="text" 
                      value={newDispCompany}
                      onChange={e => setNewDispCompany(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold outline-none" 
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full py-2 bg-[#0a0f1a] text-white rounded-xl text-xs font-bold hover:bg-gray-800 transition-all flex items-center justify-center gap-1"
                >
                  <Trash2 size={12} />
                  <span>Log Scraps & Sign Green Certificate</span>
                </button>
              </form>

              {/* CERTIFICATE SIGNATURE SUCCESS VIEW */}
              {signedCert && (
                <div className="p-4 bg-green-50 border border-green-100 rounded-2xl flex items-center gap-3.5 animate-in slide-in-from-top-2 duration-150">
                  <FileCheck size={28} className="text-green-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-green-950">Green Regulatory Certificate Signed Successfully</p>
                    <p className="text-[10px] text-green-700 mt-0.5 leading-normal">
                      The log has been locked. Generated cryptographic hash: <strong className="font-mono">{signedCert.certHash}</strong> aligning with KSA waste governance.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* TRACK B - FEATURES 31-35 CONTAINER */}
      <div className="border-t border-dashed border-gray-200 pt-12 mt-12 space-y-12">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-blue-500/10 rounded-2xl text-blue-600">
            <Truck size={22} className="animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">Track B Extension</span>
            <h2 className="text-2xl font-extrabold text-gray-900 font-montserrat">Intelligent Supply Chain & Local KSA Logistics</h2>
          </div>
        </div>

        {/* FEATURE 31: GCC CUSTOMS & TARIFFS AUTOMATED CALCULATOR */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <Globe size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 31</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">GCC Customs & Tariffs Calculator</h3>
                <p className="text-xs text-gray-500 mt-1">SABER-aligned import duty validator. Estimates custom rates, environmental taxes, and GCC port handling fees.</p>
              </div>

              <form onSubmit={handleCalculateCustoms} className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Cargo Origin</label>
                    <select
                      value={customsOrigin}
                      onChange={(e) => setCustomsOrigin(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="Japan">Japan (Non-GCC)</option>
                      <option value="China">China (Non-GCC)</option>
                      <option value="Germany">Germany (Non-GCC)</option>
                      <option value="UAE">UAE (GCC - Free Trade)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">HS Tariff Code</label>
                    <select
                      value={customsHsCode}
                      onChange={(e) => setCustomsHsCode(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="8708.29.90">8708.29.90 (Brake Assemblies)</option>
                      <option value="8409.91.00">8409.91.00 (Engine Manifolds)</option>
                      <option value="8507.10.00">8507.10.00 (Lead Batteries - Excise)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">CIF Cargo Value (SAR)</label>
                  <input
                    type="number"
                    value={customsCargoValue}
                    onChange={(e) => setCustomsCargoValue(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-mono font-bold"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all border-none cursor-pointer"
                >
                  Calculate Saber Tariffs & Duties
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-[#0a0f1a] text-white p-6 rounded-[2.5rem] border border-gray-800 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-gray-800 pb-3">
                  <span className="text-[9px] font-extrabold text-blue-400 uppercase tracking-wider">GCC Port Customs Manifest</span>
                  <span className="text-[9px] text-gray-500 font-mono font-bold">ZATCA Port Link #GCC-8921</span>
                </div>

                {customsResult && (
                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Assessed Duty Rate:</span>
                      <span className="font-bold text-white">{customsResult.dutyRate}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Customs Import Duty:</span>
                      <span className="font-bold text-white">{customsResult.dutyFee.toFixed(2)} SAR</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Excise Duty Rate / Fee:</span>
                      <span className="font-bold text-white">{customsResult.exciseRate}% ({customsResult.exciseFee.toFixed(2)} SAR)</span>
                    </div>
                    <div className="flex justify-between border-b border-gray-800 pb-2">
                      <span className="text-gray-400">Saber Clearance Fee:</span>
                      <span className="font-bold text-white">{customsResult.customsClearanceFee.toFixed(2)} SAR</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Import VAT (15%):</span>
                      <span className="font-bold text-emerald-400">{customsResult.vatFee.toFixed(2)} SAR</span>
                    </div>
                    <div className="flex justify-between border-t border-dashed border-gray-800 pt-2 text-sm font-extrabold">
                      <span className="text-blue-400 font-sans">Total Regulatory Fee:</span>
                      <span className="text-white">{customsResult.totalFees.toFixed(2)} SAR</span>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-[8px] text-gray-500 font-bold uppercase tracking-wider mt-4">
                Directly synchronized with Saudi Customs Customs Tariff Guide (2026 Edition)
              </p>
            </div>
          </div>
        </section>

        {/* FEATURE 32: INDOOR RFID ASSET SPATIAL MAPPER */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 32</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Indoor RFID Asset Spatial Mapper</h3>
                <p className="text-xs text-gray-500 mt-1">Real-time shelf inventory spatial checker. Locates specific bins using indoor radio frequency beacon sweeps.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-2">Target Shelf Zone</label>
                  <div className="grid grid-cols-4 gap-2">
                    {['Shelf A-1', 'Shelf A-2', 'Shelf A-3', 'Shelf B-1'].map((shelf) => (
                      <button
                        key={shelf}
                        type="button"
                        onClick={() => setRfidSelectedShelf(shelf)}
                        className={`py-2 rounded-xl text-[10px] font-bold border transition-all ${
                          rfidSelectedShelf === shelf ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-700 border-gray-200'
                        }`}
                      >
                        {shelf}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleScanRfid}
                  disabled={isRfidScanning}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all border-none"
                >
                  <Sliders size={14} className={isRfidScanning ? 'animate-spin' : ''} />
                  <span>{isRfidScanning ? 'Beacons Pinging...' : 'Perform Spatial RFID Sweep'}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-gray-50 p-6 rounded-[2.5rem] border border-gray-100 space-y-4">
              <h4 className="text-xs font-extrabold text-[#0a0f1a] uppercase tracking-widest flex items-center gap-1.5">
                <MapPin size={14} className="text-blue-600" />
                <span>Spatial Rack Placement Grid: {rfidSelectedShelf}</span>
              </h4>

              {isRfidScanning ? (
                <div className="h-44 flex flex-col items-center justify-center space-y-3">
                  <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-xs text-blue-600 font-bold animate-pulse">Broadcasting 865-868 MHz signals to smart shelf nodes...</p>
                </div>
              ) : rfidScanOutput.length > 0 ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    {rfidScanOutput.map((item, idx) => (
                      <div key={idx} className={`p-4 rounded-2xl border ${item.warning ? 'bg-red-50/40 border-red-200 text-red-900' : 'bg-white border-gray-200 text-gray-900'} space-y-2`}>
                        <div className="flex justify-between items-center text-[8px] font-mono font-bold text-gray-400">
                          <span>{item.tag}</span>
                          <span className={item.warning ? 'text-red-600' : 'text-green-600'}>●</span>
                        </div>
                        <h5 className="text-[10px] font-black">{item.item}</h5>
                        <p className="text-[9px] font-mono text-gray-500">Location: {item.bin}</p>
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${item.warning ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                          {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[9px] text-gray-400 italic">Discovered 3 RFID passives. Tag "EPC-3014-9D" failed signal acknowledgment sweep.</p>
                </div>
              ) : (
                <div className="h-44 border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-center p-4">
                  <Sliders size={28} className="text-gray-300 mb-2" />
                  <p className="text-xs text-gray-400 font-bold">Standby. Trigger RFID sweep to capture shelf signals.</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* FEATURE 33 & FEATURE 34 GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* FEATURE 33: DIRECT DISTRIBUTOR API (JIT PROCUREMENT) */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 33</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">JIT Distributor API Proxy</h3>
                <p className="text-xs text-gray-500 mt-1">Real-time webhook integration with spare part distributors to eliminate storage holding costs.</p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Partner Distributor</label>
                    <select
                      value={jitDistributor}
                      onChange={(e) => setJitDistributor(e.target.value)}
                      className="w-full bg-gray-50 border-none rounded-xl px-2.5 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="Bosch Genuine KSA">Bosch Genuine KSA</option>
                      <option value="Toyota Parts Riyadh">Toyota Genuine Parts KSA</option>
                      <option value="Denso Middle East">Denso Middle East</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Part SKU</label>
                    <select
                      value={jitPartSku}
                      onChange={(e) => setJitPartSku(e.target.value)}
                      className="w-full bg-gray-50 border-none rounded-xl px-2.5 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      {spares.map(s => (
                        <option key={s.id} value={s.sku}>{s.sku} ({s.name})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Quantity</label>
                    <input
                      type="number"
                      value={jitQty}
                      onChange={(e) => setJitQty(e.target.value)}
                      className="w-full bg-gray-50 border-none rounded-xl px-2.5 py-2 text-xs font-bold"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleTriggerJit}
                      disabled={jitStatus === 'transmitting'}
                      className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 text-white font-extrabold text-xs rounded-xl border-none transition-all"
                    >
                      {jitStatus === 'transmitting' ? 'Pinging API...' : 'Order JIT Stock'}
                    </button>
                  </div>
                </div>

                <div className="bg-[#0a0f1a] p-4 rounded-2xl border border-gray-800 text-[10px] font-mono text-white min-h-[140px] max-h-[180px] overflow-y-auto">
                  <div className="flex justify-between text-[8px] text-gray-500 font-bold uppercase tracking-wider mb-2">
                    <span>Node Connection Status</span>
                    <span className="text-emerald-400">● LIVE CONNECTION</span>
                  </div>
                  {jitLogs.map((log, idx) => (
                    <p key={idx} className="mb-1 text-gray-300 last:text-blue-400 last:font-bold">{log}</p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* FEATURE 34: HAZMAT SAFE-DISPOSAL CHAIN LEDGER */}
          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 34</span>
                <h3 className="text-lg font-extrabold text-gray-900 font-montserrat mt-2">Hazmat Disposal Chain Ledger</h3>
                <p className="text-xs text-gray-500 mt-1">Legally mandated toxic waste logistics & immutable blockchain ledger for hazardous liquid disposal.</p>
              </div>

              <div className="space-y-4">
                <form onSubmit={handleSignHazmatLedger} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Chemical Material</label>
                      <select
                        value={hazmatMaterial}
                        onChange={(e) => setHazmatMaterial(e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold outline-none"
                      >
                        <option value="Sulfuric Acid (Battery Fluid)">Sulfuric Acid (Batteries)</option>
                        <option value="Multi-Grade Brake Fluid">Multi-Grade Brake Fluid</option>
                        <option value="Ethylene Glycol Coolant">Ethylene Glycol Coolant</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Licensed contractor</label>
                      <input
                        type="text"
                        value={hazmatContractor}
                        onChange={(e) => setHazmatContractor(e.target.value)}
                        className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-bold"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2 bg-[#0a0f1a] text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-1 border-none hover:bg-gray-800 transition-all"
                  >
                    <FileCheck size={12} />
                    <span>Append Immutable Regulatory Disposal Block</span>
                  </button>
                </form>

                <div className="space-y-2">
                  <span className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider block">Immutable Environmental Chain Blocks</span>
                  <div className="space-y-2 max-h-[140px] overflow-y-auto">
                    {hazmatLedger.map((row) => (
                      <div key={row.id} className="p-3 bg-green-50/40 border border-green-200 rounded-xl flex justify-between items-center text-xs">
                        <div>
                          <p className="font-extrabold text-green-950">{row.chemical}</p>
                          <p className="text-[9px] text-gray-400">Agent: {row.contractor} | {row.timestamp}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-[8px] font-mono font-bold bg-white text-green-700 px-2 py-0.5 rounded border border-green-100">
                            {row.blockHash}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FEATURE 35: MULTI-WAREHOUSE INVENTORY REBALANCER */}
        <section className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-gray-50/50 -z-0 pointer-events-none">
            <ArrowLeftRight size={180} className="text-gray-150/40" />
          </div>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest">Feature 35</span>
                <h3 className="text-xl font-extrabold text-gray-900 font-montserrat mt-2">Multi-Warehouse Stock Rebalancer</h3>
                <p className="text-xs text-gray-500 mt-1">Inter-facility stock balancing system to automatically resolve local inventory deficits and surpluses across Saudi branches.</p>
              </div>

              <div className="bg-gray-50 p-6 rounded-3xl border border-gray-100 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Source Facility</label>
                    <select
                      value={transferSource}
                      onChange={(e) => setTransferSource(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="Riyadh Central">Riyadh Central Warehouse</option>
                      <option value="Jeddah Port West">Jeddah Port West</option>
                      <option value="Dammam Hub East">Dammam Hub East</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Destination Facility</label>
                    <select
                      value={transferDest}
                      onChange={(e) => setTransferDest(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
                    >
                      <option value="Jeddah Port West">Jeddah Port West</option>
                      <option value="Riyadh Central">Riyadh Central Warehouse</option>
                      <option value="Dammam Hub East">Dammam Hub East</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest block mb-1">Transfer Qty</label>
                    <input
                      type="number"
                      value={transferQty}
                      onChange={(e) => setTransferQty(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 text-xs font-bold outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleRebalanceWarehouse}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl shadow-md border-none transition-all"
                    >
                      Dispatch Transfer Cargo
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <h4 className="text-xs font-extrabold text-[#0a0f1a] uppercase tracking-widest">Facility Stock Metrics</h4>
              <div className="grid grid-cols-3 gap-4">
                {Object.keys(warehouseStocks).map((name) => {
                  const item = warehouseStocks[name];
                  return (
                    <div key={name} className="bg-white p-5 rounded-3xl border border-gray-100 text-center space-y-2">
                      <p className="text-[10px] font-extrabold text-gray-400 uppercase">{name}</p>
                      <p className="text-3xl font-black text-gray-900 font-mono">{item.stock}</p>
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                        item.status === 'Surplus' ? 'bg-amber-100 text-amber-800' :
                        item.status === 'Deficit' ? 'bg-red-100 text-red-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                  );
                })}
              </div>

              {transferHistory.length > 0 && (
                <div className="bg-[#0a0f1a] text-white p-5 rounded-[2.5rem] border border-gray-800 max-h-[140px] overflow-y-auto font-mono text-[10px] space-y-2">
                  <p className="text-blue-400 font-bold border-b border-gray-800 pb-1.5 uppercase text-[8px] tracking-wider">Transfer Cargo Audit Log</p>
                  {transferHistory.map((h, idx) => (
                    <p key={idx} className="text-gray-300">
                      [{h.timestamp}] Dispatched {h.qty} units of SKU {h.partSku} from <strong className="text-white">{h.source}</strong> to <strong className="text-white">{h.dest}</strong>. In-Transit.
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
