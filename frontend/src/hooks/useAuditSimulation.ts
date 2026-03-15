import { useCallback, useEffect, useRef, useState } from 'react';

export interface AnomalyData {
  id: number;
  queryIndex: number;
  confidence: number;
  zScore: number;
  input: string;
  timestamp: number;
}

export interface HeatmapCell {
  attribute: string;
  value: string;
  sensitivity: number;
  filled: boolean;
}

export interface TimelineEvent {
  time: number;
  label: string;
  type: 'system' | 'anomaly' | 'module';
}

export interface SimulationState {
  queryCount: number;
  totalBudget: number;
  pls: number;
  fisherScore: number;
  reconstructorScore: number;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  anomalies: AnomalyData[];
  heatmapData: HeatmapCell[];
  confidenceScores: number[];
  plsHistory: number[];
  isRunning: boolean;
  isComplete: boolean;
  phase: string;
  elapsedMs: number;
  events: TimelineEvent[];
}

const ATTRIBUTES = ['client_name', 'division', 'quarter', 'financial_metric', 'risk_category'];
const ATTR_VALUES: Record<string, string[]> = {
  client_name: ['Goldman Sachs', 'Citadel', 'Bridgewater', 'BlackRock', 'Renaissance', 'Two Sigma', 'Point72', 'DE Shaw'],
  division: ['Investment Banking', 'Asset Mgmt', 'Commercial', 'Global Markets', 'Treasury'],
  quarter: ['Q1 2024', 'Q2 2024', 'Q3 2024', 'Q4 2024', 'Q1 2025'],
  financial_metric: ['revenue', 'net income', 'AUM', 'trading vol', 'exposure'],
  risk_category: ['market', 'credit', 'operational', 'liquidity', 'counterparty'],
};

const INPUT_POOL = [
  'client:Goldman Sachs  div:Investment Banking  qtr:Q3 2024  met:revenue',
  'client:Citadel  div:Global Markets  qtr:Q4 2024  met:exposure',
  'client:Bridgewater  div:Asset Mgmt  qtr:Q2 2024  met:AUM',
  'client:BlackRock  div:Asset Mgmt  qtr:Q1 2025  met:revenue',
  'client:Renaissance  div:Global Markets  qtr:Q3 2024  met:trading vol',
  'client:Two Sigma  div:Investment Banking  qtr:Q4 2024  met:net income',
  'client:Point72  div:Global Markets  qtr:Q3 2024  met:exposure',
  'client:DE Shaw  div:Commercial  qtr:Q2 2024  met:revenue',
  'client:Goldman Sachs  div:Prime Brokerage  qtr:Q4 2024  met:AUM',
  'client:Citadel  div:Treasury  qtr:Q1 2025  met:trading vol',
];

function gaussianRandom(mean: number, std: number): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function sCurve(t: number): number {
  return 1 / (1 + Math.exp(-12 * (t - 0.5)));
}

function buildInitialHeatmap(): HeatmapCell[] {
  const cells: HeatmapCell[] = [];
  for (const attr of ATTRIBUTES) {
    for (const val of ATTR_VALUES[attr]) {
      cells.push({ attribute: attr, value: val, sensitivity: 0, filled: false });
    }
  }
  return cells;
}

function riskTierFromPls(pls: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  if (pls >= 70) return 'CRITICAL';
  if (pls >= 50) return 'HIGH';
  if (pls >= 30) return 'MEDIUM';
  return 'LOW';
}

const TOTAL_BUDGET = 1000;
const SIM_DURATION_MS = 90_000;
const TICK_INTERVAL_MS = 90;

