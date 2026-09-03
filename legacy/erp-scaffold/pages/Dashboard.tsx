
import React from 'react';
import { useLocation } from 'wouter';
import { 
  Users, 
  Wrench, 
  TrendingUp, 
  AlertCircle, 
  Clock, 
  CheckCircle2,
  CalendarDays,
  Plus
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area 
} from 'recharts';

const data = [
  { name: 'Sat', revenue: 4000, jobs: 24 },
  { name: 'Sun', revenue: 3000, jobs: 18 },
  { name: 'Mon', revenue: 2000, jobs: 15 },
  { name: 'Tue', revenue: 2780, jobs: 22 },
  { name: 'Wed', revenue: 1890, jobs: 14 },
  { name: 'Thu', revenue: 2390, jobs: 20 },
  { name: 'Fri', revenue: 3490, jobs: 28 },
];

const StatCard = ({ title, value, icon, color, trend, onClick }: any) => (
  <div 
    onClick={onClick}
    className={`bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all ${onClick ? 'cursor-pointer hover:border-blue-150 hover:-translate-y-0.5' : ''}`}
  >
    <div className="flex items-center justify-between">
      <div className={`p-3 rounded-xl ${color}`}>
        {icon}
      </div>
      {trend && (
        <span className={`text-xs font-bold px-2 py-1 rounded-full ${trend > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {trend > 0 ? '+' : ''}{trend}%
        </span>
      )}
    </div>
    <div className="mt-4">
      <h3 className="text-sm font-medium text-gray-500">{title}</h3>
      <p className="text-2xl font-bold text-gray-900 mt-1 font-montserrat">{value}</p>
    </div>
  </div>
);

export const Dashboard: React.FC = () => {
  const [_, setLocation] = useLocation();

  return (
    <div className="space-y-8 pb-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 font-montserrat tracking-tight">Garage Command Center</h1>
          <p className="text-gray-500 mt-1">Welcome back, Admin. Here's what's happening today.</p>
        </div>
        <div className="flex space-x-3">
          <button 
            onClick={() => setLocation('/appointments')}
            className="flex items-center px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm font-semibold hover:bg-gray-50 shadow-sm cursor-pointer transition-all"
          >
            <CalendarDays size={18} className="mr-2 text-gray-500" />
            Last 7 Days
          </button>
          <button 
            onClick={() => setLocation('/job-cards')}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all cursor-pointer"
          >
            <Plus size={18} className="mr-2" />
            New Job Card
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Active Technicians" 
          value="12 / 15" 
          icon={<Users className="text-blue-600" />} 
          color="bg-blue-50"
          trend={8}
          onClick={() => setLocation('/live-copilot')}
        />
        <StatCard 
          title="Jobs In Progress" 
          value="24" 
          icon={<Wrench className="text-orange-600" />} 
          color="bg-orange-50"
          trend={12}
          onClick={() => setLocation('/job-cards')}
        />
        <StatCard 
          title="Daily Revenue" 
          value="SAR 18,450" 
          icon={<TrendingUp className="text-green-600" />} 
          color="bg-green-50"
          trend={15}
          onClick={() => setLocation('/journal-entries')}
        />
        <StatCard 
          title="Low Stock Items" 
          value="5" 
          icon={<AlertCircle className="text-red-600" />} 
          color="bg-red-50"
          trend={-2}
          onClick={() => setLocation('/inventory')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-lg font-bold text-gray-900 font-montserrat">Revenue & Jobs Trend</h2>
            <div className="flex items-center space-x-4">
              <div className="flex items-center">
                <span className="w-3 h-3 bg-blue-600 rounded-full mr-2"></span>
                <span className="text-xs text-gray-500">Revenue</span>
              </div>
              <div className="flex items-center">
                <span className="w-3 h-3 bg-blue-200 rounded-full mr-2"></span>
                <span className="text-xs text-gray-500">Jobs</span>
              </div>
            </div>
          </div>
          <div className="h-[350px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                <Tooltip 
                  contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} 
                />
                <Area type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
                <Area type="monotone" dataKey="jobs" stroke="#bfdbfe" strokeWidth={2} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 font-montserrat mb-6">Live Status</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-50">
                <div className="flex items-center">
                  <Clock className="text-blue-500 mr-3" size={18} />
                  <span className="text-sm font-medium">Pending Approvals</span>
                </div>
                <span className="font-bold text-blue-600">08</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-50">
                <div className="flex items-center">
                  <Wrench className="text-orange-500 mr-3" size={18} />
                  <span className="text-sm font-medium">In Workshop</span>
                </div>
                <span className="font-bold text-orange-600">14</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-50">
                <div className="flex items-center">
                  <CheckCircle2 className="text-green-500 mr-3" size={18} />
                  <span className="text-sm font-medium">Ready for Pickup</span>
                </div>
                <span className="font-bold text-green-600">03</span>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-3xl text-white shadow-xl shadow-blue-200">
            <h3 className="font-bold text-lg mb-2">Smart Insights</h3>
            <p className="text-blue-100 text-sm leading-relaxed">
              AI suggests scheduling 3 more technicians for Thursday afternoon based on historical trends.
            </p>
            <button className="mt-4 w-full py-2 bg-white/20 hover:bg-white/30 rounded-xl font-semibold text-sm backdrop-blur-md transition-colors">
              View AI Optimization
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
