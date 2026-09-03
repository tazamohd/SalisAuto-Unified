import { useState } from "react";
import { Layout } from "@/components/Layout";
import { Dashboard } from "@/pages/Dashboard";

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      <Dashboard activeTab={activeTab} />
    </Layout>
  );
}
