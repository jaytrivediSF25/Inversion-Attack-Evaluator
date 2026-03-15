import type { AnomalyData } from '../../hooks/useAuditSimulation';
import './RightRail.css';

interface Props {
  anomalies: AnomalyData[];
}

function parseClient(input: string): string {
  const match = input.match(/client:([^ ]+(?:\s[^ :]+)*)/);
  return match ? match[1].trim() : input.slice(0, 16);
}

export function FindingsFeed({ anomalies }: Props) {
  return (
    <div className="bb-anomaly-section">
      <div className="bb-anomaly-header">FLAGGED ANOMALIES</div>
      <div className="bb-anomaly-body">
        {anomalies.length === 0 ? (
          <div className="bb-anomaly-empty">Awaiting anomaly detection...</div>
        ) : (
          anomalies.slice().reverse().map(a => (
            <div
              key={a.id}
              className="bb-anomaly-row"
              data-severity={a.confidence >= 0.93 ? 'high' : 'normal'}
            >
              <span className="bb-anomaly-idx">{String(a.queryIndex).padStart(4, '0')}</span>
              <span className="bb-anomaly-client">{parseClient(a.input)}</span>
              <span className="bb-anomaly-conf">{a.confidence.toFixed(3)}</span>
              <span className="bb-anomaly-zscore">+{a.zScore.toFixed(1)}σ</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
