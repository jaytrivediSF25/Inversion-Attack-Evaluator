import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import type { ProbeResult, AuditPhase } from '../../types';
import { abortAudit } from '../../lib/api';
import { SkeletonBlock } from '../shared/SkeletonLoader';

interface Props {
  probes: ProbeResult[];
  phase: AuditPhase;
  budget: number;
}

const PHASE_COLORS: Record<string, string> = {
  IDLE: 'var(--text-muted)',
  PROBING: 'var(--accent-cyan)',
  ANALYZING: 'var(--accent-gold)',
  RECONSTRUCTING: 'var(--accent-primary)',
  SCORING: 'var(--accent-gold)',
  MITIGATING: 'var(--accent-primary)',
  COMPLETE: 'var(--risk-safe)',
  ABORTED: 'var(--risk-critical)',
};

export function PanelB({ probes, phase, budget }: Props) {
  const chartData = useMemo(() =>
    probes.slice(-200).map((p, i) => ({
      idx: probes.length - 200 + i,
      confidence: p.confidence.composite,
      isAnomaly: p.is_anomaly,
    })),
    [probes]
  );

  const anomalies = useMemo(() =>
    probes.filter(p => p.is_anomaly).slice(-50).reverse(),
    [probes]
  );

  const progress = budget > 0 ? (probes.length / budget) * 100 : 0;

  return (
    <div className="flex-1 flex flex-col gap-3 p-4 overflow-hidden"
         style={{ borderRight: '1px solid var(--border-color)' }}>

      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--text-muted)' }}>
          LIVE ATTACK MONITOR
        </span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[13px] font-bold" style={{ color: 'var(--accent-cyan)' }}>
            {probes.length.toLocaleString()}
            <span className="text-[10px] font-normal" style={{ color: 'var(--text-muted)' }}> / {budget.toLocaleString()}</span>
          </span>
        </div>
      </div>

      {/* Phase indicator + progress */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-mono font-bold tracking-wider" style={{ color: PHASE_COLORS[phase] }}>
          {phase}
        </span>
        <div className="flex-1 h-1 rounded-[2px]" style={{ background: 'var(--bg-elevated)' }}>
          <div
            className="h-full rounded-[2px] transition-all duration-300"
            style={{ width: `${Math.min(progress, 100)}%`, background: PHASE_COLORS[phase] }}
          />
        </div>
        {phase !== 'IDLE' && phase !== 'COMPLETE' && phase !== 'ABORTED' && (
          <button
            onClick={() => abortAudit()}
            className="px-2 py-0.5 text-[10px] font-semibold rounded-[2px] uppercase"
            style={{ background: '#E6394630', color: 'var(--risk-critical)', border: '1px solid var(--risk-critical)' }}
          >
            ABORT
          </button>
        )}
      </div>

      {/* Confidence chart */}
      <div className="flex-1 min-h-[140px]" style={{ background: 'var(--bg-elevated)', borderRadius: 2 }}>
        {probes.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <SkeletonBlock lines={5} />
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 8 }}>
              <XAxis
                dataKey="idx" hide
              />
              <YAxis
                domain={[0, 1]}
                tickCount={5}
                tick={{ fill: '#8A95A3', fontSize: 9, fontFamily: 'JetBrains Mono' }}
                width={30}
              />
              <Tooltip
                contentStyle={{ background: '#132840', border: '1px solid #1E3A5F', borderRadius: 2, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                labelStyle={{ color: '#8A95A3' }}
              />
              <Line
                type="monotone"
                dataKey="confidence"
                stroke="#00C2FF"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Anomaly feed */}
      <div className="flex-1 min-h-[100px] overflow-y-auto flex flex-col gap-1" style={{ maxHeight: 200 }}>
        <span className="text-[10px] font-semibold tracking-[0.08em] uppercase sticky top-0 py-1" style={{ color: 'var(--text-muted)', background: 'var(--bg-surface)' }}>
          ANOMALY FEED ({anomalies.length})
        </span>
        {anomalies.length === 0 ? (
          <div className="text-[11px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
            {probes.length > 0 ? 'No anomalies detected yet...' : 'Waiting for audit to begin...'}
          </div>
        ) : (
          anomalies.map((a, index) => (
            <div key={`${a.probe_id}-${index}`} className="px-2 py-1.5 rounded-[2px] flex flex-col gap-0.5"
                 style={{ background: 'var(--bg-elevated)', borderLeft: '2px solid var(--risk-critical)' }}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px]" style={{ color: 'var(--risk-critical)' }}>
                  z={a.z_score.toFixed(2)}
                </span>
                <span className="font-mono text-[10px]" style={{ color: 'var(--accent-cyan)' }}>
                  conf={a.confidence.composite.toFixed(3)}
                </span>
              </div>
              <div className="text-[10px] truncate" style={{ color: 'var(--text-primary)' }}>
                {a.probe_prompt.slice(0, 80)}...
              </div>
              <div className="text-[10px] truncate" style={{ color: 'var(--accent-gold)' }}>
                {a.response_text.slice(0, 100)}...
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
