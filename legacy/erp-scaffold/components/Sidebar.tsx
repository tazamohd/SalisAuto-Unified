
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { ChevronDown, ChevronRight, Menu, X } from 'lucide-react';
import { NAV_GROUPS } from '../constants';

export const Sidebar: React.FC = () => {
  const [location] = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<string[]>(NAV_GROUPS.map(g => g.label));

  const toggleGroup = (label: string) => {
    setExpandedGroups(prev => 
      prev.includes(label) ? prev.filter(l => l !== label) : [...prev, label]
    );
  };

  // Automatically expand the group that contains the current location
  useEffect(() => {
    const currentGroup = NAV_GROUPS.find(group => 
      group.items.some(item => item.path === location)
    );
    if (currentGroup && !expandedGroups.includes(currentGroup.label)) {
      setExpandedGroups(prev => [...prev, currentGroup.label]);
    }
  }, [location]);

  return (
    <aside className={`${isCollapsed ? 'w-20' : 'w-72'} transition-all duration-300 h-screen bg-[#0a0f1a] text-white border-r border-gray-800 flex flex-col sticky top-0 overflow-y-auto no-scrollbar`}>
      <div className="p-6 flex items-center justify-between">
        {!isCollapsed && (
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-[#0a0f1a] font-bold text-2xl shadow-[0_0_15px_rgba(255,255,255,0.2)]">
              S
            </div>
            <div>
              <h1 className="font-montserrat font-bold text-xl tracking-tight">SALIS AUTO</h1>
              <span className="text-[10px] text-blue-400 font-semibold tracking-widest uppercase">Enterprise ERP</span>
            </div>
          </div>
        )}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)} 
          className="p-1 hover:bg-gray-800 rounded-md text-gray-400"
          aria-label={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isCollapsed ? <Menu size={24} /> : <X size={24} />}
        </button>
      </div>

      <nav className="flex-1 px-4 mt-4 space-y-6">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCollapsed ? (
              <button 
                onClick={() => toggleGroup(group.label)}
                className="w-full flex items-center justify-between px-2 py-2 text-[10px] uppercase font-bold text-gray-500 tracking-wider hover:text-white transition-colors"
                aria-expanded={expandedGroups.includes(group.label)}
              >
                <span>{group.label}</span>
                {expandedGroups.includes(group.label) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
            ) : (
              <div className="h-px bg-gray-800 my-4 mx-2 opacity-50 last:hidden" />
            )}
            
            {(isCollapsed || expandedGroups.includes(group.label)) && group.items.map((item) => (
              <Link 
                key={item.path} 
                href={item.path}
                title={isCollapsed ? item.label : undefined}
                className={`flex items-center px-3 py-2.5 rounded-lg transition-all group ${
                  location === item.path 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' 
                  : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`}
              >
                <span className={`${location === item.path ? 'text-white' : 'text-gray-500 group-hover:text-blue-400'}`}>
                  {item.icon}
                </span>
                {!isCollapsed && <span className="ml-3 font-medium text-sm">{item.label}</span>}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-800 bg-[#070b13]">
        {!isCollapsed && (
          <div className="flex items-center space-x-3 p-2 bg-gray-900/50 rounded-lg border border-gray-800">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-xs text-gray-400">Server: Production OK</span>
          </div>
        )}
      </div>
    </aside>
  );
};
