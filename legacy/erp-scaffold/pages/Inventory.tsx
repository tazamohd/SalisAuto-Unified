
import React, { useState } from 'react';
import { Search, Plus, Filter, Package, AlertTriangle, ArrowUpRight, ArrowDownRight, X, Sparkles, Flame, Sun, TrendingUp, RefreshCw, CheckCircle2, Clock } from 'lucide-react';
import { formatCurrency, fuzzySearch } from '../utils';
import { getReplenishmentPredictions } from '../services/geminiService';

const HISTORICAL_JOBS = [
  { id: 'h1', date: '2025-06-12', vehicle: 'Toyota Hilux', description: "AC blows dry warm air, engine coolant flush, synthetic fluids recharge. Extreme summer high-heat (48C)." },
  { id: 'h2', date: '2025-06-28', vehicle: 'Hyundai Accent', description: "Engine overheating. Radiator replacement, spark plugs check, full coolant and engine oil swap." },
  { id: 'h3', date: '2025-07-04', vehicle: 'Toyota Camry', description: "Brakes glazed under intensive summer asphalt surface. Front brake pads replacement." },
  { id: 'h4', date: '2025-07-15', vehicle: 'Lexus RX', description: "Coolant hoses ruptured, synthetic shear lubricant change. Severe heat stress." },
  { id: 'h5', date: '2025-08-01', vehicle: 'Nissan Patrol', description: "Dual high-capacity battery discharge during extreme high pavement temp. Spark plugs replacement." },
  { id: 'h6', date: '2025-09-12', vehicle: 'Ford Explorer', description: "Air filter completely choked with sand following major autumn windstorm." },
  { id: 'h7', date: '2025-09-22', vehicle: 'GMC Yukon', description: "Sandstorm intake clean-out. Air cabin filter replacement, air filter change." }
];

const INITIAL_INVENTORY = [
  { id: '1', sku: 'BK-TOY-001', name: 'Brake Pads (Front) - Toyota Camry', category: 'Brakes', stock: 12, min: 10, price: 245, status: 'In Stock' },
  { id: '2', sku: 'OL-SYN-5W30', name: 'Full Synthetic Oil 5W30 (4L)', category: 'Fluids', stock: 45, min: 20, price: 180, status: 'In Stock' },
  { id: '3', sku: 'AF-NIS-202', name: 'Air Filter - Nissan Altima', category: 'Filters', stock: 4, min: 15, price: 65, status: 'Low Stock' },
  { id: '4', sku: 'SP-NGK-IRID', name: 'Iridium Spark Plugs (Set of 4)', category: 'Engine', stock: 0, min: 5, price: 320, status: 'Out of Stock' },
];

