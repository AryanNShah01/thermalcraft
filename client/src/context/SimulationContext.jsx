import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchClimate,
  fetchComparison,
  fetchHistory,
  fetchMaterials,
  fetchRegions,
  fetchSimulationResult,
  runSimulation,
} from '../api/client';

const SimulationContext = createContext(null);

// Must match DATE_WINDOWS in server/services/weatherService.js.
const LIVE_OPTION = { value: 'live', label: 'Live — today’s real weather' };
const DATE_RANGE_PRESETS = {
  winter: [
    LIVE_OPTION,
    { value: 'jan1-7', label: 'Past week: Jan 1 – Jan 7' },
    { value: 'jan8-14', label: 'Past week: Jan 8 – Jan 14' },
    { value: 'dec15-21', label: 'Past week: Dec 15 – Dec 21' },
  ],
  summer: [
    LIVE_OPTION,
    { value: 'jul1-7', label: 'Past week: Jul 1 – Jul 7' },
    { value: 'jul8-14', label: 'Past week: Jul 8 – Jul 14' },
    { value: 'jun20-26', label: 'Past week: Jun 20 – Jun 26' },
  ],
};

// Ladakh's cold season runs roughly Oct–Mar (mirrors seasonForDate on the server).
const currentSeason = () => {
  const m = new Date().getMonth() + 1;
  return m >= 4 && m <= 9 ? 'summer' : 'winter';
};

let layerUid = 0;
const nextLayerUid = () => `layer-${++layerUid}-${Date.now()}`;

