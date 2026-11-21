
import React, { useState } from 'react';
import { Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, Plus, MapPin, User, Info, X } from 'lucide-react';

const TIME_SLOTS = [
  '08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'
];

const INITIAL_APPOINTMENTS = [
  { id: '1', time: '09:00 AM', customer: 'Fahad Al-Sudairi', vehicle: 'Lexus LS 500', service: 'Major Service', status: 'Confirmed' },
  { id: '2', time: '11:00 AM', customer: 'Ibrahim Khalil', vehicle: 'GMC Yukon', service: 'AC Repair', status: 'Arrived' },
  { id: '3', time: '02:00 PM', customer: 'Sarah O.', vehicle: 'Mini Cooper', service: 'Oil Change', status: 'Pending' },
];

export const Appointments: React.FC = () => {
  const getNext14Days = () => {
    const days = [];
    const baseDate = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const dayList = getNext14Days();
  const [selectedDate, setSelectedDate] = useState(dayList[0]);
  const [appointments, setAppointments] = useState(INITIAL_APPOINTMENTS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form states
  const [selectedSlot, setSelectedSlot] = useState('08:00 AM');
  const [customerName, setCustomerName] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [serviceType, setServiceType] = useState('Oil Change');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleOpenBooking = (slot: string) => {
    setSelectedSlot(slot);
    setValidationError(null);
    setIsModalOpen(true);
  };

  // Format date key
  const getDateKey = (date: Date) => date.toISOString().split('T')[0];

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !vehicleModel.trim()) return;

    // Check if slot already booked for the selected date
    const dateKey = getDateKey(selectedDate);
    const alreadyBooked = appointments.some(a => a.time === selectedSlot && (a as any).date === dateKey);
    if (alreadyBooked) {
      setValidationError("This slot is already booked for this day. Please select a different time slot.");
      return;
    }

    const newAppt = {
      id: String(Date.now()),
      time: selectedSlot,
      date: dateKey,
      customer: customerName,
      vehicle: vehicleModel,
      service: serviceType,
      status: 'Confirmed'
    };

    setAppointments([...appointments, newAppt]);
    setIsModalOpen(false);
    setValidationError(null);

    // Dispatch audit log (Feature 8)
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Appointment Scheduled',
        target: `Slot: ${selectedSlot} (${dateKey})`,
        user: 'Service Advisor',
        level: 'Low'
      }
    }));

    // reset fields
    setCustomerName('');
    setVehicleModel('');
    setServiceType('Oil Change');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Appointment Scheduler</h1>
          <p className="text-sm text-gray-500">Manage workshop capacity and customer bookings.</p>
        </div>
        <button 
          onClick={() => handleOpenBooking('08:00 AM')}
          className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-semibold hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all active:scale-95 cursor-pointer"
        >
          <Plus size={18} className="mr-2" />
          Book Appointment
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900 font-montserrat text-sm">Two-Week Timeline</h3>
              <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md uppercase">Live</span>
            </div>
            
            {/* 14-Day Ribbon list */}
            <div className="grid grid-cols-4 gap-2 mb-4 max-h-60 overflow-y-auto no-scrollbar pr-1">
              {dayList.map((day, idx) => {
                const isSelected = getDateKey(day) === getDateKey(selectedDate);
                const dayOfWeek = day.toLocaleDateString('en-US', { weekday: 'short' });
                const dayNum = day.getDate();
                const count = appointments.filter(a => (a as any).date === getDateKey(day)).length;
                return (
                  <button 
                    type="button"
                    key={idx}
                    onClick={() => setSelectedDate(day)}
                    className={`p-2 rounded-xl flex flex-col items-center justify-center transition-all ${
                      isSelected 
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-100 font-bold scale-95' 
                        : 'hover:bg-gray-50 border border-gray-100 text-gray-600'
                    }`}
                  >
                    <span className="text-[9px] uppercase tracking-wider block opacity-70">{dayOfWeek}</span>
                    <span className="text-base font-bold font-montserrat">{dayNum}</span>
                    {count > 0 && (
                      <span className={`w-1.5 h-1.5 rounded-full mt-1 ${isSelected ? 'bg-white' : 'bg-blue-600'}`}></span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500">Reservations</span>
                <span className="font-bold text-gray-900">
                  {appointments.filter(a => (a as any).date === getDateKey(selectedDate) || (!a.date && getDateKey(selectedDate) === '2025-05-14')).length} Booked
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Workshop Capacity</span>
                <span className="font-bold text-green-600 font-mono">
                  {Math.max(0, 10 - appointments.filter(a => (a as any).date === getDateKey(selectedDate)).length)}/10 Slots Open
                </span>
              </div>
            </div>
          </div>

          <div className="bg-blue-600 p-6 rounded-3xl text-white shadow-xl shadow-blue-100">
            <h4 className="font-bold mb-2 flex items-center">
              <Info size={16} className="mr-2" />
              Peak Hour Alert
            </h4>
            <p className="text-xs text-blue-100 leading-relaxed">
              Historical data shows high traffic between 4 PM and 6 PM. Suggesting express lane activation.
            </p>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-6 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/30">
              <div className="flex items-center space-x-2">
                <CalendarIcon size={18} className="text-blue-600" />
                <span className="font-bold text-gray-900 font-montserrat">
                  {selectedDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <input 
                  type="text"
                  placeholder="Filter appointments..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-white border border-gray-200 rounded-xl px-4 py-1.5 text-xs outline-none focus:ring-1 focus:ring-blue-500 w-44"
                />
              </div>
            </div>

            <div className="divide-y divide-gray-50">
              {TIME_SLOTS.map((slot) => {
                const appt = appointments.find(a => 
                  a.time === slot && 
                  ((a as any).date === getDateKey(selectedDate) || (!a.date && getDateKey(selectedDate) === '2025-05-14'))
                );
                
                // If search query is active and doesn't match, mock available or blank
                const matchesSearch = !searchQuery.trim() || (
                  appt && (
                    appt.customer.toLowerCase().includes(searchQuery.toLowerCase()) || 
                    appt.vehicle.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    appt.service.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                );

                const finalAppt = matchesSearch ? appt : null;

                return (
                  <div key={slot} className="flex group min-h-[80px]">
                    <div className="w-24 p-4 text-[10px] font-bold text-gray-400 uppercase border-r border-gray-50 bg-gray-50/20">
                      {slot}
                    </div>
                    <div className="flex-1 p-3 flex">
                      {finalAppt ? (
                        <div className={`w-full p-4 rounded-2xl border flex items-center justify-between transition-all hover:scale-[1.01] cursor-pointer ${
                          finalAppt.status === 'Arrived' ? 'bg-green-50 border-green-100' : 'bg-blue-50 border-blue-100'
                        }`}>
                          <div className="flex items-center space-x-4">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                              finalAppt.status === 'Arrived' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                            }`}>
                              {finalAppt.customer[0]}
                            </div>
                            <div>
                              <h5 className="text-sm font-bold text-gray-900">{finalAppt.customer}</h5>
                              <p className="text-xs text-gray-500">{finalAppt.vehicle} • <span className="text-blue-600 font-semibold">{finalAppt.service}</span></p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-6">
                            <div className="text-right hidden sm:block">
                              <p className="text-[10px] font-bold text-gray-400 uppercase">Status</p>
                              <p className={`text-xs font-bold ${finalAppt.status === 'Arrived' ? 'text-green-600' : 'text-blue-600'}`}>{finalAppt.status}</p>
                            </div>
                            <button className="p-2 hover:bg-white rounded-lg text-gray-400"><Info size={18} /></button>
                          </div>
                        </div>
                      ) : (
                        <button 
                          onClick={() => handleOpenBooking(slot)}
                          className="w-full border border-dashed border-gray-100 rounded-2xl flex items-center justify-center text-gray-300 hover:text-blue-400 hover:border-blue-200 hover:bg-blue-50/30 transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                        >
                          <Plus size={16} className="mr-2" />
                          <span className="text-xs font-bold uppercase tracking-widest">Available Slot</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Appointment Booking Modal */}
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
                <CalendarIcon size={22} className="text-blue-600 mr-2" />
                Book Appointment Slot
              </h3>
              <p className="text-xs text-gray-500 mt-1">Reserve a specific time slot for customer service diagnostics.</p>
            </div>
            
            <form onSubmit={handleBook} className="space-y-4">
              {validationError && (
                <div className="p-3.5 bg-red-50 text-red-700 text-xs font-bold rounded-2xl flex items-center space-x-2 border border-red-100 animate-in fade-in duration-150">
                  <span className="bg-red-500 text-white w-4 h-4 rounded-full flex items-center justify-center font-bold text-[9px] shrink-0">!</span>
                  <span>{validationError}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Date</label>
                  <input 
                    type="text" 
                    readOnly 
                    value="May 14, 2025" 
                    className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none text-gray-500 cursor-not-allowed font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Selected Time Slot</label>
                  <select 
                    value={selectedSlot}
                    onChange={e => setSelectedSlot(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {TIME_SLOTS.map(slot => (
                      <option key={slot} value={slot}>{slot}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Customer Name *</label>
                <input 
                  type="text" 
                  required
                  value={customerName} 
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="e.g. Ibrahim bin Abdullah"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Vehicle Make & Model *</label>
                <input 
                  type="text" 
                  required
                  value={vehicleModel} 
                  onChange={e => setVehicleModel(e.target.value)}
                  placeholder="e.g. Chevrolet Tahoe"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Requested Service Type</label>
                <select 
                  value={serviceType}
                  onChange={e => setServiceType(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Oil Change">Oil Change & Lubricants</option>
                  <option value="Periodic Inspection">Periodic Full Diagnostics</option>
                  <option value="Brake Pad Replacement">Brake Pads & Hydraulics</option>
                  <option value="Engine Calibration">Engine Spark Plugs/Calibration</option>
                  <option value="AC Evaporator Service">AC / Climate Control Recovery</option>
                </select>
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
                  Book Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
