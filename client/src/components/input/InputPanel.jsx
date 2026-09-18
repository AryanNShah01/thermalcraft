import { useState } from 'react';
import StepAccordion from '../common/StepAccordion';
import LocationSection from './LocationSection';
import AmbientConditions from './AmbientConditions';
import ShelterDesignSection from './ShelterDesignSection';
import OpeningsSection from './OpeningsSection';
import MaterialSystem from './MaterialSystem';
import { useSimulation } from '../../context/SimulationContext';

const REGION_LABELS = { ladakh: 'Ladakh', siachen: 'Siachen Glacier', spiti: 'Spiti Valley', kaza: 'Kaza' };
const SHAPE_LABELS = { rectangular: 'House', dome: 'Dome', vault: 'Vault' };
const SIZE_LABELS = { small: 'Small', medium: 'Medium', large: 'Large' };
const ORIENTATION_LABELS = { south: 'South-facing', east: 'East-facing', west: 'West-facing', north: 'North-facing' };

export default function InputPanel() {
  const {
    runFullSimulation,
    isRunning,
    region,
    season,
    shape,
    size,
    orientation,
    doors,
    windows,
    ventilation,
    materials,
    wallLayers,
    hasClimateOverride,
  } = useSimulation();

  const [openStep, setOpenStep] = useState('location');
  const toggle = (step) => setOpenStep((prev) => (prev === step ? null : step));

  const materialNames = wallLayers
    .map((l) => materials.find((m) => m.id === l.materialId)?.name)
    .filter(Boolean);

  return (
    <div className="w-[380px] shrink-0 h-full overflow-y-auto p-3 space-y-2.5 border-r border-panel-border">
      <div className="px-1">
        <div className="panel-label">Design Your Shelter</div>
        <p className="text-[10px] text-slate-500 mt-0.5">Work through the steps below, then run the simulation.</p>
      </div>

      <StepAccordion
        step={1}
        title="Where & When"
        summary={`${REGION_LABELS[region] || region} · ${season === 'winter' ? 'Winter' : 'Summer'}`}
        isOpen={openStep === 'location'}
        onToggle={() => toggle('location')}
      >
        <LocationSection />
      </StepAccordion>

      <StepAccordion
        step={2}
        title="Today's Weather"
        summary={hasClimateOverride ? 'Custom reading in use' : 'Live data loaded'}
        badge={hasClimateOverride && (
          <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-accent-teal/15 text-accent-teal">custom</span>
        )}
        isOpen={openStep === 'ambient'}
        onToggle={() => toggle('ambient')}
      >
        <AmbientConditions />
      </StepAccordion>

      <StepAccordion
        step={3}
        title="Shape & Size"
        summary={`${SHAPE_LABELS[shape] || shape} · ${SIZE_LABELS[size] || size} · ${ORIENTATION_LABELS[orientation] || orientation}`}
        isOpen={openStep === 'design'}
        onToggle={() => toggle('design')}
      >
        <ShelterDesignSection />
      </StepAccordion>

      <StepAccordion
        step={4}
        title="Doors & Windows"
        summary={`${doors} door${doors === 1 ? '' : 's'} · ${windows} window${windows === 1 ? '' : 's'} · ${ventilation} airflow`}
        isOpen={openStep === 'openings'}
        onToggle={() => toggle('openings')}
      >
        <OpeningsSection />
      </StepAccordion>

      <StepAccordion
        step={5}
        title="Wall Materials"
        summary={materialNames.length ? materialNames.join(' + ') : 'Not chosen yet'}
        isOpen={openStep === 'materials'}
        onToggle={() => toggle('materials')}
      >
        <MaterialSystem />
      </StepAccordion>

      <button
        onClick={runFullSimulation}
        disabled={isRunning}
        className="w-full py-3 rounded-lg font-semibold text-sm bg-accent-blue text-white hover:bg-blue-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-accent-blue/20 sticky bottom-0"
      >
        {isRunning ? 'Running Simulation…' : '▶ Run Simulation'}
      </button>
    </div>
  );
}
