
import React, { useState } from 'react';
import { Search, Filter, Plus, ChevronRight, MoreVertical, Wrench, ShieldAlert, X } from 'lucide-react';
import { JobStatus } from '../types';
import { formatCurrency, fuzzySearch } from '../utils';


const INITIAL_JOBS = [
  { id: '1', number: 'JOB-2025-001', customer: 'Ahmed Al-Farsi', vehicle: 'Toyota Camry 2020', status: JobStatus.InProgress, amount: 1250, tech: 'Khaled S.', desc: 'Routine inspection and front suspensions adjustment' },
  { id: '2', number: 'JOB-2025-002', customer: 'Sarah Johnson', vehicle: 'Nissan Altima 2019', status: JobStatus.Pending, amount: 850, tech: 'Mohammed A.', desc: 'Periodic check and spark plugs replacement' },
  { id: '3', number: 'JOB-2025-003', customer: 'Hassan Bin Ali', vehicle: 'Mercedes S-Class 2022', status: JobStatus.QC, amount: 4500, tech: 'Sami R.', desc: 'High-speed wheel vibration and brake pad fitment' },
  { id: '4', number: 'JOB-2025-004', customer: 'Business Fleet X', vehicle: 'Ford Transit 2021', status: JobStatus.Completed, amount: 620, tech: 'Khaled S.', desc: 'Oil change and gear calibration' },
];

