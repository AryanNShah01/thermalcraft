import { useEffect, useState } from 'react';
import { SimulationProvider, useSimulation } from './context/SimulationContext';
import TopBar from './components/TopBar';
import TabBar from './components/TabBar';
import InputPanel from './components/input/InputPanel';
import DesignView from './components/output/DesignView';
import ResultsPage from './components/results/ResultsPage';
import CompareHistoryView from './components/output/CompareHistoryView';

function Shell() {
  const { completedRunCount, result } = useSimulation();
  const [activeTab, setActiveTab] = useState('design');

  useEffect(() => {
    if (completedRunCount > 0) setActiveTab('results');
  }, [completedRunCount]);

  return (
    <div className="h-screen w-screen flex flex-col bg-base overflow-hidden">
      <TopBar />
      <TabBar active={activeTab} onChange={setActiveTab} resultsReady={!!result} />
      <div className="flex-1 flex min-h-0">
        {activeTab === 'design' && (
          <>
            <InputPanel />
            <DesignView onViewResults={() => setActiveTab('results')} />
          </>
        )}
        {activeTab === 'results' && <ResultsPage onEditDesign={() => setActiveTab('design')} />}
        {activeTab === 'compare' && <CompareHistoryView />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SimulationProvider>
      <Shell />
    </SimulationProvider>
  );
}
