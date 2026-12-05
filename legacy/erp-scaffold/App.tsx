
import React from 'react';
import { Switch, Route } from 'wouter';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Dashboard } from './pages/Dashboard';
import { JobCards } from './pages/JobCards';
import { Accounting } from './pages/Accounting';
import { AIHub } from './pages/AIHub';
import { Customers } from './pages/Customers';
import { Vehicles } from './pages/Vehicles';
import { Inventory } from './pages/Inventory';
import { Invoices } from './pages/Invoices';
import { Appointments } from './pages/Appointments';
import { Tools } from './pages/Tools';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { Globalization } from './pages/Globalization';
import { Security } from './pages/Security';
import { LiveAssistant } from './pages/LiveAssistant';
import { EnterpriseSuite } from './pages/EnterpriseSuite';

function App() {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-8 relative no-scrollbar">
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/enterprise-suite" component={EnterpriseSuite} />
            <Route path="/job-cards" component={JobCards} />
            <Route path="/general-ledger" component={Accounting} />
            <Route path="/journal-entries" component={Accounting} />
            <Route path="/invoices" component={Invoices} />
            <Route path="/ai-hub" component={AIHub} />
            <Route path="/live-copilot" component={LiveAssistant} />
            <Route path="/customers" component={Customers} />
            <Route path="/vehicles" component={Vehicles} />
            <Route path="/inventory" component={Inventory} />
            <Route path="/appointments" component={Appointments} />
            <Route path="/tools" component={Tools} />
            <Route path="/analytics" component={Analytics} />
            <Route path="/settings" component={Settings} />
            <Route path="/globalization" component={Globalization} />
            <Route path="/security" component={Security} />
            <Route>
              <div className="flex flex-col items-center justify-center h-[70vh] space-y-4">
                <h2 className="text-4xl font-bold text-gray-900 font-montserrat tracking-tight text-center">Cloud Module</h2>
                <p className="text-gray-500 max-w-sm text-center">This specialized feature is currently synchronizing with the central enterprise cluster.</p>
                <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mt-4"></div>
              </div>
            </Route>
          </Switch>
        </main>
      </div>
    </div>
  );
}

export default App;
