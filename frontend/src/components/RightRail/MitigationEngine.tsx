import { useState } from 'react';
import { RangeSlider } from '../shared/RangeSlider';
import './RightRail.css';

interface Props {
  pls: number;
  isComplete: boolean;
}

export function MitigationEngine({ pls, isComplete }: Props) {
  const [epsilon, setEpsilon] = useState(0.1);
  const [applied, setApplied] = useState(false);
  const [afterPls, setAfterPls] = useState(0);

  const accLoss = ((1 - epsilon) * 5).toFixed(1);
  const plsReduction = pls > 0 ? Math.round((1 - epsilon) * 73) : 0;

  const handleApply = () => {
    setApplied(true);
    setAfterPls(Math.max(5, Math.round(pls * epsilon * 1.5 + Math.random() * 8)));
  };

  return (
    <div className="bb-mitigation">
      <div className="bb-anomaly-header" style={{ margin: '-8px -12px 4px', width: 'calc(100% + 24px)' }}>
        MITIGATION ENGINE
      </div>
      <div className="bb-mit-row">
        <span className="bb-mit-label">DIFFERENTIAL PRIVACY</span>
        <span className="bb-mit-value">ε = {epsilon.toFixed(2)}</span>
      </div>

      <RangeSlider
        min={0.01}
        max={1.0}
        step={0.01}
        value={epsilon}
        onChange={v => { setEpsilon(v); setApplied(false); }}
      />

      <div className="bb-mit-scale">STRONGER PRIVACY ← ─ ─ ─ → HIGHER ACCURACY</div>

      <div className="bb-mit-row">
        <span className="bb-mit-label">EST. ACCURACY LOSS</span>
        <span className={`bb-mit-stat-val ${Number(accLoss) > 5 ? 'bb-mit-stat-val--warn' : ''}`}>{accLoss}%</span>
      </div>
      <div className="bb-mit-row">
        <span className="bb-mit-label">EST. PLS REDUCTION</span>
        <span className={`bb-mit-stat-val ${plsReduction > 0 ? 'bb-mit-stat-val--good' : ''}`}>{plsReduction}%</span>
      </div>

      <button
        className="bb-mit-btn"
        onClick={handleApply}
        disabled={!isComplete || pls === 0}
      >
        APPLY MITIGATION
      </button>

      {applied && (
        <>
          <div className="bb-compare">
            <span className="bb-compare-label">BEFORE</span>
            <span className="bb-compare-val bb-compare-val--before">[{Math.round(pls)}]</span>
            <div className="bb-compare-bar">
              <div className="bb-compare-fill bb-compare-fill--before" style={{ width: `${pls}%` }} />
            </div>
          </div>
          <div className="bb-compare">
            <span className="bb-compare-label">AFTER</span>
            <span className="bb-compare-val bb-compare-val--after">[{afterPls}]</span>
            <div className="bb-compare-bar">
              <div className="bb-compare-fill bb-compare-fill--after" style={{ width: `${afterPls}%` }} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
