import ComparisonCard from './ComparisonCard';
import RunHistoryCard from './RunHistoryCard';
import PanelTitle from '../common/PanelTitle';
import { IconSearch } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

export default function CompareHistoryView() {
  const { comparison } = useSimulation();
  const total = comparison?.configurationsEvaluated;

  return (
    <div className="flex-1 h-full overflow-y-auto p-3">
      <div className="px-1 mb-3">
        <div className="panel-label">Find Your Best Design</div>
        <p className="text-[11px] text-slate-500 mt-0.5">
          We automatically test {total ?? 'every'} combinations of shape, orientation and materials for your site and
          rank them so you don't have to guess.
        </p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-3">
        <ComparisonCard
          limit={10}
          chartHeightClass="h-[420px]"
          title={<PanelTitle icon={IconSearch} text={`Top 10 of ${total ?? '…'} Combinations Tried`} />}
        />
        <RunHistoryCard maxHeightClass="max-h-[420px]" />
      </div>
    </div>
  );
}
