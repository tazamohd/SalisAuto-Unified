
import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { 
  Plus, 
  ArrowDownToLine, 
  Search, 
  Calendar,
  Wallet,
  ArrowRightLeft,
  PieChart,
  History,
  ArrowRight,
  X
} from 'lucide-react';
import { formatCurrency } from '../utils';

const INITIAL_ACCOUNTS = [
  { id: '1', code: '1001', name: 'Petty Cash', type: 'Asset', balance: 5000 },
  { id: '2', code: '1002', name: 'Main Bank Account', type: 'Asset', balance: 245000.50 },
  { id: '3', code: '2001', name: 'VAT Liability (15%)', type: 'Liability', balance: 12400 },
  { id: '4', code: '4001', name: 'Service Revenue', type: 'Revenue', balance: 85000 },
  { id: '5', code: '5001', name: 'Shop Labor Costs', type: 'Expense', balance: 32000 },
];

const INITIAL_JOURNAL_ENTRIES = [
  { id: 'JE-101', date: '2025-05-14', desc: 'Service Fee - Job #1204', debit: '1002', credit: '4001', amount: 1500 },
  { id: 'JE-102', date: '2025-05-14', desc: 'Spare Part Purchase - INV-55', debit: '5001', credit: '1002', amount: 800 },
  { id: 'JE-103', date: '2025-05-15', desc: 'VAT Payment Q1', debit: '2001', credit: '1002', amount: 5400 },
];

