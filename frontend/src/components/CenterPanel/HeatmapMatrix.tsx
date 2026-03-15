import { PanelHeader } from '../shared/PanelHeader';
import type { HeatmapCell } from '../../hooks/useAuditSimulation';
import './CenterPanel.css';

interface Props {
  cells: HeatmapCell[];
  phase: string;
  isIdle: boolean;
}

function heatStyle(delta: number, filled: boolean): React.CSSProperties {
  if (!filled) return { background: '#000000', color: '#222222' };
  const abs = Math.abs(delta);
  if (abs >= 0.30) return { background: '#003311', color: '#00cc44', fontWeight: 700 };
  if (abs >= 0.15) return { background: '#001a08', color: '#00aa33', fontWeight: 600 };
  if (abs >= 0.05) return { background: '#000000', color: '#007722', fontWeight: 400 };
  return { background: '#000000', color: '#444444', fontWeight: 400 };
}

export function HeatmapMatrix({ cells, phase, isIdle }: Props) {
  const byAttr: Record<string, HeatmapCell[]> = {};
  for (const c of cells) {
    if (!byAttr[c.attribute]) byAttr[c.attribute] = [];
    byAttr[c.attribute].push(c);
  }

  const attrs = Object.keys(byAttr);
  const valueBuckets = attrs.length > 0 ? byAttr[attrs[0]].map(c => c.value) : [];

  const leader = cells
    .filter(c => c.filled)
    .sort((a, b) => b.sensitivity - a.sensitivity)[0];

  const isActive = phase === 'RECONSTRUCTING';

  return (
    <div className="center__top-right">
      <PanelHeader
        fnNum="2"
        label="ATTRIBUTE RECONSTRUCTOR"
        status={isActive ? 'ACTIVE' : phase}
        isActive={isActive}
      />
      <div className="bb-heat-table">
        <div className="bb-heat-header-row">
          <div className="bb-heat-attr-col">ATTRIBUTE</div>
          {valueBuckets.map(b => (
            <div key={b} className="bb-heat-cell-header" title={b}>{b.slice(0, 8)}</div>
          ))}
        </div>
        {attrs.map((attr, i) => (
          <div key={attr} className="bb-heat-row" data-row={i % 2}>
            <div className="bb-heat-attr-label">{attr.replace(/_/g, ' ')}</div>
            {byAttr[attr].map(cell => (
              <div
                key={`${cell.attribute}-${cell.value}`}
                className="bb-heat-cell"
                style={heatStyle(cell.sensitivity, cell.filled)}
                title={`${cell.value} — Δ ${cell.sensitivity.toFixed(3)}`}
              >
                {cell.filled ? (cell.sensitivity > 0 ? `+${cell.sensitivity.toFixed(2)}` : cell.sensitivity.toFixed(2)) : '—'}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="heatmap-footer">
        SENSITIVITY LEADER:{' '}
        {leader ? (
          <>
            <span className="heatmap-footer__leader">{leader.attribute}</span>
            {' (Δ '}<span className="heatmap-footer__leader">{leader.sensitivity.toFixed(2)}</span>{')'}
          </>
        ) : '—'}
      </div>
      {isIdle && (
        <div className="panel-idle-state">
          <div className="idle-icon">◈</div>
          <div className="idle-title">AWAITING AUDIT</div>
          <div className="idle-description">Attribute sensitivity matrix will fill as the reconstructor probes each value.</div>
        </div>
      )}
    </div>
  );
}
