
import React, { useState, useEffect, useRef } from 'react';
import { Search, Bell, Globe, Moon, Sun, User as UserIcon, Clock, X, Trash2 } from 'lucide-react';

export const Header: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load recent searches from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('salis_recent_searches');
    if (saved) {
      try {
        setRecentSearches(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse recent searches", e);
      }
    }
  }, []);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const saveSearch = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    
    setRecentSearches(prev => {
      // Remove term if it exists already to re-insert at top
      const filtered = prev.filter(s => s.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, 5);
      localStorage.setItem('salis_recent_searches', JSON.stringify(updated));
      return updated;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      saveSearch(searchTerm);
      setIsFocused(false);
      // In a real application, this would trigger the actual search result filtering
    }
  };

  const clearHistory = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches([]);
    localStorage.removeItem('salis_recent_searches');
  };

  const removeSearchItem = (term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches(prev => {
      const updated = prev.filter(s => s !== term);
      localStorage.setItem('salis_recent_searches', JSON.stringify(updated));
      return updated;
    });
  };

  // Filter recent searches based on what user is typing
  const filteredSearches = searchTerm 
    ? recentSearches.filter(s => s.toLowerCase().includes(searchTerm.toLowerCase()))
    : recentSearches;

  return (
    <header className="h-16 border-b bg-white flex items-center justify-between px-6 sticky top-0 z-30 shadow-sm">
      <div className="relative w-full max-w-md" ref={dropdownRef}>
        <div className={`flex items-center bg-gray-100 rounded-2xl px-4 py-2 transition-all border ${isFocused ? 'bg-white border-blue-500 ring-4 ring-blue-50 shadow-sm' : 'border-transparent hover:bg-gray-200/70'}`}>
          <Search className={`${isFocused ? 'text-blue-500' : 'text-gray-400'} transition-colors`} size={18} />
          <input 
            type="text" 
            placeholder="Search customers, vehicles, or jobs..." 
            className="bg-transparent border-none focus:ring-0 ml-3 text-sm w-full outline-none font-inter"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onKeyDown={handleKeyDown}
          />
          {searchTerm && (
            <button 
              onClick={() => setSearchTerm('')} 
              className="text-gray-400 hover:text-gray-600 ml-2 transition-colors"
              aria-label="Clear search input"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Recent Searches Dropdown */}
        {isFocused && recentSearches.length > 0 && (
          <div className="absolute top-full left-0 w-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 z-50">
            <div className="p-4 border-b border-gray-50 flex items-center justify-between bg-gray-50/50">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em] font-inter">
                {searchTerm ? 'Matching History' : 'Recent Searches'}
              </span>
              {!searchTerm && (
                <button 
                  onClick={clearHistory}
                  className="text-[10px] font-bold text-red-500 hover:text-red-600 uppercase tracking-widest font-inter transition-colors flex items-center group"
                >
                  <Trash2 size={12} className="mr-1 group-hover:scale-110 transition-transform" />
                  Clear History
                </button>
              )}
            </div>
            
            <div className="py-1">
              {filteredSearches.length > 0 ? (
                filteredSearches.map((term, index) => (
                  <div 
                    key={index}
                    onClick={() => {
                      setSearchTerm(term);
                      saveSearch(term);
                      setIsFocused(false);
                    }}
                    className="group flex items-center justify-between px-4 py-3 hover:bg-blue-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <Clock size={14} className="text-gray-400 group-hover:text-blue-500 transition-colors shrink-0" />
                      <span className="text-sm text-gray-700 group-hover:text-gray-900 truncate font-inter">{term}</span>
                    </div>
                    <button 
                      onClick={(e) => removeSearchItem(term, e)}
                      className="p-1.5 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-white border border-transparent hover:border-gray-100"
                      aria-label={`Remove ${term} from history`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))
              ) : searchTerm && (
                <div className="px-4 py-8 text-center text-gray-400">
                  <p className="text-xs italic font-inter">No matches in your search history</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center space-x-4">
        <div className="hidden lg:flex items-center px-4 py-1.5 bg-blue-50 text-blue-600 rounded-full text-[10px] font-bold uppercase tracking-widest border border-blue-100 shadow-sm">
          <Globe size={12} className="mr-2" />
          HQ: Riyadh, SA
        </div>
        
        <div className="flex items-center space-x-2">
          <button className="p-2.5 text-gray-500 hover:bg-gray-100 rounded-xl relative transition-all active:scale-95 group" aria-label="Notifications">
            <Bell size={20} className="group-hover:rotate-12 transition-transform" />
            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </button>
          
          <button className="p-2.5 text-gray-500 hover:bg-gray-100 rounded-xl transition-all active:scale-95" aria-label="Toggle theme">
            <Moon size={20} />
          </button>
        </div>

        <div className="h-8 w-px bg-gray-200 mx-2"></div>

        <div className="flex items-center cursor-pointer hover:bg-gray-50 p-1.5 rounded-2xl transition-all group">
          <div className="text-right mr-3 hidden sm:block">
            <p className="text-sm font-bold text-gray-900 leading-none font-inter group-hover:text-blue-600 transition-colors">Admin User</p>
            <p className="text-[10px] text-gray-400 mt-1.5 font-bold uppercase tracking-widest">Master Admin</p>
          </div>
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center text-white font-bold font-montserrat shadow-lg shadow-blue-200 transition-transform group-hover:scale-105">
            AD
          </div>
        </div>
      </div>
    </header>
  );
};