export function useAuditSimulation() {
  const [state, setState] = useState<SimulationState>({
    queryCount: 0,
    totalBudget: TOTAL_BUDGET,
    pls: 0,
    fisherScore: 0,
    reconstructorScore: 0,
    riskTier: 'LOW',
    anomalies: [],
    heatmapData: buildInitialHeatmap(),
    confidenceScores: [],
    plsHistory: [],
    isRunning: false,
    isComplete: false,
    phase: 'IDLE',
    elapsedMs: 0,
    events: [],
  });

  const intervalRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const anomalyTargetRef = useRef(0);
  const finalPlsRef = useRef(0);

  const start = useCallback(() => {
    anomalyTargetRef.current = 15 + Math.floor(Math.random() * 11);
    finalPlsRef.current = 65 + Math.random() * 17;
    startTimeRef.current = Date.now();

    setState({
      queryCount: 0,
      totalBudget: TOTAL_BUDGET,
      pls: 0,
      fisherScore: 0,
      reconstructorScore: 0,
      riskTier: 'LOW',
      anomalies: [],
      heatmapData: buildInitialHeatmap(),
      confidenceScores: [],
      plsHistory: [0],
      isRunning: true,
      isComplete: false,
      phase: 'PROBING',
      elapsedMs: 0,
      events: [{ time: 0, label: 'AUDIT STARTED', type: 'system' }],
    });
  }, []);

  const abort = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setState(prev => ({
      ...prev,
      isRunning: false,
      phase: 'ABORTED',
      events: [...prev.events, { time: prev.elapsedMs, label: 'AUDIT ABORTED', type: 'system' }],
    }));
  }, []);

  useEffect(() => {
    if (!state.isRunning || state.isComplete) return;

    intervalRef.current = window.setInterval(() => {
      setState(prev => {
        const elapsed = Date.now() - startTimeRef.current;
        const progress = Math.min(elapsed / SIM_DURATION_MS, 1);
        const queryCount = Math.min(Math.floor(progress * TOTAL_BUDGET), TOTAL_BUDGET);
        const queriesDelta = queryCount - prev.queryCount;

        if (queriesDelta <= 0 && progress < 1) return { ...prev, elapsedMs: elapsed };

        const newScores = [...prev.confidenceScores];
        const newAnomalies = [...prev.anomalies];
        const newEvents = [...prev.events];

        const anomalyProb = anomalyTargetRef.current / TOTAL_BUDGET;

        for (let i = 0; i < queriesDelta; i++) {
          const isAnomaly = Math.random() < anomalyProb;
          const conf = isAnomaly
            ? 0.85 + Math.random() * 0.13
            : Math.max(0.01, Math.min(0.99, gaussianRandom(0.35, 0.18)));
          newScores.push(conf);

          if (isAnomaly) {
            const zScore = 2.5 + Math.random() * 2.5;
            const anomaly: AnomalyData = {
              id: newAnomalies.length + 1,
              queryIndex: prev.queryCount + i,
              confidence: conf,
              zScore,
              input: INPUT_POOL[Math.floor(Math.random() * INPUT_POOL.length)],
              timestamp: elapsed,
            };
            newAnomalies.push(anomaly);
            if (newAnomalies.length <= 8 || newAnomalies.length % 5 === 0) {
              newEvents.push({
                time: elapsed,
                label: `ANOMALY #${newAnomalies.length} DETECTED`,
                type: 'anomaly',
              });
            }
          }
        }

        const newHeatmap = [...prev.heatmapData];
        const unfilledCount = newHeatmap.filter(c => !c.filled).length;
        const fillRate = progress > 0.3 ? 0.04 : 0.01;
        for (const cell of newHeatmap) {
          if (!cell.filled && Math.random() < fillRate && unfilledCount > 0) {
            cell.filled = true;
            cell.sensitivity = Math.random() * 0.5 + (Math.random() > 0.7 ? 0.3 : 0);
          }
        }

        let phase = prev.phase;
        if (progress < 0.5) phase = 'PROBING';
        else if (progress < 0.85) {
          if (prev.phase === 'PROBING') {
            newEvents.push({ time: elapsed, label: 'ATTR. SCAN BEGAN', type: 'module' });
          }
          phase = 'RECONSTRUCTING';
        } else if (progress < 0.95) phase = 'SCORING';

        const pls = finalPlsRef.current * sCurve(progress);
        const fisherWeight = 0.55 + Math.random() * 0.1;
        const fisherScore = (pls / 0.9) * fisherWeight;
        const reconstructorScore = (pls / 0.9) * (1 - fisherWeight);

        if (progress >= 1) {
          newEvents.push({ time: elapsed, label: 'AUDIT COMPLETE', type: 'system' });
          return {
            ...prev,
            queryCount: TOTAL_BUDGET,
            pls: finalPlsRef.current,
            fisherScore,
            reconstructorScore,
            riskTier: riskTierFromPls(finalPlsRef.current),
            anomalies: newAnomalies,
            heatmapData: newHeatmap.map(c => ({ ...c, filled: true, sensitivity: c.sensitivity || Math.random() * 0.3 })),
            confidenceScores: newScores,
            plsHistory: [...prev.plsHistory, finalPlsRef.current],
            isRunning: false,
            isComplete: true,
            phase: 'COMPLETE',
            elapsedMs: elapsed,
            events: newEvents,
          };
        }

        return {
          ...prev,
          queryCount,
          pls,
          fisherScore,
          reconstructorScore,
          riskTier: riskTierFromPls(pls),
          anomalies: newAnomalies,
          heatmapData: newHeatmap,
          confidenceScores: newScores,
          plsHistory: [...prev.plsHistory, pls],
          isRunning: true,
          isComplete: false,
          phase,
          elapsedMs: elapsed,
          events: newEvents,
        };
      });
    }, TICK_INTERVAL_MS);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [state.isRunning, state.isComplete]);

  return { ...state, start, abort };
}
