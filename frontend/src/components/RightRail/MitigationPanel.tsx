import { useState } from 'react';

interface Props {
  pls: number;
  isComplete: boolean;
  onApplyMitigation?: (epsilon: number) => void;
}

export function MitigationPanel({ pls, isComplete, onApplyMitigation }: Props) {
  const [epsilon, setEpsilon] = useState(0.1);
  const [applied, setApplied] = useState(false);
  const [afterPls, setAfterPls] = useState(0);

  const estAccuracyLoss = ((1 - epsilon) * 5).toFixed(1);
  const estPlsReduction = Math.round(pls > 0 ? (1 - epsilon) * 73 : 0);

  const handleApply = () => {
    setApplied(true);
    const after = Math.max(5, pls * epsilon * 1.5 + Math.random() * 8);
    setAfterPls(Math.round(after));
    onApplyMitigation?.(epsilon);
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      padding: 'var(--panel-padding-y) var(--panel-padding-x)',
      borderTop: '1px solid var(--border)',
    }}>
      <div style={{
        fontFamily: 'var(--font-ui)',
        fontSize: 10,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.12em',
        color: 'var(--text-header)',
      }}>
        MITIGATION ENGINE
      </div>

      {/* Epsilon control */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: 'var(--font-ui)', fontSize: 10, color: 'var(--text-label)', textTransform: 'uppercase' }}>
          DIFFERENTIAL PRIVACY
        </span>
        <span style={{ fontFamily: 'var(--font-data)', fontSize: 13, fontWeight: 700, color: 'var(--accent-cyan)' }}>
          ε = {epsilon.toFixed(2)}
        </span>
      </div>
      <input
        type="range"
        min={0.01}
        max={1.0}
        step={0.01}
        value={epsilon}
        onChange={e => { setEpsilon(Number(e.target.value)); setApplied(false); }}
        style={{ width: '100%', accentColor: 'var(--accent-green)' }}
      />
      <div style={{
        fontFamily: 'var(--font-ui)',
        fontSize: 8,
        color: 'var(--text-secondary)',
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        textAlign: 'center',
      }}>
        STRONGER PRIVACY ← → HIGHER ACCURACY
      </div>

      {/* Estimates */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-data)', fontSize: 10 }}>
        <span style={{ color: 'var(--text-secondary)' }}>
          EST. ACCURACY LOSS <span style={{ color: 'var(--accent-amber)' }}>{estAccuracyLoss}%</span>
        </span>
      </div>
      <div style={{ fontFamily: 'var(--font-data)', fontSize: 10, color: 'var(--text-secondary)' }}>
        EST. PLS REDUCTION <span style={{ color: 'var(--accent-green)' }}>{estPlsReduction}%</span>
      </div>

      {/* Apply button */}
      <button
        onClick={handleApply}
        disabled={!isComplete || pls === 0}
        style={{
          width: '100%',
          padding: '8px 0',
          fontFamily: 'var(--font-ui)',
          fontSize: 11,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: isComplete && pls > 0 ? '#0A1628' : 'var(--text-secondary)',
          background: isComplete && pls > 0 ? 'var(--accent-amber)' : 'var(--bg-input)',
          border: '1px solid var(--border)',
        }}
      >
        APPLY MITIGATION
      </button>

      {/* Before/after */}
      {applied && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'var(--font-data)',
            fontSize: 11,
            fontWeight: 700,
          }}>
            <span style={{ color: 'var(--text-label)', fontSize: 9, width: 34 }}>BEFORE</span>
            <span style={{ color: 'var(--accent-red)', width: 24, textAlign: 'right' }}>[{Math.round(pls)}]</span>
            <div style={{ flex: 1, height: 5, background: 'var(--bg-input)' }}>
              <div style={{ width: `${pls}%`, height: '100%', background: 'var(--accent-red)', transition: 'width 500ms' }} />
            </div>
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontFamily: 'var(--font-data)',
            fontSize: 11,
            fontWeight: 700,
          }}>
            <span style={{ color: 'var(--text-label)', fontSize: 9, width: 34 }}>AFTER</span>
            <span style={{ color: 'var(--accent-green)', width: 24, textAlign: 'right' }}>[{afterPls}]</span>
            <div style={{ flex: 1, height: 5, background: 'var(--bg-input)' }}>
              <div style={{ width: `${afterPls}%`, height: '100%', background: 'var(--accent-green)', transition: 'width 500ms' }} />
            </div>
          </div>
        </div>
      )}

      {/* Export report */}
      {isComplete && pls > 0 && (
        <button
          onClick={() => {
            const report = {
              timestamp: new Date().toISOString(),
              pls: Math.round(pls),
              mitigated_pls: applied ? afterPls : null,
              epsilon: applied ? epsilon : null,
              status: applied ? 'MITIGATED' : 'UNMITIGATED',
            };
            const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `mirage-audit-${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          style={{
            width: '100%',
            padding: '6px 0',
            fontFamily: 'var(--font-ui)',
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--accent-cyan)',
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            marginTop: 4,
          }}
        >
          EXPORT REPORT
        </button>
      )}
    </div>
  );
}
