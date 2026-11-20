
import React, { useState } from 'react';
import { Search, UserPlus, Mail, Phone, MoreHorizontal, FileText, MapPin, X } from 'lucide-react';
import { formatCurrency, fuzzySearch } from '../utils';


const INITIAL_CUSTOMERS = [
  { id: '1', name: 'Ahmed Al-Qahtani', email: 'ahmed.q@email.com', phone: '+966 50 123 4567', nationalId: '1092...384', balance: -450, jobs: 3 },
  { id: '2', name: 'Sarah Miller', email: 'sarah.m@gmail.com', phone: '+966 55 987 6543', nationalId: '2301...112', balance: 0, jobs: 1 },
  { id: '3', name: 'Riyadh Logistics', email: 'fleet@riyadhlog.sa', phone: '+966 11 444 2222', nationalId: '7001...889', balance: 12500, jobs: 14 },
  { id: '4', name: 'Mohammed Bakr', email: 'm.bakr@work.com', phone: '+966 54 333 8888', nationalId: '1082...990', balance: -150, jobs: 2 },
];

export const Customers: React.FC = () => {
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNationalId, setNewNationalId] = useState('');
  const [newBalance, setNewBalance] = useState('0');
  const [newJobs, setNewJobs] = useState('0');

  const filteredCustomers = fuzzySearch(customers, searchTerm, (customer: any) => [
    customer.name,
    customer.email,
    customer.phone,
    customer.nationalId
  ]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    const newCustomer = {
      id: String(Date.now()),
      name: newName,
      email: newEmail || 'no-email@salisauto.sa',
      phone: newPhone || '+966 50 000 0000',
      nationalId: newNationalId || 'N/A',
      balance: parseFloat(newBalance) || 0,
      jobs: parseInt(newJobs) || 0
    };

    setCustomers([newCustomer, ...customers]);
    setIsModalOpen(false);
    
    // reset form fields
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setNewNationalId('');
    setNewBalance('0');
    setNewJobs('0');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Customer Registry</h1>
          <p className="text-sm text-gray-500">Manage {customers.length} registered clients and fleet accounts.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-semibold hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all active:scale-95 cursor-pointer"
        >
          <UserPlus size={18} className="mr-2" />
          Add New Customer
        </button>
      </div>

      <div className="flex items-center bg-white border border-gray-100 rounded-2xl px-4 py-3 shadow-sm w-full md:w-96">
        <Search size={18} className="text-gray-400" />
        <input 
          type="text" 
          placeholder="Search by name, ID, or phone..." 
          className="ml-3 text-sm outline-none w-full"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {filteredCustomers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredCustomers.map(customer => (
            <div key={customer.id} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm hover:shadow-md transition-all group">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl flex items-center justify-center text-blue-600 font-bold text-xl border border-blue-100">
                    {customer.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{customer.name}</h3>
                    <div className="flex items-center text-xs text-gray-400 mt-1">
                      <MapPin size={12} className="mr-1" />
                      Riyadh, KSA
                    </div>
                  </div>
                </div>
                <button className="p-2 text-gray-300 hover:text-gray-600 rounded-xl hover:bg-gray-50">
                  <MoreHorizontal size={20} />
                </button>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded-2xl">
                  <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Account Balance</p>
                  <p className={`text-sm font-bold mt-1 ${customer.balance < 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {formatCurrency(customer.balance)}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-2xl">
                  <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Active Jobs</p>
                  <p className="text-sm font-bold text-gray-900 mt-1">{customer.jobs} Orders</p>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center text-sm text-gray-600">
                  <Phone size={14} className="mr-3 text-gray-400" />
                  {customer.phone}
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <Mail size={14} className="mr-3 text-gray-400" />
                  {customer.email}
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <FileText size={14} className="mr-3 text-gray-400" />
                  ID: {customer.nationalId}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-gray-50 flex space-x-2">
                <button className="flex-1 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-xl transition-colors">
                  View Profile
                </button>
                <button className="flex-1 py-2 text-xs font-bold text-gray-600 hover:bg-gray-50 rounded-xl transition-colors">
                  New Invoice
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white text-center py-16 px-4 rounded-3xl border border-gray-100 shadow-sm max-w-xl mx-auto">
          <p className="text-gray-400 text-sm italic">No customers found matching your criteria.</p>
        </div>
      )}

      {/* Add Customer Modal */}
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
                <UserPlus size={22} className="text-blue-600 mr-2" />
                Register New Customer
              </h3>
              <p className="text-xs text-gray-500 mt-1">Add a new client to the SALIS AUTO central ERP database.</p>
            </div>
            
            <form onSubmit={handleAddCustomer} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Full Name *</label>
                <input 
                  type="text" 
                  required
                  value={newName} 
                  onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Abdullah bin Fahd"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Phone Number *</label>
                  <input 
                    type="text" 
                    required
                    value={newPhone} 
                    onChange={e => setNewPhone(e.target.value)}
                    placeholder="e.g. +966 50 123 4567"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Email Address</label>
                  <input 
                    type="email" 
                    value={newEmail} 
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="e.g. client@domain.sa"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">National ID / Iqama / CR Number</label>
                <input 
                  type="text" 
                  value={newNationalId} 
                  onChange={e => setNewNationalId(e.target.value)}
                  placeholder="e.g. 1092495810"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Initial Balance (SAR)</label>
                  <input 
                    type="number" 
                    value={newBalance} 
                    onChange={e => setNewBalance(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Active Job Count</label>
                  <input 
                    type="number" 
                    value={newJobs} 
                    onChange={e => setNewJobs(e.target.value)}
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
                  className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
