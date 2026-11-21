
import React, { useState } from 'react';
import { Wrench, ShieldCheck, AlertCircle, RefreshCw, MoreVertical, Search, Plus, X } from 'lucide-react';
import { fuzzySearch } from '../utils';

const INITIAL_TOOLS = [
  { id: '1', name: 'Snap-On ZEUS Diagnostic Scanner', category: 'Electronics', status: 'In Use', lastService: '2024-12-10', condition: 95 },
  { id: '2', name: 'Rotary 2-Post Lift (Bay 4)', category: 'Heavy Machinery', status: 'Operational', lastService: '2025-01-05', condition: 88 },
  { id: '3', name: 'Pneumatic Impact Wrench Set', category: 'Hand Tools', status: 'Maintenance Required', lastService: '2023-11-20', condition: 45 },
  { id: '4', name: 'Hunter Wheel Aligner', category: 'Machinery', status: 'Operational', lastService: '2025-02-14', condition: 92 },
];

export const Tools: React.FC = () => {
  const [tools, setTools] = useState(INITIAL_TOOLS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Form states
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Electronics');
  const [newStatus, setNewStatus] = useState('Operational');
  const [newCondition, setNewCondition] = useState('90');

  const handlePerformMaintenance = (id: string, name: string) => {
    setTools(prev => prev.map(t => {
      if (t.id === id) {
        return {
          ...t,
          status: 'Operational',
          condition: 100,
          lastService: new Date().toISOString().split('T')[0]
        };
      }
      return t;
    }));

    // Dispatch audit log (Feature 9)
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Asset Restructured / Serviced',
        target: name,
        user: 'Workshop Supervisor',
        level: 'Medium'
      }
    }));
  };

  const searchedTools = fuzzySearch(tools, searchQuery, (tool: any) => [
    tool.name,
    tool.category,
    tool.status
  ]);

  const filteredTools = searchedTools.filter((tool: any) => {
    if (activeCategory === 'All') return true;
    return tool.category === activeCategory;
  });

  const handleRegisterAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newTool = {
      id: String(Date.now()),
      name: newName,
      category: newCategory,
      status: newStatus,
      lastService: new Date().toISOString().split('T')[0],
      condition: parseInt(newCondition) || 90
    };

    setTools([newTool, ...tools]);
    setIsModalOpen(false);

    // reset fields
    setNewName('');
    setNewCategory('Electronics');
    setNewStatus('Operational');
    setNewCondition('90');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Tool & Asset Management</h1>
          <p className="text-sm text-gray-500">Track high-value garage equipment and maintenance schedules.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-5 py-2.5 bg-[#0a0f1a] text-white rounded-2xl text-sm font-semibold hover:bg-black shadow-lg cursor-pointer"
        >
          <Plus size={18} className="mr-2" />
          Register New Asset
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-center bg-gray-50 rounded-xl px-4 py-2 w-full max-w-md focus-within:ring-2 focus-within:ring-blue-500 transition-all border border-gray-100">
          <Search size={18} className="text-gray-400" />
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search equipment by name or category..." 
            className="ml-3 bg-transparent text-sm outline-none w-full border-none focus:ring-0 active:border-none focus:border-none" 
          />
        </div>
        <div className="flex space-x-2 overflow-x-auto no-scrollbar">
          {['All', 'Electronics', 'Heavy Machinery', 'Hand Tools', 'Machinery'].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeCategory === cat 
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-100' 
                  : 'bg-gray-50 text-gray-500 hover:bg-gray-100 border border-gray-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredTools.map(tool => (
          <div key={tool.id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-all group">
            <div className="flex justify-between items-start mb-6">
              <div className={`p-3 rounded-2xl ${
                tool.status === 'Operational' ? 'bg-green-50 text-green-600' :
                tool.status === 'In Use' ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'
               }`}>
                <Wrench size={24} />
              </div>
              <button className="p-1 text-gray-300 hover:text-gray-600"><MoreVertical size={20} /></button>
            </div>

            <h3 className="font-bold text-gray-900 mb-1 h-12 line-clamp-2">{tool.name}</h3>
            <p className="text-xs text-gray-400 mb-4">{tool.category}</p>

            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400 uppercase font-bold tracking-wider">Condition</span>
                <span className={`font-bold ${tool.condition > 80 ? 'text-green-600' : tool.condition > 50 ? 'text-orange-600' : 'text-red-600'}`}>
                  {tool.condition}%
                </span>
              </div>
              <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full ${tool.condition > 80 ? 'bg-green-500' : tool.condition > 50 ? 'bg-orange-500' : 'bg-red-500'}`}
                  style={{ width: `${tool.condition}%` }}
                ></div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-50 flex items-center justify-between">
              {tool.status === 'Maintenance Required' ? (
                <button 
                  onClick={() => handlePerformMaintenance(tool.id, tool.name)}
                  className="flex items-center text-[10px] font-extrabold text-red-600 uppercase bg-red-50 hover:bg-red-100 px-2.5 py-1.5 rounded-xl transition-all cursor-pointer border-none"
                >
                  <RefreshCw size={11} className="mr-1.5 animate-spin" style={{ animationDuration: '3s' }} />
                  Service Asset
                </button>
              ) : (
                <div className="flex items-center text-[10px] font-bold text-gray-400 uppercase">
                  <RefreshCw size={12} className="mr-1.5" />
                  Next: Jun 2025
                </div>
              )}
              <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase tracking-wider ${
                tool.status === 'Operational' ? 'bg-green-50 text-green-700' :
                tool.status === 'In Use' ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'
              }`}>
                {tool.status}
              </span>
            </div>
          </div>
        ))}
      </div>

      {filteredTools.length === 0 && (
        <div className="bg-white rounded-3xl border border-gray-100 p-16 text-center max-w-sm mx-auto space-y-4 shadow-sm animate-in fade-in duration-300">
          <Wrench size={40} className="text-gray-300 mx-auto animate-pulse" />
          <h3 className="text-sm font-bold text-gray-800">No matching assets found</h3>
          <p className="text-xs text-gray-400">Try adjusting your query or category filters to find the registered equipment.</p>
        </div>
      )}

      {/* Register Asset Modal */}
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
                <Wrench size={22} className="text-[#0a0f1a] mr-2" />
                Register High-Value Asset
              </h3>
              <p className="text-xs text-gray-500 mt-1">Register a high-value piece of diagnostic gear or heavy machinery.</p>
            </div>
            
            <form onSubmit={handleRegisterAsset} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Asset Name *</label>
                <input 
                  type="text" 
                  required
                  value={newName} 
                  onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Hunter Road Force Elite Balancer"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Category</label>
                  <select 
                    value={newCategory}
                    onChange={e => setNewCategory(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Electronics">Electronics & Scanners</option>
                    <option value="Heavy Machinery">Heavy Machinery & Lifts</option>
                    <option value="Hand Tools">Hand & Pneumatic Tools</option>
                    <option value="Machinery">Precision Aligners & Balancers</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Initial Status</label>
                  <select 
                    value={newStatus}
                    onChange={e => setNewStatus(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Operational">Operational</option>
                    <option value="In Use">In Use</option>
                    <option value="Maintenance Required">Maintenance Required</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Condition Index ({newCondition}%)</label>
                <div className="flex items-center space-x-4">
                  <input 
                    type="range" 
                    min="1" 
                    max="100"
                    value={newCondition} 
                    onChange={e => setNewCondition(e.target.value)}
                    className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <span className="text-sm font-bold text-gray-700 w-8">{newCondition}%</span>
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
                  Save Equipment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
