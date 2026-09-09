import ComparisonCard from './ComparisonCard';
import RunHistoryCard from './RunHistoryCard';

export default function CompareHistoryView() {
  return (
    <div className="flex-1 h-full overflow-y-auto p-3">
      <div className="panel-label px-1 mb-3">
        Optimization &amp; Comparison — ranked across the current site &amp; openings context
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[1.3fr_1fr] gap-3">
        <ComparisonCard limit={10} chartHeightClass="h-[420px]" title="Ranked Configurations (top 10 of 84)" />
        <RunHistoryCard maxHeightClass="max-h-[420px]" />
      </div>
    </div>
  );
}