const StatusBadge = ({ status }: { status: JobStatus }) => {
  const styles = {
    [JobStatus.Draft]: 'bg-gray-100 text-gray-700',
    [JobStatus.Pending]: 'bg-blue-100 text-blue-700',
    [JobStatus.InProgress]: 'bg-orange-100 text-orange-700',
    [JobStatus.QC]: 'bg-purple-100 text-purple-700',
    [JobStatus.Completed]: 'bg-green-100 text-green-700',
    [JobStatus.Invoiced]: 'bg-teal-100 text-teal-700',
  };
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${styles[status]}`}>
      {status}
    </span>
  );
};

export const JobCards: React.FC = () => {
  const [jobs, setJobs] = useState(INITIAL_JOBS);
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any>(null);

  // Modal forms
  const [newCustomer, setNewCustomer] = useState('');
  const [newVehicle, setNewVehicle] = useState('');
  const [newTech, setNewTech] = useState('Khaled S.');
  const [newAmount, setNewAmount] = useState('500');
  const [newDesc, setNewDesc] = useState('');

  const searchedJobs = fuzzySearch(jobs, searchQuery, (job: any) => [
    job.number,
    job.customer,
    job.vehicle,
    job.tech,
    job.desc
  ]);

  const filteredJobs = searchedJobs.filter(job => {
    if (activeTab === 'All') return true;
    if (activeTab === 'Active') return [JobStatus.InProgress, JobStatus.Pending].includes(job.status);
    if (activeTab === 'QC Pending') return job.status === JobStatus.QC;
    if (activeTab === 'Completed') return job.status === JobStatus.Completed;
    return true;
  });

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.trim() || !newVehicle.trim()) return;

    const jNo = `JOB202500${jobs.length + 1}`;
    const newJob = {
      id: String(Date.now()),
      number: jNo,
      customer: newCustomer,
      vehicle: newVehicle,
      status: JobStatus.Pending,
      amount: parseFloat(newAmount) || 0,
      tech: newTech,
      desc: newDesc || 'General diagnostics and repair work'
    };

    setJobs([newJob, ...jobs]);
    setIsModalOpen(false);

    // reset forms
    setNewCustomer('');
    setNewVehicle('');
    setNewAmount('500');
    setNewDesc('');
  };

  const updateJobStatus = (jobId: string, nextStatus: JobStatus) => {
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status: nextStatus } : j));
    if (selectedJob && selectedJob.id === jobId) {
      setSelectedJob(prev => ({ ...prev, status: nextStatus }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Service Job Cards</h1>
          <p className="text-sm text-gray-500">Manage work orders, assignments, and service lifecycle.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-semibold hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all active:scale-95 cursor-pointer"
        >
          <Plus size={18} className="mr-2" />
          Create Job Card
        </button>
      </div>

      <div className="flex items-center space-x-2 bg-white p-1 rounded-2xl border border-gray-100 w-fit">
        {['All', 'Active', 'QC Pending', 'Completed'].map(tab => (
          <button 
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === tab ? 'bg-[#0a0f1a] text-white shadow-md' : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center bg-white border border-gray-200 rounded-2xl px-4 py-2 w-80 focus-within:ring-2 focus-within:ring-blue-500 transition-all">
            <Search size={16} className="text-gray-400" />
            <input 
              type="text" 
              placeholder="Search by Job # or Name..." 
              className="ml-2 text-sm outline-none w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex space-x-2">
            <button className="p-2 border rounded-xl hover:bg-gray-100"><Filter size={18} /></button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-xs text-gray-400 font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Job Number</th>
                <th className="px-6 py-4">Customer & Vehicle</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Technician</th>
                <th className="px-6 py-4 text-right">Estimate</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredJobs.length > 0 ? filteredJobs.map((job) => (
                <tr 
                  key={job.id} 
                  onClick={() => setSelectedJob(job)}
                  className="hover:bg-gray-50/80 transition-colors group cursor-pointer"
                >
                  <td className="px-6 py-5">
                    <p className="text-sm font-bold text-gray-900">{job.number}</p>
                    <span className="text-[10px] text-gray-400">Created 2h ago</span>
                  </td>
                  <td className="px-6 py-5">
                    <p className="text-sm font-semibold text-gray-900">{job.customer}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{job.vehicle}</p>
                  </td>
                  <td className="px-6 py-5">
                    <StatusBadge status={job.status} />
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center">
                      <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-bold mr-2">KS</div>
                      <span className="text-sm text-gray-700">{job.tech}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <p className="text-sm font-bold text-gray-900 font-montserrat">{formatCurrency(job.amount)}</p>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex items-center justify-end space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"><ChevronRight size={18} /></button>
                      <button className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"><MoreVertical size={18} /></button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400 text-sm italic">
                    No job cards found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Job Card Modal */}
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
                <Plus size={22} className="text-blue-600 mr-2" />
                Create Job Card
              </h3>
              <p className="text-xs text-gray-500 mt-1">Open a new work order for a customer vehicle.</p>
            </div>
            
            <form onSubmit={handleCreateJob} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Customer Name *</label>
                <input 
                  type="text" 
                  required
                  value={newCustomer} 
                  onChange={e => setNewCustomer(e.target.value)}
                  placeholder="e.g. Faisal bin Abdulaziz"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Vehicle Details (Make, Model, Year) *</label>
                <input 
                  type="text" 
                  required
                  value={newVehicle} 
                  onChange={e => setNewVehicle(e.target.value)}
                  placeholder="e.g. Lexus LS 500 2021"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center justify-between">
                    <span>Lead Technician Assignment</span>
                    <span className="text-blue-600 font-bold normal-case font-mono animate-pulse">
                      Best choice: {(() => {
                        const counts: Record<string, number> = { 'Khaled S.': 0, 'Mohammed A.': 0, 'Sami R.': 0 };
                        jobs.forEach(j => {
                          if (j.status !== 'Completed' && j.status !== 'Invoiced') {
                            counts[j.tech] = (counts[j.tech] || 0) + 1;
                          }
                        });
                        return Object.entries(counts).sort((a, b) => a[1] - b[1])[0][0];
                      })()}
                    </span>
                  </label>
                  <select 
                    value={newTech}
                    onChange={e => setNewTech(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  >
                    {['Khaled S.', 'Mohammed A.', 'Sami R.'].map(name => {
                      const activeLoad = jobs.filter(j => j.tech === name && j.status !== 'Completed' && j.status !== 'Invoiced').length;
                      return (
                        <option key={name} value={name}>
                          {name} — {activeLoad} In-Progress Jobs {activeLoad === 0 ? '⚡ (Idle)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Est. Amount (SAR)</label>
                  <input 
                    type="number" 
                    value={newAmount} 
                    onChange={e => setNewAmount(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Job Diagnosis Description</label>
                <textarea 
                  value={newDesc} 
                  onChange={e => setNewDesc(e.target.value)}
                  placeholder="Describe engine issues, symptoms, or maintenance steps..."
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 h-20 resize-none"
                />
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
                  Create Work Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View/Edit Job Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-lg p-8 shadow-2xl relative animate-in zoom-in-95 duration-200 border border-gray-100">
            <button 
              onClick={() => setSelectedJob(null)}
              className="absolute right-6 top-6 p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-150 rounded-full transition-all"
            >
              <X size={20} />
            </button>
            <div className="mb-6">
              <div className="flex items-center space-x-2">
                <span className="text-xs bg-gray-100 font-bold px-2.5 py-1 rounded-md text-gray-600">{selectedJob.number}</span>
                <StatusBadge status={selectedJob.status} />
              </div>
              <h3 className="text-xl font-bold text-gray-900 font-montserrat mt-3">
                {selectedJob.customer}
              </h3>
              <p className="text-xs text-gray-500 mt-1">{selectedJob.vehicle}</p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-2xl">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Diagnosis / Job Description</p>
                <p className="text-sm text-gray-700 mt-1 leading-relaxed">
                  {selectedJob.desc || 'General diagnostic inspection, diagnostic scans, and visual inspection of chassis and suspension joints.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-2xl">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Lead Technician</p>
                  <p className="text-sm font-semibold text-gray-900 mt-1">{selectedJob.tech || 'Khaled S.'}</p>
                </div>
                <div className="p-4 bg-gray-50 rounded-2xl">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Service Cost</p>
                  <p className="text-sm font-bold text-blue-600 mt-1 font-montserrat">{formatCurrency(selectedJob.amount)}</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Transition Lifecycle State</label>
                <div className="grid grid-cols-3 gap-2">
                  {[JobStatus.Pending, JobStatus.InProgress, JobStatus.QC, JobStatus.Completed].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateJobStatus(selectedJob.id, st)}
                      className={`py-2 px-1 text-[11px] font-bold rounded-lg transition-all border ${
                        selectedJob.status === st 
                          ? 'bg-[#0a0f1a] text-white border-transparent shadow' 
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="pt-4 flex space-x-2">
                <button 
                  onClick={() => setSelectedJob(null)}
                  className="w-full py-3 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-black transition-colors"
                >
                  Close Window
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