export function SimulationProvider({ children }) {
  const [regions, setRegions] = useState([]);
  const [region, setRegion] = useState('ladakh');
  const [season, setSeasonState] = useState(currentSeason);
  const [dateRange, setDateRangeState] = useState('live');

  // Live mode always means "now", so its season is today's; picking a season
  // yourself switches to that season's first real past week.
  const setSeason = useCallback((s) => {
    setSeasonState(s);
    setDateRangeState(DATE_RANGE_PRESETS[s][1].value);
  }, []);
  const setDateRange = useCallback((d) => {
    setDateRangeState(d);
    if (d === 'live') setSeasonState(currentSeason());
  }, []);

  const [shape, setShape] = useState('dome');
  const [size, setSize] = useState('medium');
  const [orientation, setOrientation] = useState('south');

  // Openings: doors/windows/ventilation — feeds heat-loss-through-openings calc.
  const [doors, setDoors] = useState(1);
  const [windows, setWindows] = useState(2);
  const [ventilation, setVentilation] = useState('medium');
  const openings = useMemo(() => ({ doors, windows, ventilation }), [doors, windows, ventilation]);

  const [materials, setMaterials] = useState([]);
  const [climate, setClimate] = useState(null);

  // User-typed overrides for the live-fetched climate readout — null means
  // "use the live/derived value". Cleared whenever region/season changes so
  // a stale override from a different site doesn't silently carry over.
  const [climateOverride, setClimateOverride] = useState({
    avgTemp: null,
    solarIrradiance: null,
    windSpeed: null,
    cloudCover: null,
  });
  const setClimateOverrideField = useCallback((field, value) => {
    setClimateOverride((prev) => ({ ...prev, [field]: value }));
  }, []);
  const hasClimateOverride = useMemo(
    () => Object.values(climateOverride).some((v) => v !== null && v !== undefined),
    [climateOverride]
  );

  // Wall layers: ordered list of { uid, materialId }, supports composite walls.
  const [wallLayers, setWallLayers] = useState([]);

  const [result, setResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  // Snapshot of the params behind the currently-shown result — compared
  // against the live inputs so the UI can tell the user "you've changed
  // something, click Run Simulation to see it reflected" instead of
  // silently re-simulating on every keystroke/click.
  const [lastRunSnapshot, setLastRunSnapshot] = useState(null);

  const [comparison, setComparison] = useState(null);
  const [isComparing, setIsComparing] = useState(false);
  const [history, setHistory] = useState([]);

  // Load the region + material libraries once via the API layer (never hardcode inline).
  useEffect(() => {
    fetchRegions().then(setRegions);
    fetchMaterials().then((data) => {
      setMaterials(data);
      if (data.length) {
        setWallLayers([{ uid: nextLayerUid(), materialId: data[0].id }]);
      }
    });
    fetchHistory(10).then(setHistory);
  }, []);

  // Re-fetch the climate profile whenever the site or date window changes,
  // and drop any manual override — it belonged to the previous readings.
  useEffect(() => {
    fetchClimate(region, season, dateRange).then(setClimate);
    setClimateOverride({ avgTemp: null, solarIrradiance: null, windSpeed: null, cloudCover: null });
  }, [region, season, dateRange]);

  const comboKey = useMemo(
    () => wallLayers.map((l) => l.materialId).join('+') || 'rammed-earth',
    [wallLayers]
  );

  // At most one 'custom' layer is ever allowed (enforced in the UI), so its
  // properties can travel as a single flat object alongside the combo string
  // — same pattern as climateOverride above — instead of needing to encode
  // per-layer values into the comboKey itself.
  const customMaterial = useMemo(
    () => wallLayers.find((l) => l.materialId === 'custom')?.customProps || null,
    [wallLayers]
  );

  // Identifies "the inputs behind the result currently on screen" so we can
  // tell whether the user has changed anything since the last run.
  const buildSnapshot = useCallback(
    (materialCombo) =>
      JSON.stringify({
        materialCombo,
        orientation,
        size,
        shape,
        region,
        season,
        dateRange,
        openings,
        climateOverride: hasClimateOverride ? climateOverride : null,
        customMaterial,
      }),
    [orientation, size, shape, region, season, dateRange, openings, climateOverride, hasClimateOverride, customMaterial]
  );
  const currentSnapshot = buildSnapshot(comboKey);
  const hasPendingChanges = lastRunSnapshot !== null && lastRunSnapshot !== currentSnapshot;
  // The inputs that actually produced the result on screen — the Results
  // page describes these, not whatever the user has edited since.
  const resultInputs = useMemo(() => (lastRunSnapshot ? JSON.parse(lastRunSnapshot) : null), [lastRunSnapshot]);

  // Bumped only when an explicit "Run Simulation" finishes (not the silent
  // first load), so the app can open the Results page at the right moment.
  const [completedRunCount, setCompletedRunCount] = useState(0);

  const fetchResultFor = useCallback(
    async (materialCombo) => {
      const data = await fetchSimulationResult({
        materialCombo,
        orientation,
        size,
        shape,
        region,
        season,
        dateRange,
        openings,
        climateOverride: hasClimateOverride ? climateOverride : undefined,
        customMaterial: customMaterial || undefined,
      });
      setResult(data);
    },
    [orientation, size, shape, region, season, dateRange, openings, climateOverride, hasClimateOverride, customMaterial]
  );

  const loadComparison = useCallback(async () => {
    setIsComparing(true);
    try {
      const data = await fetchComparison({ region, season, size, openings });
      setComparison(data);
    } finally {
      setIsComparing(false);
    }
  }, [region, season, size, openings]);

  // Load ONE initial result as soon as materials/wall layers are ready, so
  // the page isn't blank on first paint. Deliberately does NOT re-run on
  // every later input change — only the explicit "Run Simulation" button
  // does that (see runFullSimulation below). Firing once off [materials.length]
  // works because that value only ever goes 0 -> N, exactly once.
  //
  // Guarded with a ref (not just the lastRunSnapshot state check) because
  // React StrictMode double-invokes effects in dev — both invocations run
  // before the first fetch's state update commits, so a state-only guard
  // lets a real ANSYS solve (~15s, a real license slot) fire twice on every
  // page load. The ref is set synchronously, so the second invocation sees
  // it immediately and bails out.
  const initialFetchStartedRef = useRef(false);
  useEffect(() => {
    if (materials.length && wallLayers.length && lastRunSnapshot === null && !initialFetchStartedRef.current) {
      initialFetchStartedRef.current = true;
      setIsRunning(true);
      setProgress(0);
      const tick = setInterval(() => {
        setProgress((p) => Math.min(92, p + Math.random() * 12 + 4));
      }, 220);
      fetchResultFor(comboKey)
        .then(() => setLastRunSnapshot(buildSnapshot(comboKey)))
        .finally(() => {
          clearInterval(tick);
          setProgress(100);
          setTimeout(() => {
            setIsRunning(false);
            setProgress(0);
          }, 350);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [materials.length]);

  // Re-run the optimization/comparison sweep whenever the site/geometry context changes.
  useEffect(() => {
    loadComparison();
  }, [loadComparison]);

  const addLayer = useCallback((materialId) => {
    setWallLayers((layers) => [...layers, { uid: nextLayerUid(), materialId }]);
  }, []);

  // Only one custom layer is allowed at a time — its raw properties (not a
  // material id) travel through the whole stack as the separate
  // `customMaterial` object above, so a second one would be ambiguous.
  const addCustomLayer = useCallback((customProps) => {
    setWallLayers((layers) =>
      layers.some((l) => l.materialId === 'custom')
        ? layers
        : [...layers, { uid: nextLayerUid(), materialId: 'custom', customProps }]
    );
  }, []);

  const removeLayer = useCallback((uid) => {
    setWallLayers((layers) => (layers.length > 1 ? layers.filter((l) => l.uid !== uid) : layers));
  }, []);

  const runFullSimulation = useCallback(async () => {
    setIsRunning(true);
    setProgress(0);
    const tick = setInterval(() => {
      setProgress((p) => Math.min(92, p + Math.random() * 18 + 6));
    }, 180);
    try {
      const data = await runSimulation({
        materialCombo: comboKey,
        orientation,
        size,
        shape,
        region,
        season,
        dateRange,
        openings,
        climateOverride: hasClimateOverride ? climateOverride : undefined,
        customMaterial: customMaterial || undefined,
      });
      setProgress(100);
      setResult(data);
      setLastRunSnapshot(buildSnapshot(comboKey));
      setCompletedRunCount((n) => n + 1);
      fetchHistory(10).then(setHistory);
    } finally {
      clearInterval(tick);
      setTimeout(() => {
        setIsRunning(false);
        setProgress(0);
      }, 350);
    }
  }, [comboKey, orientation, size, shape, region, season, dateRange, openings, climateOverride, hasClimateOverride, customMaterial, buildSnapshot]);

  const value = {
    regions,
    region,
    setRegion,
    season,
    setSeason,
    dateRange,
    setDateRange,
    dateRangePresets: DATE_RANGE_PRESETS[season] || DATE_RANGE_PRESETS.winter,

    shape,
    setShape,
    size,
    setSize,
    orientation,
    setOrientation,

    doors,
    setDoors,
    windows,
    setWindows,
    ventilation,
    setVentilation,
    openings,

    materials,
    climate,
    climateOverride,
    setClimateOverrideField,
    hasClimateOverride,

    wallLayers,
    addLayer,
    addCustomLayer,
    removeLayer,
    comboKey,
    customMaterial,

    result,
    isRunning,
    progress,
    runFullSimulation,
    hasPendingChanges,
    resultInputs,
    completedRunCount,

    comparison,
    isComparing,
    loadComparison,

    history,
  };

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
}

export function useSimulation() {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used within SimulationProvider');
  return ctx;
}
