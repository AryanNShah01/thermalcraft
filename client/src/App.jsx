import { useState } from 'react';
import { SimulationProvider } from './context/SimulationContext';
import TopBar from './components/TopBar';
import TabBar from './components/TabBar';
import InputPanel from './components/input/InputPanel';
import OutputDashboard from './components/output/OutputDashboard';
import CompareHistoryView from './components/output/CompareHistoryView';

export default function App() {
  const [activeTab, setActiveTab] = useState('design');

  return (
    <SimulationProvider>
      <div className="h-screen w-screen flex flex-col bg-base overflow-hidden">
        <TopBar />
        <TabBar active={activeTab} onChange={setActiveTab} />
        <div className="flex-1 flex min-h-0">
          <InputPanel />
          {activeTab === 'design' ? <OutputDashboard /> : <CompareHistoryView />}
        </div>
      </div>
    </SimulationProvider>
  );
}
