
import React, { useState } from 'react';
import { Cpu, Sparkles, Send, BrainCircuit, Car, AlertTriangle } from 'lucide-react';
import { getServiceAdvice } from '../services/geminiService';

export const AIHub: React.FC = () => {
  const [vehicle, setVehicle] = useState('Toyota Camry 2020 V6');
  const [issue, setIssue] = useState('Rattling sound coming from front left wheel area when turning at low speeds.');
  const [advice, setAdvice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleAskAI = async () => {
    setLoading(true);
    const result = await getServiceAdvice(vehicle, issue);
    setAdvice(result || "Error communicating with AI model.");
    setLoading(false);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center p-4 bg-blue-50 rounded-3xl text-blue-600 mb-2">
          <BrainCircuit size={48} />
        </div>
        <h1 className="text-4xl font-bold text-gray-900 font-montserrat tracking-tight">AI Service Advisor</h1>
        <p className="text-gray-500 max-w-2xl mx-auto">
          Leverage the power of Gemini GPT-5 to predict vehicle failures, optimize technician assignments, and get instant diagnostic advice.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6 bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold flex items-center font-montserrat">
            <Sparkles className="mr-2 text-blue-600" size={20} />
            Diagnostic Input
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Vehicle Details</label>
              <div className="relative">
                <Car className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                  value={vehicle}
                  onChange={e => setVehicle(e.target.value)}
                  className="w-full bg-gray-50 border-none rounded-2xl py-3 pl-12 pr-4 outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm"
                  placeholder="e.g., 2022 BMW 7-Series"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Issue Description</label>
              <textarea 
                rows={5}
                value={issue}
                onChange={e => setIssue(e.target.value)}
                className="w-full bg-gray-50 border-none rounded-2xl py-4 px-4 outline-none focus:ring-2 focus:ring-blue-500 transition-all text-sm resize-none"
                placeholder="Describe the symptoms, sounds, or fault codes..."
              />
            </div>

            <button 
              onClick={handleAskAI}
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-4 rounded-2xl shadow-lg shadow-blue-200 transition-all flex items-center justify-center space-x-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <Send size={18} />
                  <span>Generate AI Diagnosis</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className={`min-h-[400px] rounded-3xl border transition-all duration-500 p-8 flex flex-col ${
          advice ? 'bg-white border-blue-100 shadow-md' : 'bg-gray-50 border-dashed border-gray-200 items-center justify-center'
        }`}>
          {!advice && !loading ? (
            <div className="text-center space-y-4">
              <div className="text-gray-300 flex justify-center"><Cpu size={64} /></div>
              <p className="text-gray-400 text-sm">Diagnosis results will appear here</p>
            </div>
          ) : loading ? (
            <div className="space-y-6 w-full">
               <div className="h-4 bg-gray-100 rounded-full w-3/4 animate-pulse"></div>
               <div className="h-4 bg-gray-100 rounded-full w-full animate-pulse"></div>
               <div className="h-4 bg-gray-100 rounded-full w-5/6 animate-pulse"></div>
               <div className="h-4 bg-gray-100 rounded-full w-2/3 animate-pulse"></div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center space-x-2 text-blue-600 font-bold font-montserrat uppercase text-xs tracking-widest">
                <Sparkles size={16} />
                <span>AI Recommendation</span>
              </div>
              
              <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap font-inter">
                {advice}
              </div>

              <div className="pt-6 border-t mt-auto">
                 <div className="flex items-start bg-orange-50 p-4 rounded-2xl border border-orange-100">
                    <AlertTriangle className="text-orange-500 mr-3 shrink-0" size={20} />
                    <p className="text-xs text-orange-800 leading-relaxed">
                      <strong>Lead Technician Note:</strong> Always verify AI suggestions with physical inspection. This prediction is based on statistical data and specific vehicle history.
                    </p>
                 </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
