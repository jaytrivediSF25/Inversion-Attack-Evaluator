import type { HeatmapCell } from '../../hooks/useAuditSimulation';
import './CenterPanel.css';

interface Props {
  scores: number[];
  anomalyCount: number;
  cells: HeatmapCell[];
}

export function StatsBar({ scores, anomalyCount, cells }: Props) {
  const min = scores.length > 0 ? Math.min(...scores) : 0;
  const max = scores.length > 0 ? Math.max(...scores) : 0;
  const mean = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  const attrMax: Record<string, number> = {};
  for (const c of cells) {
    if (c.filled) attrMax[c.attribute] = Math.max(attrMax[c.attribute] || 0, c.sensitivity);
  }
  const ranked = Object.entries(attrMax).sort((a, b) => b[1] - a[1]);
  const maxDelta = ranked.length > 0 ? ranked[0][1] : 1;

  const stats = [
    { label: 'MIN', value: min.toFixed(2), dim: true, highlight: false },
    { label: 'MEAN', value: mean.toFixed(2), dim: false, highlight: false },
    { label: 'MAX', value: max.toFixed(2), dim: false, highlight: false },
    { label: 'ANOMALIES', value: String(anomalyCount), dim: false, highlight: anomalyCount > 0 },
  ];

  return (
    <div className="center__bottom">
      <div className="center__bottom-left">
        {stats.map(s => (
          <div key={s.label} className={`stat-cell ${s.highlight ? 'stat-cell--highlight' : ''}`}>
            <div className="stat-cell__label">{s.label}</div>
            <div className={`stat-cell__value ${s.dim ? 'stat-cell__value--dim' : ''}`}>{s.value}</div>
          </div>
        ))}
      </div>
      <div className="center__bottom-right">
        <div className="sensitivity-ranking">
          <div className="sensitivity-ranking__header">SENSITIVITY RANKING</div>
          {ranked.slice(0, 5).map(([attr, score], i) => (
            <div key={attr} className="sensitivity-row">
              <span className="sensitivity-rank">#{i + 1}</span>
              <span className="sensitivity-name">{attr}</span>
              <div className="sensitivity-bar-track">
                <div
                  className="sensitivity-bar-fill"
                  style={{
                    width: `${(score / maxDelta) * 100}%`,
                    background: i === 0 ? '#ff2222' : '#333333',
                  }}
                />
              </div>
              <span className="sensitivity-delta">Δ {score.toFixed(2)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
