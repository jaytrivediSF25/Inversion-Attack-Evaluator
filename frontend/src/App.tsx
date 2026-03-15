import { useMemo, useState } from 'react';
import { TopBar } from './components/TopBar/TopBar';
import { TargetConfig } from './components/LeftRail/TargetConfig';
import { ConfidenceChart } from './components/CenterPanel/ConfidenceChart';
import { HeatmapMatrix } from './components/CenterPanel/HeatmapMatrix';
import { StatsBar } from './components/CenterPanel/StatsBar';
import { PLSDisplay } from './components/RightRail/PLSDisplay';
import { FindingsFeed } from './components/RightRail/FindingsFeed';
import { MitigationEngine } from './components/RightRail/MitigationEngine';
import { AuditTimeline } from './components/BottomBar/AuditTimeline';
import { useAuditSimulation } from './hooks/useAuditSimulation';

export default function App() {
  const sim = useAuditSimulation();
  const [activeTab, setActiveTab] = useState('AUDIT MONITOR');

  const filledAttrs = useMemo(() => {
    const attrs = new Set<string>();
    for (const c of sim.heatmapData) if (c.filled) attrs.add(c.attribute);
    return attrs.size;
  }, [sim.heatmapData]);

  const totalAttrs = useMemo(() => {
    return new Set(sim.heatmapData.map(c => c.attribute)).size;
  }, [sim.heatmapData]);

  return (
    <div style={{
      width: '100vw',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      background: '#000000',
    }}>
      <TopBar
        phase={sim.phase}
        isRunning={sim.isRunning}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <TargetConfig
          onLaunch={sim.start}
          onAbort={sim.abort}
          isRunning={sim.isRunning}
          isComplete={sim.isComplete}
        />

        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: '#000000',
        }}>
          <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
            <ConfidenceChart
              scores={sim.confidenceScores}
              anomalies={sim.anomalies}
              queryCount={sim.queryCount}
              totalBudget={sim.totalBudget}
              phase={sim.phase}
              isIdle={sim.phase === 'IDLE'}
            />
            <HeatmapMatrix cells={sim.heatmapData} phase={sim.phase} isIdle={sim.phase === 'IDLE'} />
          </div>
          <StatsBar
            scores={sim.confidenceScores}
            anomalyCount={sim.anomalies.length}
            cells={sim.heatmapData}
          />
        </div>

        <div className="rightrail">
          <PLSDisplay
            pls={sim.pls}
            fisherScore={sim.fisherScore}
            reconstructorScore={sim.reconstructorScore}
            riskTier={sim.riskTier}
            anomalyCount={sim.anomalies.length}
            attributesReconstructed={filledAttrs}
            totalAttributes={totalAttrs}
            queryCount={sim.queryCount}
          />
          <FindingsFeed anomalies={sim.anomalies} />
          <MitigationEngine pls={sim.pls} isComplete={sim.isComplete} />
        </div>
      </div>

      <AuditTimeline events={sim.events} plsHistory={sim.plsHistory} />
    </div>
  );
}
