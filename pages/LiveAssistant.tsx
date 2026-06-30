import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, MessageSquare, ShieldCheck, Activity, Terminal, Send, HelpCircle } from 'lucide-react';

const PRESETS = [
  { id: '1', label: "Toyota Camry V6 Head Bolts", query: "What are the head bolt torque specs for a Toyota Camry 2020 V6?" },
  { id: '2', label: "Nissan P0301 Misfire", query: "We have error code P0301 on a Nissan Altima. What should we check first?" },
  { id: '3', label: "GMC Yukon ATF Capacity", query: "What is the recommended ATF fluid type and capacity for a GMC Yukon?" },
  { id: '4', label: "Brake Caliper Torque", query: "What are the standard torque specs for brake caliper guide pins on a Lexus LS?" }
];

export const LiveAssistant: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState<{ role: 'user' | 'model'; text: string }[]>([]);
  const [currentTranscription, setCurrentTranscription] = useState('');
  const [inputText, setInputText] = useState('');
  const [micError, setMicError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      synthRef.current = window.speechSynthesis;
    }
    return () => {
      stopVoiceActivity();
    };
  }, []);

  const startVoiceActivity = () => {
    setMicError(null);
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setMicError("Speech recognition is not fully supported in this browser context. Please use preset queries or type below.");
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTranscript) {
          handleIncomingQuery(finalTranscript);
        } else if (interimTranscript) {
          setCurrentTranscription(interimTranscript);
        }
      };

      rec.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        if (e.error === 'not-allowed') {
          setMicError("Microphone access denied or deactivated by browser constraints.");
        } else {
          setMicError(`Service status: ${e.error || "unavailable"}`);
        }
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (err: any) {
      console.error(err);
      setMicError("Could not initialize voice module.");
      setIsListening(false);
    }
  };

  const stopVoiceActivity = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    if (synthRef.current) {
      try {
        synthRef.current.cancel();
      } catch (e) {}
    }
    setIsListening(false);
  };

  const handleStartSession = () => {
    setIsActive(true);
    startVoiceActivity();
  };

  const handleEndSession = () => {
    stopVoiceActivity();
    setIsActive(false);
    setTranscript([]);
    setCurrentTranscription('');
  };

  const speakText = (text: string) => {
    if (!synthRef.current) return;
    synthRef.current.cancel(); // Stop any pending speech

    // Remove markdown formatting symbols prior to speaking for clean TTS vocalization
    const cleanText = text.replace(/[\*#_`\-]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText.substring(0, 300)); // vocalize a nice concise summary
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utteranceRef.current = utterance;
    synthRef.current.speak(utterance);
  };

  const handleIncomingQuery = async (queryText: string) => {
    if (!queryText.trim()) return;

    // Add query to transcript
    setTranscript(prev => [...prev, { role: 'user', text: queryText }]);
    setCurrentTranscription('');
    setInputText('');

    try {
      setCurrentTranscription("Analyzing live audio pattern...");
      
      const response = await fetch('/api/gemini/advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          vehicleDetails: "All Vehicles / General Technical Specifications Query", 
          issueDescription: queryText 
        })
      });
      
      const data = await response.json();
      const answer = data.text || "I was unable to retrieve a response from the central advisory cluster.";

      setCurrentTranscription('');
      setTranscript(prev => [...prev, { role: 'model', text: answer }]);
      speakText(answer);
    } catch (error) {
      console.error(error);
      setCurrentTranscription('');
      setTranscript(prev => [...prev, { role: 'model', text: "Error communicating with the central database. Please confirm connection." }]);
    }
  };

  return (
    <div className="h-full flex flex-col space-y-6 max-w-5xl mx-auto pb-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className={`p-3 rounded-2xl ${isActive ? 'bg-blue-600 text-white animate-pulse' : 'bg-gray-100 text-gray-400'}`}>
            <Mic size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Mechanic Co-Pilot</h1>
            <p className="text-sm text-gray-500">Live Hands-Free Technical Assistance</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <div className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest flex items-center ${isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
            <Activity size={14} className="mr-2" />
            {isActive ? 'Session Active' : 'Offline'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-1 min-h-0">
        <div className="lg:col-span-2 flex flex-col space-y-6">
          {/* AI Presence Visualizer */}
          <div className="bg-[#0a0f1a] rounded-[2.5rem] p-8 flex-1 relative overflow-hidden flex flex-col items-center justify-center border border-gray-800 shadow-2xl min-h-[380px]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(37,99,235,0.15),transparent_70%)]"></div>
            
            {/* Visualizer Orb */}
            <div className={`relative w-40 h-40 rounded-full flex items-center justify-center transition-all duration-700 ${
              isActive ? 'scale-110' : 'scale-90 opacity-50'
            }`}>
              <div className={`absolute inset-0 rounded-full border-4 border-blue-500/30 blur-xl ${isListening ? 'animate-ping' : ''}`}></div>
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-700 shadow-[0_0_50px_rgba(37,99,235,0.5)] flex items-center justify-center overflow-hidden">
                {isListening && (
                  <div className="flex items-end space-x-1 h-12">
                    {[1,2,3,4,5,6,7,8].map(i => (
                      <div key={i} className="w-1.5 bg-white/80 rounded-full animate-wave" style={{animationDelay: `${i*0.1}s`, height: `${20 + Math.random()*80}%`}}></div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 text-center z-10 max-w-sm">
              <h3 className="text-blue-400 font-bold uppercase tracking-[0.3em] text-[10px] mb-2">Gemini Co-Pilot</h3>
              <p className="text-gray-400 text-sm px-6 font-inter leading-relaxed">
                {isActive 
                  ? "Co-Pilot is active. Ask specs, issues, or select a dry-run preset below to start testing." 
                  : "Start the session to begin hands-free voice assistance."}
              </p>
              {micError && (
                <p className="text-orange-400 text-xs mt-3 bg-orange-500/10 py-2 px-4 rounded-xl border border-orange-500/20">{micError}</p>
              )}
            </div>

            <div className="absolute bottom-6 left-6 right-6 flex items-center justify-center space-x-6">
              {!isActive ? (
                <button 
                  onClick={handleStartSession}
                  className="px-10 py-4 bg-blue-600 text-white rounded-2xl font-bold shadow-xl shadow-blue-900/40 hover:bg-blue-700 transition-all active:scale-95 flex items-center space-x-3 cursor-pointer"
                >
                  <Mic size={20} />
                  <span>Start Live Session</span>
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => {
                      if (isListening) {
                        stopVoiceActivity();
                      } else {
                        startVoiceActivity();
                      }
                    }}
                    className={`p-5 rounded-full shadow-lg transition-all active:scale-95 cursor-pointer ${
                      isListening ? 'bg-red-600 text-white' : 'bg-white/10 text-blue-400 border border-white/10'
                    }`}
                    title={isListening ? "Mute Microphone" : "Unmute Microphone"}
                  >
                    {isListening ? <MicOff size={24} /> : <Mic size={24} />}
                  </button>
                  <button 
                    onClick={handleEndSession}
                    className="px-8 py-4 bg-red-500/10 text-red-500 border border-red-500/20 rounded-2xl font-bold hover:bg-red-500 hover:text-white transition-all cursor-pointer"
                  >
                    End Session
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Quick-Test Dry Run Presets */}
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm space-y-4">
            <h4 className="font-bold text-xs uppercase tracking-wider text-gray-500 flex items-center">
              <HelpCircle size={16} className="text-blue-600 mr-2" />
              Quick-Test Presets (Dry-Run Tools)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {PRESETS.map(preset => (
                <button
                  key={preset.id}
                  disabled={!isActive}
                  onClick={() => handleIncomingQuery(preset.query)}
                  className="text-left p-3 border border-gray-100 hover:border-blue-100 hover:bg-blue-50/50 disabled:opacity-50 disabled:hover:bg-white disabled:hover:border-gray-100 rounded-xl transition-all cursor-pointer"
                >
                  <p className="text-xs font-bold text-gray-800">{preset.label}</p>
                  <p className="text-[10px] text-gray-400 mt-1 line-clamp-1">{preset.query}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 flex flex-col space-y-6 min-h-0">
          <div className="bg-white rounded-[2rem] border border-gray-100 shadow-sm flex-1 flex flex-col overflow-hidden max-h-[500px]">
            <div className="p-6 border-b flex items-center justify-between bg-gray-50/50 animate-in">
              <div className="flex items-center space-x-2 text-gray-900">
                <Terminal size={18} />
                <h3 className="font-bold text-xs uppercase tracking-widest font-montserrat">Live Transcript</h3>
              </div>
              <MessageSquare size={16} className="text-gray-400" />
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar">
              {transcript.map((msg, i) => (
                <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{msg.role}</span>
                  <div className={`p-4 rounded-2xl max-w-[90%] text-xs leading-relaxed ${
                    msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 font-inter'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {currentTranscription && (
                <div className="flex flex-col items-start animate-pulse">
                  <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mb-1">Co-Pilot Thinking...</span>
                  <div className="p-4 rounded-2xl max-w-[90%] text-xs leading-relaxed bg-blue-50 text-blue-800 font-inter border border-blue-100">
                    {currentTranscription}
                  </div>
                </div>
              )}
              {transcript.length === 0 && !currentTranscription && (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-30 py-20">
                  <MessageSquare size={32} className="mb-2" />
                  <p className="text-xs">Conversation history will appear here.</p>
                </div>
              )}
            </div>

            {/* Keyboard Entry Failsafe */}
            <div className="p-4 border-t border-gray-100 bg-gray-50/50">
              <div className="flex items-center bg-white border border-gray-200 rounded-xl p-1 shadow-sm">
                <input
                  type="text"
                  disabled={!isActive}
                  placeholder={isActive ? "Type technical query..." : "Activate session to type..."}
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && isActive) {
                      handleIncomingQuery(inputText);
                    }
                  }}
                  className="flex-1 text-xs outline-none pl-3 py-2 disabled:bg-transparent"
                />
                <button
                  disabled={!isActive || !inputText.trim()}
                  onClick={() => handleIncomingQuery(inputText)}
                  className="p-2 bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-30 rounded-lg transition-all cursor-pointer"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-sm">
            <div className="flex items-center space-x-3 mb-4">
              <ShieldCheck className="text-blue-600" size={20} />
              <h4 className="font-bold text-sm text-gray-900">Safety Standards</h4>
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed italic">
              "Co-Pilot responses are calibrated for industrial automotive use. Always cross-reference torque specs with OEM manuals for critical safety components like brake calipers and head bolts."
            </p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes wave {
          0%, 100% { height: 20%; }
          50% { height: 100%; }
        }
        .animate-wave {
          animation: wave 1s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};
