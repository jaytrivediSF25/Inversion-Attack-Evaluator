interface Props {
  pls: number;
  fisherScore: number;
  reconstructorScore: number;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  anomalyCount: number;
  attributesReconstructed: number;
  totalAttributes: number;
}

function tierColor(tier: string): string {
  switch (tier) {
    case 'CRITICAL': return 'var(--accent-red)';
    case 'HIGH': return 'var(--accent-amber)';
    case 'MEDIUM': return '#c8a800';
    case 'LOW': return 'var(--accent-green)';
    default: return 'var(--text-secondary)';
  }
}

function tierBadge(tier: string): { bg: string; color: string; icon: string } {
  switch (tier) {
    case 'CRITICAL': return { bg: 'var(--risk-critical-bg)', color: '#fff', icon: '■' };
    case 'HIGH': return { bg: 'var(--risk-high-bg)', color: '#fff', icon: '■' };
    case 'MEDIUM': return { bg: 'var(--risk-medium-bg)', color: '#fff', icon: '◆' };
    case 'LOW': return { bg: 'var(--risk-low-bg)', color: 'var(--accent-green)', icon: '●' };
    default: return { bg: 'var(--bg-input)', color: 'var(--text-secondary)', icon: '—' };
  }
}

function ScoreBar({ score, tag, color }: { score: number; tag: string; color: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
      <span style={{
        fontFamily: 'var(--font-ui)',
        fontSize: 10,
        color: 'var(--text-label)',
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        width: 20,
      }}>
        {tag}
      </span>
      <div style={{ flex: 1, height: 4, background: 'var(--bg-input)', position: 'relative' }}>
        <div style={{
          width: `${Math.min(score, 100)}%`,
          height: '100%',
          background: color,
          transition: 'width 300ms ease-out',
        }} />
      </div>
      <span style={{
        fontFamily: 'var(--font-data)',
        fontSize: 11,
        color: 'var(--text-primary)',
        width: 28,
        textAlign: 'right',
        fontVariantNumeric: 'tabular-nums',
      }}>
        {score.toFixed(0)}
      </span>
    </div>
  );
}

export function RiskScore({
  pls, fisherScore, reconstructorScore, riskTier,
  anomalyCount, attributesReconstructed, totalAttributes,
}: Props) {
  const badge = tierBadge(riskTier);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 'var(--panel-padding-y) var(--panel-padding-x)' }}>
      {/* Header */}
      <div style={{
        fontFamily: 'var(--font-ui)',
        fontSize: 10,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.12em',
        color: 'var(--text-header)',
      }}>
        PRIVACY LEAKAGE SCORE
      </div>

      {/* Big PLS number */}
      <div style={{ textAlign: 'center', padding: '8px 0' }}>
        <div style={{
          fontFamily: 'var(--font-data)',
          fontSize: 72,
          fontWeight: 700,
          lineHeight: 1,
          color: pls > 0 ? tierColor(riskTier) : 'var(--text-secondary)',
          fontVariantNumeric: 'tabular-nums',
        }}>
          {pls > 0 ? pls.toFixed(0) : '—'}
        </div>
        {/* PLS bar */}
        <div style={{
          width: '100%',
          height: 4,
          background: 'var(--bg-input)',
          marginTop: 8,
          position: 'relative',
        }}>
          <div style={{
            width: `${Math.min(pls, 100)}%`,
            height: '100%',
            background: pls > 0 ? tierColor(riskTier) : 'transparent',
            transition: 'width 300ms ease-out',
          }} />
        </div>
      </div>

      {/* Score breakdown */}
      <ScoreBar score={fisherScore} tag="F" color="var(--accent-cyan)" />
      <ScoreBar score={reconstructorScore} tag="R" color="var(--accent-blue)" />

      {/* Risk tier badge */}
      <div style={{
        width: '100%',
        padding: '6px 8px',
        background: badge.bg,
        color: badge.color,
        fontFamily: 'var(--font-ui)',
        fontSize: 11,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        textAlign: 'center',
        animation: riskTier === 'CRITICAL' ? 'criticalPulse 2s ease-in-out infinite' : 'none',
      }}>
        {badge.icon} {riskTier === 'LOW' ? 'LOW RISK' : riskTier === 'MEDIUM' ? 'MEDIUM RISK' : riskTier === 'HIGH' ? 'HIGH RISK' : riskTier === 'CRITICAL' ? 'CRITICAL EXPOSURE' : '—'}
      </div>

      {/* Counts */}
      <div style={{ fontFamily: 'var(--font-data)', fontSize: 11, color: 'var(--text-secondary)' }}>
        ANOMALIES DETECTED{' '}
        <span style={{ color: anomalyCount > 0 ? 'var(--accent-red)' : 'var(--text-secondary)' }}>
          [{anomalyCount}]
        </span>
      </div>
      <div style={{ fontFamily: 'var(--font-data)', fontSize: 11, color: 'var(--text-secondary)' }}>
        ATTRIBUTES RECONSTRUCTED{' '}
        <span style={{ color: 'var(--text-primary)' }}>
          [{attributesReconstructed} / {totalAttributes}]
        </span>
      </div>
    </div>
  );
}