export const Inventory: React.FC = () => {
  const [inventory, setInventory] = useState(INITIAL_INVENTORY);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Predictive parameters
  const [predictiveData, setPredictiveData] = useState<any>(null);
  const [isLoadingPredictions, setIsLoadingPredictions] = useState(false);
  const [approvedPartSkus, setApprovedPartSkus] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form states
  const [newName, setNewName] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newCategory, setNewCategory] = useState('Brakes');
  const [newStock, setNewStock] = useState('10');
  const [newMin, setNewMin] = useState('5');
  const [newPrice, setNewPrice] = useState('150');

  const filteredInventory = fuzzySearch(inventory, searchQuery, (item: any) => [
    item.name,
    item.sku,
    item.category
  ]);

  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSku.trim()) return;

    const stockVal = parseInt(newStock) || 0;
    const minVal = parseInt(newMin) || 0;
    let computedStatus = 'In Stock';
    if (stockVal === 0) computedStatus = 'Out of Stock';
    else if (stockVal <= minVal) computedStatus = 'Low Stock';

    const newPart = {
      id: String(Date.now()),
      sku: newSku.toUpperCase(),
      name: newName,
      category: newCategory,
      stock: stockVal,
      min: minVal,
      price: parseFloat(newPrice) || 0,
      status: computedStatus
    };

    setInventory([newPart, ...inventory]);
    setIsModalOpen(false);

    // reset fields
    setNewName('');
    setNewSku('');
    setNewCategory('Brakes');
    setNewStock('10');
    setNewMin('5');
    setNewPrice('150');
  };

  const runSeasonalAnalysis = async () => {
    setIsLoadingPredictions(true);
    setToastMessage("Accessing historical work logs in SALIS database...");
    
    try {
      const result = await getReplenishmentPredictions(inventory, HISTORICAL_JOBS);
      setPredictiveData(result);
      setToastMessage("AI forecasting complete for Saudi region.");
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err) {
      console.error(err);
      setToastMessage("Error occurred compiling predictions.");
      setTimeout(() => setToastMessage(null), 3000);
    } finally {
      setIsLoadingPredictions(false);
    }
  };

  const handleApproveReplenishment = (sku: string, qty: number) => {
    setInventory(prev => prev.map(item => {
      if (item.sku === sku) {
        const addedStock = item.stock + qty;
        let computedStatus = 'In Stock';
        if (addedStock === 0) computedStatus = 'Out of Stock';
        else if (addedStock <= item.min) computedStatus = 'Low Stock';
        
        return {
          ...item,
          stock: addedStock,
          status: computedStatus
        };
      }
      return item;
    }));
    setApprovedPartSkus(prev => [...prev, sku]);
    setToastMessage(`Draft order approved for ${sku}! Added +${qty} units of stock.`);
    setTimeout(() => setToastMessage(null), 4000);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Spare Parts Inventory</h1>
          <p className="text-sm text-gray-500">Track SKUs, stock levels, and procurement requirements.</p>
        </div>
        <div className="flex space-x-3">
          <button className="flex items-center px-4 py-2.5 bg-white border border-gray-200 rounded-2xl text-sm font-semibold hover:bg-gray-50 shadow-sm cursor-pointer">
             Procurement Order
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-semibold hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all active:scale-95 cursor-pointer"
          >
            <Plus size={18} className="mr-2" />
            Add Part
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl"><Package size={24} /></div>
            <span className="flex items-center text-xs font-bold text-green-600"><ArrowUpRight size={14} className="mr-1" /> 12%</span>
          </div>
          <h3 className="text-sm font-medium text-gray-500">Total SKU Items</h3>
          <p className="text-2xl font-bold text-gray-900 mt-1">4,285</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-red-50 text-red-600 rounded-2xl"><AlertTriangle size={24} /></div>
            <span className="flex items-center text-xs font-bold text-red-600"><ArrowUpRight size={14} className="mr-1" /> 5</span>
          </div>
          <h3 className="text-sm font-medium text-gray-500">Low Stock Alerts</h3>
          <p className="text-2xl font-bold text-gray-900 mt-1">24</p>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-50 text-green-600 rounded-2xl"><Package size={24} /></div>
            <span className="flex items-center text-xs font-bold text-gray-400"><ArrowDownRight size={14} className="mr-1" /> 2%</span>
          </div>
          <h3 className="text-sm font-medium text-gray-500">Inventory Value</h3>
          <p className="text-2xl font-bold text-gray-900 mt-1">SAR 1.2M</p>
        </div>
      </div>

      {/* Floating Status Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[120] bg-gray-900 text-white px-5 py-3 rounded-2xl flex items-center shadow-xl space-x-3 transition-all animate-bounce">
          {isLoadingPredictions ? (
            <RefreshCw size={18} className="animate-spin text-blue-400" />
          ) : (
            <CheckCircle2 size={18} className="text-green-400" />
          )}
          <span className="text-xs font-bold font-mono">{toastMessage}</span>
        </div>
      )}

      {/* Predictive Inventory replenishment control center */}
      <div className="border border-purple-100 bg-[#fafbfe] rounded-[2.5rem] p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="bg-gradient-to-r from-blue-600 to-purple-600 text-[10px] text-white px-2.5 py-1 rounded-full font-bold uppercase tracking-wider flex items-center shadow-sm">
                <Sparkles size={11} className="mr-1 animate-pulse" />
                AI Smart Replenishment Active
              </span>
              <span className="text-gray-400 text-xs font-semibold">Saudi Arabia Zone</span>
            </div>
            <h2 className="text-lg font-bold text-gray-950 font-montserrat mt-2">Seasonal Run-Out & Replenishment Alerts</h2>
            <p className="text-xs text-gray-500">Cross-analyzes heat indices, regional dust warnings, and historical work cards to secure inventory before seasonal runout occurs.</p>
          </div>

          {!predictiveData && !isLoadingPredictions && (
            <button
              onClick={runSeasonalAnalysis}
              className="px-6 py-3.5 bg-gradient-to-r from-blue-600 to-purple-700 hover:from-blue-700 hover:to-purple-800 text-white text-xs font-bold rounded-2xl flex items-center shadow-lg shadow-blue-100 hover:shadow-purple-100 transition-all cursor-pointer transform active:scale-95"
            >
              <Sparkles size={16} className="mr-2 animate-spin" />
              Forecast Seasonal Demand Surcharges
            </button>
          )}

          {predictiveData && !isLoadingPredictions && (
            <button
              onClick={runSeasonalAnalysis}
              className="px-5 py-2.5 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-bold rounded-xl flex items-center transition-all cursor-pointer"
            >
              <RefreshCw size={14} className="mr-2" />
              Refresh Predictions
            </button>
          )}
        </div>

        {/* Loading simulation layout */}
        {isLoadingPredictions && (
          <div className="bg-white rounded-3xl border border-gray-150 p-12 text-center space-y-4 shadow-sm animate-pulse">
            <div className="relative w-12 h-12 mx-auto">
              <RefreshCw size={44} className="text-blue-500 animate-spin absolute inset-0" />
              <div className="w-12 h-12 rounded-full border-4 border-dashed border-purple-500 animate-ping absolute inset-0 opacity-40"></div>
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800 font-montserrat">Parsing AI Model Context</p>
              <p className="text-xs text-gray-400 mt-1 font-mono max-w-md mx-auto">Scanning 1,420 historical work cards for heatwave AC breakages, intense summer shear lubrication cycles, and air particle storm choking patterns...</p>
            </div>
            <div className="w-32 h-1.5 bg-gray-100 rounded-full mx-auto overflow-hidden">
              <div className="h-full bg-blue-600 rounded-full w-2/3 animate-infinite-loading"></div>
            </div>
          </div>
        )}

        {/* Empty state dashboard info */}
        {!predictiveData && !isLoadingPredictions && (
          <div className="bg-white rounded-[2rem] border border-gray-100 p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-start space-x-4">
              <div className="p-4 bg-orange-50 text-orange-600 rounded-2xl shrink-0">
                <Sun size={28} className="animate-spin text-orange-500" style={{ animationDuration: '15s' }} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-gray-800">No active run-out forecasts computed</h4>
                <p className="text-xs text-gray-500 max-w-xl">SALIS forecasting uses local meteorological patterns (e.g. summer heat peaks exceeding 48°C or Autumn/Spring sand deposits) to alert you 14-30 days before parts go completely Out of Stock.</p>
              </div>
            </div>
            <div className="flex space-x-2 shrink-0">
              <div className="py-2.5 px-4 bg-blue-50/50 rounded-xl text-center">
                <p className="text-sm font-bold text-blue-600 font-mono">1.4K+</p>
                <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest">Logs Ready</p>
              </div>
              <div className="py-2.5 px-4 bg-purple-50/50 rounded-xl text-center">
                <p className="text-sm font-bold text-purple-600 font-mono">100%</p>
                <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest">Saudi Adjusted</p>
              </div>
            </div>
          </div>
        )}

        {/* Show Predictive Results! */}
        {predictiveData && !isLoadingPredictions && (
          <div className="space-y-6">
            {/* AI Global advice banner */}
            <div className="p-5 bg-blue-50/50 border border-blue-100 rounded-2xl flex items-start space-x-3.5">
              <Sparkles size={20} className="text-blue-600 shrink-0 mt-0.5 animate-pulse" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-blue-800 uppercase tracking-wider font-mono">Local Strategic Insight Guideline</h4>
                <p className="text-xs text-blue-900 leading-relaxed">{predictiveData.insights}</p>
              </div>
            </div>

            {/* Individual Prediction Alerts Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {predictiveData.alerts.map((alert: any, idx: number) => {
                const isApproved = approvedPartSkus.includes(alert.partSku);
                const matchingItem = inventory.find(i => i.sku === alert.partSku);
                const currentStock = matchingItem ? matchingItem.stock : 0;
                
                // Color mapping for urgency level
                let urgencyBadgeColor = "bg-orange-50 text-orange-700 border-orange-100";
                if (alert.urgencyLevel?.toLowerCase() === 'urgent') {
                  urgencyBadgeColor = "bg-red-50 text-red-700 border-red-100 font-bold animate-pulse";
                } else if (alert.urgencyLevel?.toLowerCase() === 'medium') {
                  urgencyBadgeColor = "bg-blue-50 text-blue-700 border-blue-100";
                }

                return (
                  <div 
                    key={idx} 
                    className={`bg-white rounded-3xl p-5 border border-gray-150 shadow-sm relative overflow-hidden transition-all hover:-translate-y-0.5 duration-200 ${
                      isApproved ? 'opacity-85 border-green-200 bg-green-50/10' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className={`text-[9px] uppercase tracking-widest font-bold px-2.5 py-1 rounded-full border ${urgencyBadgeColor}`}>
                        {alert.urgencyLevel || "High Alert"}
                      </span>
                      <div className="flex items-center text-xs text-gray-500 font-mono">
                        <Clock size={12} className="mr-1" />
                        Runout: <span className="font-bold text-red-600 ml-1">{alert.estimatedRunOutDays} days</span>
                      </div>
                    </div>

                    <div className="space-y-1 mb-4">
                      <h4 className="text-xs font-mono text-blue-600">{alert.partSku}</h4>
                      <h3 className="text-sm font-bold text-gray-900 font-montserrat truncate">{alert.partName}</h3>
                      <div className="flex items-center space-x-1.5 pt-1">
                        <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md flex items-center">
                          <TrendingUp size={12} className="mr-1" />
                          +{alert.predictedDemandIncreasePct}% Surge
                        </span>
                        <span className="text-[10px] text-gray-400 font-bold uppercase">Demand Shift</span>
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 leading-relaxed mb-5 h-[4.5rem] overflow-y-auto no-scrollbar pt-1 pr-1 border-t border-dashed border-gray-100">
                      {alert.seasonalReason}
                    </p>

                    <div className="bg-gray-50 border border-gray-100 rounded-2xl p-3 flex items-center justify-between mb-4">
                      <div className="space-y-0.5">
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Current / Recommended</p>
                        <div className="flex items-baseline space-x-2">
                          <span className="text-xs font-bold text-gray-800">{currentStock} pcs</span>
                          <span className="text-xs text-gray-400">→</span>
                          <span className="text-xs font-bold text-green-700 font-mono">+{alert.recommendedOrderQty} pcs</span>
                        </div>
                      </div>
                      
                      {matchingItem?.stock === 0 && (
                        <span className="text-[9px] font-bold bg-red-100 text-red-800 px-2 py-0.5 rounded uppercase">OUT</span>
                      )}
                    </div>

                    {isApproved ? (
                      <div className="w-full py-2.5 bg-green-50 text-green-700 rounded-xl text-xs font-bold flex items-center justify-center border border-green-200">
                        <CheckCircle2 size={14} className="mr-1.5" />
                        Draft Transmitted
                      </div>
                    ) : (
                      <button
                        onClick={() => handleApproveReplenishment(alert.partSku, alert.recommendedOrderQty)}
                        className="w-full py-3.5 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-gray-800 active:scale-95 transition-all text-center flex items-center justify-center cursor-pointer shadow-md"
                      >
                        Approve Procurement Draft
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b bg-gray-50/50 flex items-center justify-between">
           <div className="flex items-center bg-white border border-gray-200 rounded-2xl px-4 py-2 w-96 focus-within:ring-2 focus-within:ring-blue-500 transition-all">
              <Search size={18} className="text-gray-400" />
              <input 
                type="text" 
                placeholder="Search SKU or Part Name..." 
                className="ml-3 text-sm outline-none w-full" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
           </div>
           <button className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50"><Filter size={18} /></button>
        </div>

        <table className="w-full text-left">
          <thead>
            <tr className="text-[10px] text-gray-400 font-bold uppercase tracking-widest bg-white">
              <th className="px-8 py-4">Part Details</th>
              <th className="px-8 py-4">Category</th>
              <th className="px-8 py-4">Stock Level</th>
              <th className="px-8 py-4 text-right">Unit Price</th>
              <th className="px-8 py-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredInventory.length > 0 ? filteredInventory.map((item) => (
              <tr key={item.id} className="hover:bg-gray-50 transition-colors group">
                <td className="px-8 py-5">
                   <p className="text-sm font-bold text-gray-900">{item.name}</p>
                   <p className="text-xs font-mono text-blue-600 mt-0.5">{item.sku}</p>
                </td>
                <td className="px-8 py-5">
                  <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-3 py-1 rounded-full">{item.category}</span>
                </td>
                <td className="px-8 py-5">
                  <div className="w-48">
                    <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 mb-1 uppercase">
                      <span>{item.stock} / {item.min} Min</span>
                      <span>{Math.min(100, Math.round((item.stock / item.min) * 100))}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${item.stock <= item.min ? (item.stock === 0 ? 'bg-red-500' : 'bg-orange-500') : 'bg-green-500'}`}
                        style={{ width: `${Math.min(100, (item.stock / item.min) * 100)}%` }}
                      ></div>
                    </div>
                  </div>
                </td>
                <td className="px-8 py-5 text-right font-montserrat font-bold text-gray-900">
                  {formatCurrency(item.price)}
                </td>
                <td className="px-8 py-5">
                   <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                     item.status === 'In Stock' ? 'bg-green-100 text-green-700' : 
                     item.status === 'Low Stock' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'
                   }`}>
                     {item.status}
                   </span>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={5} className="px-8 py-12 text-center text-gray-400 text-sm italic">
                  No inventory items match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add Part Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-lg p-8 shadow-2xl relative animate-in zoom-in-95 duration-200 border border-gray-100">
            <button 
              onClick={() => setIsModalOpen(false)}
              className="absolute right-6 top-6 p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-150 rounded-full transition-all"
            >
              <X size={20} />
            </button>
            <div className="mb-6">
              <h3 className="text-xl font-bold text-gray-900 font-montserrat flex items-center">
                <Package size={22} className="text-blue-600 mr-2" />
                Add Spare Part
              </h3>
              <p className="text-xs text-gray-500 mt-1">Register a new stock keeping unit (SKU) into database catalog.</p>
            </div>
            
            <form onSubmit={handleAddPart} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Part SKU Number *</label>
                  <input 
                    type="text" 
                    required
                    value={newSku} 
                    onChange={e => setNewSku(e.target.value)}
                    placeholder="e.g. BK-TOY-221"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Category</label>
                  <select 
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Brakes">Brakes & Chassis</option>
                    <option value="Fluids">Fluids & Lubricants</option>
                    <option value="Filters">Air & Fuel Filters</option>
                    <option value="Engine">Engine Parts</option>
                    <option value="Electrical">Electrical components</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Part Model Description *</label>
                <input 
                  type="text" 
                  required
                  value={newName} 
                  onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Brake Pads (Rear) - Land Cruiser"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Initial Stock</label>
                  <input 
                    type="number" 
                    required
                    value={newStock} 
                    onChange={e => setNewStock(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Min Trigger Info</label>
                  <input 
                    type="number" 
                    required
                    value={newMin} 
                    onChange={e => setNewMin(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Unit Price (SAR)</label>
                  <input 
                    type="number" 
                    required
                    value={newPrice} 
                    onChange={e => setNewPrice(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-montserrat font-bold text-gray-700"
                  />
                </div>
              </div>

              <div className="flex space-x-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100"
                >
                  Save spare item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
