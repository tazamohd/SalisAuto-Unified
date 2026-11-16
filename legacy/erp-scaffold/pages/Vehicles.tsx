
import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Plus, 
  Car, 
  Settings, 
  ShieldCheck, 
  Gauge, 
  ChevronRight, 
  Sparkles, 
  History as HistoryIcon, 
  Wrench, 
  BrainCircuit,
  X,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { getPredictiveMaintenance } from '../services/geminiService';
import { fuzzySearch } from '../utils';

const INITIAL_VEHICLES = [
  { id: '1', make: 'Toyota', model: 'Camry', year: 2020, plate: 'AAA-1234', vin: 'JTEKB1FX...882', owner: 'Ahmed Al-Qahtani', mileage: 45200, status: 'In Service', color: 'Silver' },
  { id: '2', make: 'Nissan', model: 'Altima', year: 2019, plate: 'RRR-9988', vin: '1N4AL3AP...101', owner: 'Sarah Miller', mileage: 112000, status: 'Ready', color: 'White' },
  { id: '3', make: 'Mercedes', model: 'S-Class', year: 2022, plate: 'BENZ-500', vin: 'WDD223...449', owner: 'Hassan Bin Ali', mileage: 8400, status: 'Awaiting Parts', color: 'Black' },
  { id: '4', make: 'Ford', model: 'F-150', year: 2021, plate: 'TRK-001', vin: '1FTFW1E...332', owner: 'Fleet Management', mileage: 34000, status: 'In Service', color: 'Blue' },
];

const MOCK_HISTORY = [
  "40,000km: Oil change, Filter replacement, Brake pad inspection.",
  "35,000km: Tire rotation, wheel alignment check.",
  "30,000km: Major service, spark plug replacement, brake fluid flush."
];

