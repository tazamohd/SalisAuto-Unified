import React, { useState } from 'react';
import { Globe, Languages, DollarSign, Calendar, Save, Check, RefreshCcw, Landmark, Info, FileText } from 'lucide-react';
import { formatCurrency } from '../utils';

export const Globalization: React.FC = () => {
  const [region, setRegion] = useState('SA');
  const [currency, setCurrency] = useState('SAR');
  const [language, setLanguage] = useState('en');
  const [timezone, setTimezone] = useState('Asia/Riyadh');
  const [calendarType, setCalendarType] = useState('gregorian');
  
  const [isApplying, setIsApplying] = useState(false);
  const [showAppliedToast, setShowAppliedToast] = useState(false);
  const [convertAmount, setConvertAmount] = useState('1000');
  const [convertTarget, setConvertTarget] = useState('USD');

  const EXCHANGE_RATES = [
    { from: 'SAR', to: 'USD', rate: 0.27 },
    { from: 'SAR', to: 'EUR', rate: 0.25 },
    { from: 'SAR', to: 'AED', rate: 0.98 },
  ];

  const handleCalculateConversion = () => {
    const amt = parseFloat(convertAmount) || 0;
    const rateItem = EXCHANGE_RATES.find(ex => ex.to === convertTarget);
    const rate = rateItem ? rateItem.rate : 1;
    return (amt * rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleApplyGlobally = () => {
    setIsApplying(true);
    setTimeout(() => {
      setIsApplying(false);
      setShowAppliedToast(true);
      setTimeout(() => setShowAppliedToast(false), 4000);
    }, 700);
  };

  // Adjust default currency & timezone when region changes
  const handleRegionChange = (newReg: string) => {
    setRegion(newReg);
    if (newReg === 'SA') {
      setCurrency('SAR');
      setTimezone('Asia/Riyadh');
    } else if (newReg === 'AE') {
      setCurrency('AED');
      setTimezone('Asia/Dubai');
    } else if (newReg === 'QA') {
      setCurrency('QAR');
      setTimezone('Asia/Qatar');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 relative">
      {/* Toast Notification */}
      {showAppliedToast && (
        <div id="glob-apply-success" className="fixed top-6 right-6 bg-[#0a0f1a] text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center space-x-3 z-50 animate-in fade-in slide-in-from-top-4 duration-300 border border-gray-800">
          <div className="p-1 bg-green-500 text-white rounded-full">
            <Check size={16} />
          </div>
          <div>
            <p className="font-bold text-sm">Localization Applied</p>
            <p className="text-xs text-gray-400 font-mono">Region: {region} | Lang: {language.toUpperCase()} | Calendar: {calendarType.toUpperCase()}</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Globalization Hub</h1>
          <p className="text-sm text-gray-500">Configure regional localization and multi-currency standards.</p>
        </div>
        <button 
          onClick={handleApplyGlobally}
          disabled={isApplying}
          className="flex items-center px-6 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-bold hover:bg-blue-700 disabled:bg-blue-400 transition-all cursor-pointer shadow-lg shadow-blue-100"
        >
          {isApplying ? (
            <>
              <RefreshCcw size={16} className="mr-2 animate-spin" />
              Applying Rules...
            </>
          ) : (
            <>
              <Save size={18} className="mr-2" />
              Apply Globally
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-8">
            <section>
              <div className="flex items-center space-x-3 mb-6">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl"><Globe size={20} /></div>
                <h3 className="font-bold text-gray-900 font-montserrat">Regional Preferences</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Primary KSA/GCC Region</label>
                  <select 
                    value={region} 
                    onChange={(e) => handleRegionChange(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="SA">Saudi Arabia (KSA) — Standard VAT 15%</option>
                    <option value="AE">United Arab Emirates (UAE) — Standard VAT 5%</option>
                    <option value="QA">Qatar (QA) — Customs Unified Tariff</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">System Language</label>
                  <div className="flex space-x-2">
                    <button 
                      type="button"
                      onClick={() => setLanguage('en')}
                      className={`flex-1 py-3 rounded-2xl text-sm font-bold border transition-all ${language === 'en' ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-400 border-gray-100 hover:border-gray-200'}`}
                    >
                      English (UK)
                    </button>
                    <button 
                      type="button"
                      onClick={() => setLanguage('ar')}
                      className={`flex-1 py-3 rounded-2xl text-sm font-bold border transition-all ${language === 'ar' ? 'bg-[#0a0f1a] text-white border-[#0a0f1a]' : 'bg-white text-gray-400 border-gray-100 hover:border-gray-200'}`}
                    >
                      العربية (KSA)
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Local Timezone</label>
                  <select 
                    value={timezone} 
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="Asia/Riyadh">Asia/Riyadh (Arabian Standard Time - UTC+3)</option>
                    <option value="Asia/Dubai">Asia/Dubai (Gulf Standard Time - UTC+4)</option>
                    <option value="Asia/Qatar">Asia/Qatar (AST - UTC+3)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Calendar Standard</label>
                  <select 
                    value={calendarType} 
                    onChange={(e) => setCalendarType(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  >
                    <option value="gregorian">Gregorian Calendar (DD/MM/YYYY)</option>
                    <option value="hijri">Hijri Calendar (Umm al-Qura Standard)</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="pt-8 border-t border-gray-100">
              <div className="flex items-center space-x-3 mb-6">
                <div className="p-2 bg-green-50 text-green-600 rounded-xl"><DollarSign size={20} /></div>
                <h3 className="font-bold text-gray-900 font-montserrat">Currency Exchange Engine</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {EXCHANGE_RATES.map((ex) => (
                  <div key={ex.to} className="p-4 bg-gray-50 rounded-2xl border border-transparent hover:border-blue-100 transition-all cursor-pointer group">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{ex.from} to {ex.to}</span>
                      <RefreshCcw size={12} className="text-gray-300 group-hover:rotate-180 transition-transform duration-500" />
                    </div>
                    <p className="text-lg font-bold text-gray-900 font-montserrat">1.00 = {ex.rate}</p>
                    <p className="text-[10px] text-green-600 font-bold mt-1">Live Feed Active</p>
                  </div>
                ))}
              </div>

              {/* Dynamic Parts Pricing and Currency Converter */}
              <div className="mt-6 p-6 bg-blue-50/40 rounded-3xl border border-blue-105/30 flex flex-col md:flex-row items-center justify-between gap-6">
                <div>
                  <h4 className="text-sm font-bold text-gray-900 font-montserrat">Procurement Multi-Currency Converter</h4>
                  <p className="text-xs text-gray-500 mt-1">Quickly convert supplier prices for parts invoice cross-checking.</p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center bg-white border border-gray-200 rounded-2xl p-1.5 shadow-sm">
                    <span className="px-3 text-xs font-bold text-gray-400">SAR</span>
                    <input 
                      type="number"
                      value={convertAmount}
                      onChange={(e) => setConvertAmount(e.target.value)}
                      className="w-24 px-2 py-1 text-sm font-bold text-gray-900 outline-none text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                  <div className="flex items-center bg-white border border-gray-200 rounded-2xl p-1.5 shadow-sm">
                    <select
                      value={convertTarget}
                      onChange={(e) => setConvertTarget(e.target.value)}
                      className="text-xs font-bold text-gray-600 outline-none bg-transparent cursor-pointer px-2"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="AED">AED (AED)</option>
                    </select>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-400 font-bold uppercase tracking-widest leading-none">Result</p>
                    <p className="text-lg font-extrabold text-[#0a0f1a] font-montserrat mt-0.5">
                      {handleCalculateConversion()} <span className="text-xs font-bold text-gray-400">{convertTarget}</span>
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Live RTL Invoicing Mockup Preview section */}
            <section className="pt-8 border-t border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-purple-50 text-purple-600 rounded-xl"><FileText size={20} /></div>
                  <h3 className="font-bold text-gray-900 font-montserrat">Live Layout Direction Preview</h3>
                </div>
                <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${language === 'ar' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                  {language === 'ar' ? 'RTL Layout Active' : 'LTR Layout Active'}
                </span>
              </div>
              
              <div className="p-5 bg-gray-50 rounded-2xl border border-gray-200">
                {language === 'ar' ? (
                  <div dir="rtl" className="space-y-4 font-sans text-right animate-in fade-in duration-300">
                    <div className="flex justify-between items-start border-b border-gray-200 pb-3">
                      <div>
                        <h4 className="font-bold text-xs text-blue-900 uppercase">فاتورة ضريبية مبسطة</h4>
                        <p className="text-[10px] text-gray-400">الرقم المتسلسل: #INV-2026-991</p>
                      </div>
                      <div className="text-left">
                        <span className="text-[9px] bg-green-100 text-green-700 px-2 py-0.5 rounded font-bold">موافق عليها من الزكاة</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-gray-500">
                      <div>
                        <p className="font-bold text-gray-400 uppercase">العميل</p>
                        <p className="font-semibold text-gray-800">عبدالله القحطاني</p>
                      </div>
                      <div>
                        <p className="font-bold text-gray-400 uppercase">المركبة</p>
                        <p className="font-semibold text-gray-800">تويوتا فورتشنر ٢٠٢٣</p>
                      </div>
                      <div>
                        <p className="font-bold text-gray-400 uppercase">الخلاصة الكلية</p>
                        <p className="font-semibold text-gray-900 font-mono">٢٥٠.٠٠ {currency}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div dir="ltr" className="space-y-4 font-sans text-left animate-in fade-in duration-300">
                    <div className="flex justify-between items-start border-b border-gray-200 pb-3">
                      <div>
                        <h4 className="font-bold text-xs text-blue-900 uppercase">Simplified Tax Invoice</h4>
                        <p className="text-[10px] text-gray-400">Serial Ref: #INV-2026-991</p>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] bg-green-100 text-green-700 px-2 py-0.5 rounded font-bold border border-green-200">ZATCA Cleared</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-gray-500">
                      <div>
                        <p className="font-bold text-gray-400">CUSTOMER</p>
                        <p className="font-semibold text-gray-800">Abdullah Al-Qahtani</p>
                      </div>
                      <div>
                        <p className="font-bold text-gray-400">VEHICLE</p>
                        <p className="font-semibold text-gray-800">Toyota Fortuner 2023</p>
                      </div>
                      <div>
                        <p className="font-bold text-gray-400">GRAND TOTAL</p>
                        <p className="font-semibold text-gray-900 font-mono">250.00 {currency}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-gradient-to-br from-[#0a0f1a] to-blue-900 p-8 rounded-[2.5rem] text-white shadow-xl">
            <h3 className="font-bold font-montserrat mb-4 flex items-center">
              <Calendar size={18} className="mr-2" />
              Fiscal Calendar
            </h3>
            <div className="space-y-4">
              <div className="p-4 bg-white/10 rounded-2xl border border-white/10">
                <p className="text-[10px] uppercase font-bold text-blue-300 tracking-widest mb-1">Current Quarter</p>
                <p className="font-bold">Q2 - FY2026</p>
              </div>
              <div className="p-4 bg-white/10 rounded-2xl border border-white/10">
                <p className="text-[10px] uppercase font-bold text-blue-300 tracking-widest mb-1">Active Calendar Mode</p>
                <p className="font-bold font-mono">{calendarType === 'hijri' ? 'Hijri Standard' : 'Gregorian Standard'}</p>
              </div>
              <button 
                onClick={() => setCalendarType(prev => prev === 'hijri' ? 'gregorian' : 'hijri')}
                className="w-full py-3 bg-white text-[#0a0f1a] rounded-2xl text-xs font-bold hover:bg-blue-50 transition-all"
              >
                Switch Calendar Mode
              </button>
            </div>
          </div>

          <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm text-center space-y-4">
             <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 mx-auto border-4 border-white shadow-sm">
                <Landmark size={24} />
             </div>
             <div>
               <h4 className="font-bold text-gray-900 mb-1">ZATCA Tax Clearance</h4>
               <p className="text-xs text-gray-400 leading-relaxed px-4">
                 Your active regional parameters are compliant with Riyadh central taxation requirements for standard Arabic e-invoicing.
               </p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};
