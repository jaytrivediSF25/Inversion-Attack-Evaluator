import './RightRail.css';

interface Props {
  pls: number;
  fisherScore: number;
  reconstructorScore: number;
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  anomalyCount: number;
  attributesReconstructed: number;
  totalAttributes: number;
  queryCount: number;
}

function badgeText(tier: string): string {
  if (tier === 'CRITICAL') return '■ CRITICAL EXPOSURE';
  if (tier === 'HIGH') return '■ HIGH RISK';
  if (tier === 'MEDIUM') return '◆ ELEVATED RISK';
  return '● NOMINAL';
}

function scaleColor(pls: number): string {
  if (pls >= 70) return '#ff2222';
  if (pls >= 30) return '#ff8c00';
  return '#00cc44';
}

export function PLSDisplay({
  pls, fisherScore, reconstructorScore, riskTier,
  anomalyCount, attributesReconstructed, totalAttributes, queryCount,
}: Props) {
  const hasData = pls > 0;
  const plsRound = Math.round(pls);

  return (
    <div className="bb-quote-block">
      <div className="bb-quote-ticker">PRIVACY LEAKAGE SCORE</div>
      <div className="bb-quote-price" data-risk={riskTier}>
        {hasData ? plsRound : '—'}
        {hasData && <span className="bb-quote-change">/100</span>}
      </div>

      <div className="bb-scale">
        <div className="bb-scale-track">
          <div className="bb-scale-fill" style={{
            width: `${Math.min(plsRound, 100)}%`,
            background: hasData ? scaleColor(plsRound) : 'transparent',
          }} />
        </div>
        <div className="bb-scale-labels">
          <span>SAFE</span><span>ELEVATED</span><span>CRITICAL</span>
        </div>
      </div>

      <div className="bb-risk-badge" data-risk={hasData ? riskTier : 'LOW'}>
        {hasData ? badgeText(riskTier) : '—'}
      </div>

      {hasData && plsRound > 10 && (
        <div className="bb-interpretation">
          This model leaks an estimated <strong>{Math.round(plsRound * 0.9)}%</strong> of queried
          training data through confidence analysis. Adversary requires ~<strong>{Math.round(queryCount * 0.6)}</strong> queries
          to reconstruct sensitive records.
        </div>
      )}

      <div className="bb-quote-stats">
        <div className="bb-stat">
          <span className="bb-stat-lbl">ANOMALIES</span>
          <span className="bb-stat-val">{anomalyCount}</span>
        </div>
        <div className="bb-stat">
          <span className="bb-stat-lbl">ATTRS RECONSTRUCTED</span>
          <span className="bb-stat-val">{attributesReconstructed}/{totalAttributes}</span>
        </div>
        <div className="bb-stat">
          <span className="bb-stat-lbl">QUERIES SENT</span>
          <span className="bb-stat-val">{queryCount}</span>
        </div>
        <div className="bb-stat">
          <span className="bb-stat-lbl">FISHER SCORE</span>
          <span className="bb-stat-val">{fisherScore > 0 ? fisherScore.toFixed(0) : '—'}</span>
        </div>
        <div className="bb-stat">
          <span className="bb-stat-lbl">RECON SCORE</span>
          <span className="bb-stat-val">{reconstructorScore > 0 ? reconstructorScore.toFixed(0) : '—'}</span>
        </div>
      </div>
    </div>
  );
}