export const Vehicles: React.FC = () => {
  const [vehicles, setVehicles] = useState(INITIAL_VEHICLES);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form states
  const [newMake, setNewMake] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newYear, setNewYear] = useState('2024');
  const [newPlate, setNewPlate] = useState('');
  const [newVin, setNewVin] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newMileage, setNewMileage] = useState('0');
  const [newColor, setNewColor] = useState('Black');

  const filteredVehicles = fuzzySearch(vehicles, searchTerm, (v: any) => [
    v.make,
    v.model,
    v.plate,
    v.vin,
    v.owner
  ]);

  const handleRegisterVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMake.trim() || !newModel.trim()) return;

    const newVeh = {
      id: String(Date.now()),
      make: newMake,
      model: newModel,
      year: parseInt(newYear) || 2024,
      plate: newPlate || 'N/A',
      vin: newVin || 'N/A',
      owner: newOwner || 'Walk-in Customer',
      mileage: parseInt(newMileage) || 0,
      status: 'Ready',
      color: newColor
    };

    setVehicles([newVeh, ...vehicles]);
    setIsModalOpen(false);
    
    // reset form fields
    setNewMake('');
    setNewModel('');
    setNewYear('2024');
    setNewPlate('');
    setNewVin('');
    setNewOwner('');
    setNewMileage('0');
    setNewColor('Black');
  };

  const handleAnalyze = async (vehicle: any) => {
    setIsAnalyzing(true);
    setAiAnalysis(null);
    const historyString = MOCK_HISTORY.join("\n");
    const result = await getPredictiveMaintenance(historyString);
    setAiAnalysis(result);
    setIsAnalyzing(false);
  };

  // Reset analysis when changing vehicles
  useEffect(() => {
    setAiAnalysis(null);
  }, [selectedVehicle]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Vehicle Registry</h1>
          <p className="text-sm text-gray-500">Track and manage {vehicles.length} customer vehicles.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-5 py-2.5 bg-[#0a0f1a] text-white rounded-2xl text-sm font-semibold hover:bg-black shadow-lg shadow-gray-200 transition-all active:scale-95 cursor-pointer"
        >
          <Plus size={18} className="mr-2" />
          Register Vehicle
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Vehicle List */}
        <div className={`${selectedVehicle ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-6 transition-all duration-300`}>
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b flex items-center justify-between">
              <div className="flex items-center bg-gray-50 rounded-2xl px-4 py-2 w-full max-w-md focus-within:ring-2 focus-within:ring-blue-500 transition-all">
                <Search size={18} className="text-gray-400" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by Plate, VIN, or Owner..." 
                  className="ml-3 bg-transparent text-sm outline-none w-full" 
                />
              </div>
            </div>

            <div className={`grid grid-cols-1 ${selectedVehicle ? 'md:grid-cols-1' : 'md:grid-cols-2'} gap-0 divide-x divide-y divide-gray-50`}>
              {filteredVehicles.map((v) => (
                <div 
                  key={v.id} 
                  onClick={() => setSelectedVehicle(v)}
                  className={`p-8 hover:bg-gray-50 transition-colors group cursor-pointer relative ${selectedVehicle?.id === v.id ? 'bg-blue-50/50' : ''}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-6">
                      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                        selectedVehicle?.id === v.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400 group-hover:bg-blue-100 group-hover:text-blue-600'
                      }`}>
                        <Car size={32} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 font-montserrat">{v.make} {v.model}</h3>
                        <div className="flex items-center space-x-3 mt-1">
                          <span className="px-2 py-0.5 bg-yellow-100 text-yellow-800 text-[10px] font-bold rounded uppercase tracking-wider shadow-sm border border-yellow-200">{v.plate}</span>
                          <span className="text-xs text-gray-400">{v.year} Model</span>
                        </div>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                      v.status === 'In Service' ? 'bg-blue-100 text-blue-700' : 
                      v.status === 'Ready' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                    }`}>
                      {v.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mt-6">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Mileage</p>
                      <div className="flex items-center font-bold text-xs text-gray-900">
                        <Gauge size={12} className="mr-1.5 text-gray-400" />
                        {v.mileage.toLocaleString()} km
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">VIN</p>
                      <div className="flex items-center font-mono text-[10px] text-blue-600 font-bold truncate">
                        <ShieldCheck size={12} className="mr-1.5 text-blue-400" />
                        {v.vin}
                      </div>
                    </div>
                    <div className="space-y-1 text-right">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Owner</p>
                      <div className="text-xs font-bold text-gray-900 truncate">
                        {v.owner}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredVehicles.length === 0 && (
              <div className="p-16 text-center space-y-4 max-w-sm mx-auto animate-in fade-in duration-300">
                <Car size={40} className="text-gray-300 mx-auto animate-pulse" />
                <h3 className="text-sm font-bold text-gray-800">No matching vehicles found</h3>
                <p className="text-xs text-gray-400">Try adjusting your plate, VIN, or owner query to locate the vehicle.</p>
              </div>
            )}
          </div>
        </div>

        {/* Vehicle Detail Sidebar */}
        {selectedVehicle && (
          <div className="lg:col-span-1 space-y-6 animate-in slide-in-from-right duration-500">
            <div className="bg-white rounded-[2rem] border border-gray-100 shadow-xl overflow-hidden sticky top-24">
              <div className="p-8 border-b bg-gray-50/50 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="p-3 bg-white rounded-2xl shadow-sm border border-gray-100">
                    <Car size={24} className="text-blue-600" />
                  </div>
                  <div>
                    <h2 className="font-bold text-gray-900 font-montserrat">{selectedVehicle.make} {selectedVehicle.model}</h2>
                    <p className="text-xs text-gray-500">{selectedVehicle.year} • {selectedVehicle.color}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedVehicle(null)}
                  className="p-2 hover:bg-white hover:shadow-sm rounded-full text-gray-400 transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-8 space-y-8">
                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-gray-50 rounded-2xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Total Jobs</p>
                    <p className="text-lg font-bold text-gray-900">14</p>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-2xl">
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Last Visit</p>
                    <p className="text-lg font-bold text-gray-900">12 May</p>
                  </div>
                </div>

                {/* Predictive Maintenance Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-blue-600">
                      <BrainCircuit size={18} />
                      <h3 className="font-bold text-sm font-montserrat uppercase tracking-tight">AI Predictive Maintenance</h3>
                    </div>
                    {!aiAnalysis && !isAnalyzing && (
                      <button 
                        onClick={() => handleAnalyze(selectedVehicle)}
                        className="flex items-center px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-bold hover:bg-blue-100 transition-colors uppercase tracking-widest"
                      >
                        <Sparkles size={12} className="mr-1.5" />
                        Run Analysis
                      </button>
                    )}
                  </div>

                  <div className={`rounded-2xl border transition-all duration-500 overflow-hidden ${
                    aiAnalysis ? 'bg-blue-50/30 border-blue-100 p-6' : 'bg-gray-50 border-dashed border-gray-200 p-8 flex flex-col items-center justify-center text-center'
                  }`}>
                    {isAnalyzing ? (
                      <div className="space-y-4 w-full">
                        <div className="flex items-center justify-center space-x-3 mb-2">
                           <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></div>
                           <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce delay-75"></div>
                           <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce delay-150"></div>
                        </div>
                        <p className="text-xs text-gray-400 font-medium">Gemini is analyzing service history...</p>
                        <div className="h-2 bg-gray-200 rounded-full w-full overflow-hidden">
                           <div className="h-full bg-blue-600 animate-progress w-full"></div>
                        </div>
                      </div>
                    ) : aiAnalysis ? (
                      <div className="animate-in fade-in slide-in-from-top-2 duration-500">
                        <div className="prose prose-sm prose-blue max-w-none">
                          <p className="text-xs text-gray-700 leading-relaxed font-inter whitespace-pre-wrap italic">
                            {aiAnalysis}
                          </p>
                        </div>
                        <div className="mt-6 pt-4 border-t border-blue-100/50 flex items-center space-x-2 text-[10px] font-bold text-blue-500 uppercase tracking-widest">
                          <ShieldCheck size={12} />
                          <span>Generated by Gemini-3 Flash</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <Sparkles size={32} className="text-gray-200 mx-auto" />
                        <p className="text-xs text-gray-400 max-w-[200px] leading-relaxed">
                          Analyze history to predict upcoming maintenance tasks and parts requirements.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Recent Service History */}
                <div className="space-y-4">
                  <div className="flex items-center space-x-2 text-gray-900">
                    <HistoryIcon size={18} />
                    <h3 className="font-bold text-sm font-montserrat uppercase tracking-tight">Recent Service</h3>
                  </div>
                  <div className="space-y-3">
                    {MOCK_HISTORY.map((h, i) => (
                      <div key={i} className="flex items-start space-x-4 p-4 rounded-2xl border border-gray-50 hover:border-gray-100 transition-colors">
                        <div className="p-2 bg-gray-50 text-gray-400 rounded-lg">
                          <Wrench size={14} />
                        </div>
                        <p className="text-xs text-gray-600 font-medium leading-relaxed">{h}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4">
                  <button className="w-full py-4 bg-[#0a0f1a] text-white rounded-2xl text-sm font-bold shadow-xl shadow-gray-200 hover:bg-black transition-all active:scale-[0.98] flex items-center justify-center">
                    <Calendar size={18} className="mr-2" />
                    Book Next Service
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Register Vehicle Modal */}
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
                <Car size={22} className="text-[#0a0f1a] mr-2" />
                Register Vehicle
              </h3>
              <p className="text-xs text-gray-500 mt-1">Add a new customer vehicle to the central registry.</p>
            </div>
            
            <form onSubmit={handleRegisterVehicle} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Brand / Make *</label>
                  <input 
                    type="text" 
                    required
                    value={newMake} 
                    onChange={e => setNewMake(e.target.value)}
                    placeholder="e.g. Toyota"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Model *</label>
                  <input 
                    type="text" 
                    required
                    value={newModel} 
                    onChange={e => setNewModel(e.target.value)}
                    placeholder="e.g. Camry"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Year</label>
                  <input 
                    type="number" 
                    value={newYear} 
                    onChange={e => setNewYear(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Plate Number</label>
                  <input 
                    type="text" 
                    value={newPlate} 
                    onChange={e => setNewPlate(e.target.value)}
                    placeholder="e.g. AAA-1234"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Color</label>
                  <input 
                    type="text" 
                    value={newColor} 
                    onChange={e => setNewColor(e.target.value)}
                    placeholder="e.g. Silver"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Vehicle Identification Number (VIN)</label>
                <input 
                  type="text" 
                  value={newVin} 
                  onChange={e => setNewVin(e.target.value)}
                  placeholder="e.g. JTEKB1FX000456112"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Owner Name</label>
                  <input 
                    type="text" 
                    value={newOwner} 
                    onChange={e => setNewOwner(e.target.value)}
                    placeholder="e.g. Ahmed Al-Qahtani"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Current Mileage (km)</label>
                  <input 
                    type="number" 
                    value={newMileage} 
                    onChange={e => setNewMileage(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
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
                  className="flex-1 py-3 bg-[#0a0f1a] text-white rounded-xl text-xs font-bold hover:bg-black transition-colors shadow-lg"
                >
                  Save Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes progress {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-progress {
          animation: progress 1.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};
