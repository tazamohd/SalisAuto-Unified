
import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import { TrendingUp, Users, Target, Zap, ChevronRight, Download } from 'lucide-react';

const REVENUE_DATA = [
  { month: 'Jan', labor: 45000, parts: 32000 },
  { month: 'Feb', labor: 52000, parts: 38000 },
  { month: 'Mar', labor: 48000, parts: 35000 },
  { month: 'Apr', labor: 61000, parts: 42000 },
  { month: 'May', labor: 58000, parts: 45000 },
];

const CATEGORY_DATA = [
  { name: 'Mechanical', value: 45 },
  { name: 'Electrical', value: 25 },
  { name: 'Body Work', value: 15 },
  { name: 'Detailing', value: 15 },
];

const COLORS = ['#2563eb', '#60a5fa', '#93c5fd', '#dbeafe'];

export const Analytics: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Business Intelligence</h1>
          <p className="text-sm text-gray-500">Advanced operational and financial insights.</p>
        </div>
        <button className="flex items-center px-4 py-2 border rounded-xl hover:bg-gray-50 text-sm font-semibold shadow-sm">
          <Download size={16} className="mr-2" />
          Export Databoard
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-lg font-bold font-montserrat">Labor vs Parts Revenue</h2>
              <div className="flex space-x-4">
                 <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 bg-blue-600 rounded-full"></span>
                    <span className="text-xs text-gray-400">Labor</span>
                 </div>
                 <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 bg-blue-200 rounded-full"></span>
                    <span className="text-xs text-gray-400">Parts</span>
                 </div>
              </div>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={REVENUE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                  <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
                  <Bar dataKey="labor" fill="#2563eb" radius={[4, 4, 0, 0]} barSize={24} />
                  <Bar dataKey="parts" fill="#bfdbfe" radius={[4, 4, 0, 0]} barSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
                <h3 className="font-bold text-gray-900 mb-6 font-montserrat">Service Composition</h3>
                <div className="h-[250px] relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={CATEGORY_DATA}
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {CATEGORY_DATA.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                     <span className="text-2xl font-bold text-gray-900">100%</span>
                     <span className="text-[10px] text-gray-400 uppercase font-bold">Total</span>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                   {CATEGORY_DATA.map((cat, i) => (
                     <div key={cat.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center">
                           <span className="w-2 h-2 rounded-full mr-2" style={{backgroundColor: COLORS[i]}}></span>
                           <span className="text-gray-500">{cat.name}</span>
                        </div>
                        <span className="font-bold text-gray-900">{cat.value}%</span>
                     </div>
                   ))}
                </div>
             </div>

             <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm flex flex-col">
                <h3 className="font-bold text-gray-900 mb-6 font-montserrat">KPI Performance</h3>
                <div className="space-y-6 flex-1">
                   {[
                     { label: 'Customer CSAT', value: '4.8/5', trend: '+0.2', color: 'bg-green-50 text-green-600', icon: <Users size={18} /> },
                     { label: 'Avg. Turnaround', value: '4.2h', trend: '-1.2h', color: 'bg-blue-50 text-blue-600', icon: <Zap size={18} /> },
                     { label: 'First Fix Rate', value: '94%', trend: '+2%', color: 'bg-purple-50 text-purple-600', icon: <Target size={18} /> },
                   ].map((kpi) => (
                     <div key={kpi.label} className="flex items-center justify-between group">
                        <div className="flex items-center space-x-4">
                           <div className={`p-3 rounded-2xl transition-transform group-hover:scale-110 ${kpi.color}`}>{kpi.icon}</div>
                           <div>
                              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">{kpi.label}</p>
                              <p className="text-lg font-bold text-gray-900">{kpi.value}</p>
                           </div>
                        </div>
                        <div className="text-right">
                           <span className={`text-xs font-bold ${kpi.trend.startsWith('+') ? 'text-green-600' : 'text-blue-600'}`}>{kpi.trend}</span>
                        </div>
                     </div>
                   ))}
                </div>
             </div>
          </div>
        </div>

        <div className="space-y-8">
           <div className="bg-[#0a0f1a] p-8 rounded-3xl text-white shadow-xl shadow-blue-100 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600 rounded-full blur-[80px] opacity-40"></div>
              <h3 className="text-lg font-bold font-montserrat mb-2 relative z-10">Sales Goal</h3>
              <p className="text-gray-400 text-sm mb-6 relative z-10">May target achievement status.</p>
              
              <div className="space-y-4 relative z-10">
                 <div className="flex justify-between items-end">
                    <span className="text-3xl font-bold font-montserrat">SAR 182K</span>
                    <span className="text-blue-400 text-sm font-bold">Goal: 250K</span>
                 </div>
                 <div className="h-3 w-full bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full w-[72%] shadow-[0_0_15px_rgba(37,99,235,0.5)]"></div>
                 </div>
                 <p className="text-xs text-gray-500">You are ahead of pace by <span className="text-green-500 font-bold">12.5%</span> compared to April.</p>
              </div>
              <button className="w-full mt-8 py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-2xl font-bold text-sm transition-all flex items-center justify-center">
                 View Detailed Forecast
                 <ChevronRight size={16} className="ml-2" />
              </button>
           </div>

           <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
              <h3 className="font-bold text-gray-900 mb-6 font-montserrat text-center">Technician Leaderboard</h3>
              <div className="space-y-6">
                 {[
                   { name: 'Khaled S.', jobs: 42, score: 98, avatar: 'KS' },
                   { name: 'Mohammed A.', jobs: 38, score: 94, avatar: 'MA' },
                   { name: 'Sami R.', jobs: 35, score: 91, avatar: 'SR' },
                 ].map((tech, i) => (
                   <div key={tech.name} className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center text-xs font-bold text-blue-600">
                        {tech.avatar}
                      </div>
                      <div className="flex-1">
                         <div className="flex justify-between mb-1">
                            <span className="text-sm font-bold text-gray-900">{tech.name}</span>
                            <span className="text-xs font-bold text-blue-600">{tech.score}%</span>
                         </div>
                         <div className="h-1 w-full bg-gray-50 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-500 rounded-full" style={{width: `${tech.score}%`}}></div>
                         </div>
                         <p className="text-[10px] text-gray-400 mt-1 font-bold uppercase tracking-wider">{tech.jobs} Jobs Completed</p>
                      </div>
                      {i === 0 && <span className="text-xl">🏆</span>}
                   </div>
                 ))}
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};