export const Accounting: React.FC = () => {
  const [location, setLocation] = useLocation();
  
  // Set active view based on current path
  const currentPathView = location === '/journal-entries' ? 'JE' : 'GL';
  const [activeView, setActiveView] = useState<'GL' | 'JE' | 'P&L' | 'History'>(currentPathView);

  const [accounts, setAccounts] = useState(INITIAL_ACCOUNTS);
  const [journalEntries, setJournalEntries] = useState(INITIAL_JOURNAL_ENTRIES);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form states
  const [newDesc, setNewDesc] = useState('');
  const [debitAccountCode, setDebitAccountCode] = useState('1002');
  const [creditAccountCode, setCreditAccountCode] = useState('4001');
  const [amountVal, setAmountVal] = useState('1000');

  useEffect(() => {
    if (location === '/journal-entries') {
      setActiveView('JE');
    } else if (location === '/general-ledger') {
      setActiveView('GL');
    }
  }, [location]);

  const handleViewChange = (view: 'GL' | 'JE' | 'P&L' | 'History') => {
    setActiveView(view);
    if (view === 'GL') setLocation('/general-ledger');
    if (view === 'JE') setLocation('/journal-entries');
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesc.trim()) return;

    const amt = parseFloat(amountVal) || 0;
    const nextId = `JE-${100 + journalEntries.length + 1}`;
    
    // Create Journal Entry Record
    const newEntry = {
      id: nextId,
      date: new Date().toISOString().split('T')[0],
      desc: newDesc,
      debit: debitAccountCode,
      credit: creditAccountCode,
      amount: amt
    };

    // Update Journal entries list
    setJournalEntries([newEntry, ...journalEntries]);

    // Perform dual ledger account balancing
    setAccounts(prevAccs => prevAccs.map(acc => {
      let updatedBal = acc.balance;
      
      // Debit processing
      if (acc.code === debitAccountCode) {
        if (acc.type === 'Asset' || acc.type === 'Expense') {
          updatedBal += amt;
        } else {
          updatedBal -= amt;
        }
      }
      
      // Credit processing
      if (acc.code === creditAccountCode) {
        if (acc.type === 'Asset' || acc.type === 'Expense') {
          updatedBal -= amt;
        } else {
          updatedBal += amt;
        }
      }

      return {
        ...acc,
        balance: updatedBal
      };
    }));

    setIsModalOpen(false);

    // reset forms
    setNewDesc('');
    setAmountVal('1000');
  };

  const filteredAccounts = accounts.filter(acc => 
    acc.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    acc.code.includes(searchQuery) ||
    acc.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredJournalEntries = journalEntries.filter(je => 
    je.desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
    je.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    je.debit.includes(searchQuery) ||
    je.credit.includes(searchQuery)
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Financial Accounting</h1>
          <p className="text-sm text-gray-500">Dual-entry bookkeeping compliant with Saudi ZATCA & IFRS.</p>
        </div>
        <div className="flex space-x-3">
          <button className="flex items-center px-4 py-2 border border-gray-200 rounded-xl hover:bg-gray-100 transition-colors text-sm font-semibold cursor-pointer">
            <ArrowDownToLine size={18} className="mr-2" />
            Export Report
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="flex items-center px-5 py-2.5 bg-[#0a0f1a] text-white rounded-2xl text-sm font-semibold hover:bg-black shadow-lg cursor-pointer"
          >
            <Plus size={18} className="mr-2" />
            Create Entry
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="col-span-1 bg-white rounded-3xl border border-gray-100 shadow-sm p-4 space-y-2 h-fit">
          {[
            { id: 'GL', label: 'General Ledger', icon: <Wallet size={18} /> },
            { id: 'JE', label: 'Journal Entries', icon: <ArrowRightLeft size={18} /> },
            { id: 'P&L', label: 'Profit & Loss', icon: <PieChart size={18} /> },
            { id: 'History', label: 'Audit Trail', icon: <History size={18} /> },
          ].map(view => (
            <button 
              key={view.id}
              onClick={() => handleViewChange(view.id as any)}
              className={`w-full flex items-center px-4 py-3 rounded-2xl transition-all border border-transparent cursor-pointer ${
                activeView === view.id ? 'bg-blue-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              <span className="mr-3">{view.icon}</span>
              <span className="font-semibold text-sm">{view.label}</span>
            </button>
          ))}
        </div>

        <div className="col-span-1 lg:col-span-3 space-y-6">
          <div className="flex items-center space-x-4">
             <div className="flex-1 bg-white border border-gray-100 rounded-2xl p-2 flex items-center px-4 shadow-sm">
                <Search className="text-gray-400" size={18} />
                <input 
                  type="text" 
                  placeholder={`Search ${activeView}...`} 
                  className="ml-2 outline-none w-full text-sm py-1.5" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
             </div>
             <button className="bg-white border border-gray-200 rounded-2xl p-3 hover:bg-gray-50 shadow-sm cursor-pointer"><Calendar size={18} /></button>
          </div>

          {activeView === 'GL' && (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs text-gray-400 font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">Account Code</th>
                    <th className="px-6 py-4">Account Name</th>
                    <th className="px-6 py-4">Type</th>
                    <th className="px-6 py-4 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredAccounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-gray-50 transition-colors group cursor-pointer">
                      <td className="px-6 py-5 font-mono text-xs text-blue-600 font-bold">{acc.code}</td>
                      <td className="px-6 py-5 text-sm font-bold text-gray-900">{acc.name}</td>
                      <td className="px-6 py-5">
                        <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          acc.type === 'Asset' ? 'bg-green-50 text-green-700' :
                          acc.type === 'Liability' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {acc.type}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-right font-montserrat font-bold text-gray-900">
                        {formatCurrency(acc.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeView === 'JE' && (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs text-gray-400 font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">Date & ID</th>
                    <th className="px-6 py-4">Description</th>
                    <th className="px-6 py-4">Accounts Involved</th>
                    <th className="px-6 py-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                   {filteredJournalEntries.map(entry => (
                     <tr key={entry.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-5">
                          <p className="text-sm font-bold text-gray-900">{entry.id}</p>
                          <p className="text-xs text-gray-400">{entry.date}</p>
                        </td>
                        <td className="px-6 py-5 text-sm text-gray-600">{entry.desc}</td>
                        <td className="px-6 py-5">
                           <div className="flex items-center text-xs space-x-2">
                              <span className="font-bold text-blue-600 font-mono">{entry.debit}</span>
                              <ArrowRight size={12} className="text-gray-300" />
                              <span className="font-bold text-gray-400 font-mono">{entry.credit}</span>
                           </div>
                        </td>
                        <td className="px-6 py-5 text-right font-bold text-gray-900 font-montserrat">
                           {formatCurrency(entry.amount)}
                        </td>
                     </tr>
                   ))}
                </tbody>
              </table>
            </div>
          )}

          {(activeView === 'P&L' || activeView === 'History') && (
            <div className="bg-white rounded-3xl border border-dashed border-gray-200 h-96 flex flex-col items-center justify-center p-8 text-center text-gray-400">
               <PieChart size={48} className="mb-4 opacity-20" />
               <p className="text-sm">Financial Report Generation in progress...</p>
               <button className="mt-4 px-6 py-2 bg-gray-100 text-gray-600 rounded-xl text-xs font-bold hover:bg-gray-200 transition-colors">Request Snapshot</button>
            </div>
          )}
        </div>
      </div>

      {/* Double-Entry Dialog Modal */}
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
                <ArrowRightLeft size={22} className="text-[#0a0f1a] mr-2" />
                Post Journal Entry
              </h3>
              <p className="text-xs text-gray-500 mt-1">Submit an audited double-entry transaction to update general ledgers automatically.</p>
            </div>
            
            <form onSubmit={handleCreateEntry} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Transaction Description *</label>
                <input 
                  type="text" 
                  required
                  value={newDesc} 
                  onChange={e => setNewDesc(e.target.value)}
                  placeholder="e.g. Service Charge - Lexus Maintenance"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">DR (Debit Account)</label>
                  <select 
                    value={debitAccountCode}
                    onChange={e => setDebitAccountCode(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  >
                    {accounts.map(acc => (
                      <option key={acc.id} value={acc.code}>{acc.code} - {acc.name} ({acc.type})</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">CR (Credit Account)</label>
                  <select 
                    value={creditAccountCode}
                    onChange={e => setCreditAccountCode(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  >
                    {accounts.map(acc => (
                      <option key={acc.id} value={acc.code}>{acc.code} - {acc.name} ({acc.type})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Posting Amount (SAR) *</label>
                <input 
                  type="number" 
                  required
                  value={amountVal} 
                  onChange={e => setAmountVal(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 font-montserrat font-bold text-gray-700"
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
                  className="flex-1 py-3 bg-[#0a0f1a] text-white rounded-xl text-xs font-bold hover:bg-black transition-colors shadow-lg"
                >
                  Post Audited Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
