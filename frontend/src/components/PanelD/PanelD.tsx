import { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Cell, Tooltip } from 'recharts';
import type { AuditResults, RiskTier } from '../../types';
import { applyMitigation, getAuditResults, exportJsonReport, exportPdfReport, exportEncryptedReport } from '../../lib/api';

interface Props {
  results: AuditResults | null;
  queriesSent: number;
  anomaliesFound: number;
}

function tierColor(tier: RiskTier | null | undefined): string {
  switch (tier) {
    case 'CRITICAL': return 'var(--risk-critical)';
    case 'HIGH': return 'var(--risk-critical)';
    case 'MEDIUM': return 'var(--accent-gold)';
    case 'LOW': return 'var(--risk-safe)';
    default: return 'var(--text-muted)';
  }
}

export function PanelD({ results, queriesSent, anomaliesFound }: Props) {
  const [mitigating, setMitigating] = useState(false);
  const [epsilon, setEpsilon] = useState(0.1);
  const [exportMenu, setExportMenu] = useState(false);
  const [walletInput, setWalletInput] = useState('');
  const [exporting, setExporting] = useState(false);

  const pls = results?.pls;
  const mitigation = results?.mitigation;

  const breakdownData = useMemo(() => {
    if (!pls) return [];
    return [
      { name: 'Fisher', score: pls.fisher_score, fill: 'var(--accent-cyan)' },
      { name: 'Reconstructor', score: pls.reconstructor_score, fill: 'var(--accent-primary)' },
      { name: 'Efficiency', score: pls.query_efficiency_bonus, fill: 'var(--accent-gold)' },
    ];
  }, [pls]);

  const severityCounts = useMemo(() => {
    const anomalies = results?.fisher_anomalies || [];
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const a of anomalies) {
      const z = a.z_score;
      if (z > 4) counts.CRITICAL++;
      else if (z > 3) counts.HIGH++;
      else if (z > 2.5) counts.MEDIUM++;
      else counts.LOW++;
    }
    return counts;
  }, [results]);

  const handleMitigate = async () => {
    setMitigating(true);
    try {
      await applyMitigation(epsilon);
      // Poll for mitigation results
      await new Promise(r => setTimeout(r, 3000));
      const updated = await getAuditResults();
      if (updated.mitigation && results) {
        results.mitigation = updated.mitigation;
      }
    } finally {
      setMitigating(false);
    }
  };

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const report = await exportJsonReport();
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mirage-audit-${new Date().toISOString().slice(0, 16)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* ignore */ } finally { setExporting(false); }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const blob = await exportPdfReport();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mirage-audit-${new Date().toISOString().slice(0, 16)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* ignore */ } finally { setExporting(false); }
  };

  const handleExportEncrypted = async () => {
    if (!walletInput) return;
    setExporting(true);
    try {
      const encrypted = await exportEncryptedReport(walletInput);
      const blob = new Blob([JSON.stringify(encrypted, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mirage-audit-encrypted-${new Date().toISOString().slice(0, 16)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* ignore */ } finally { setExporting(false); }
  };

  return (
    <div className="w-[320px] min-w-[320px] h-full flex flex-col gap-3 p-4 overflow-y-auto"
         style={{ background: 'var(--bg-surface)' }}>

      <span className="text-[10px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--text-muted)' }}>
        RISK ASSESSMENT
      </span>

      {/* PLS Gauge */}
      <div className="flex flex-col items-center py-3 rounded-[2px]" style={{ background: 'var(--bg-elevated)' }}>
        <span className="text-[10px] uppercase tracking-[0.08em] mb-1" style={{ color: 'var(--text-muted)' }}>
          PRIVACY LEAKAGE SCORE
        </span>
        <span
          className="font-mono text-[48px] font-bold leading-none"
          style={{ color: pls ? tierColor(pls.risk_tier) : 'var(--text-muted)' }}
        >
          {pls ? pls.pls.toFixed(1) : '—'}
        </span>
        {pls && (
          <span
            className="text-[12px] font-bold tracking-[0.1em] mt-1"
            style={{ color: tierColor(pls.risk_tier) }}
          >
            {pls.risk_tier}
          </span>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2 rounded-[2px]" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>QUERIES</div>
          <div className="font-mono text-[16px] font-bold" style={{ color: 'var(--accent-cyan)' }}>
            {queriesSent.toLocaleString()}
          </div>
        </div>
        <div className="p-2 rounded-[2px]" style={{ background: 'var(--bg-elevated)' }}>
          <div className="text-[9px] uppercase" style={{ color: 'var(--text-muted)' }}>ANOMALIES</div>
          <div className="font-mono text-[16px] font-bold" style={{ color: 'var(--risk-critical)' }}>
            {anomaliesFound}
          </div>
        </div>
      </div>

      {/* Score breakdown chart */}
      {breakdownData.length > 0 && (
        <div className="h-[100px]" style={{ background: 'var(--bg-elevated)', borderRadius: 2 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={breakdownData} layout="vertical" margin={{ top: 4, right: 8, bottom: 4, left: 60 }}>
              <XAxis type="number" domain={[0, 100]} tick={{ fill: '#8A95A3', fontSize: 9, fontFamily: 'JetBrains Mono' }} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#C8D0DC', fontSize: 10, fontFamily: 'JetBrains Mono' }} width={70} />
              <Tooltip
                contentStyle={{ background: '#132840', border: '1px solid #1E3A5F', borderRadius: 2, fontSize: 11, fontFamily: 'JetBrains Mono' }}
              />
              <Bar dataKey="score" radius={[0, 2, 2, 0]}>
                {breakdownData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Severity badges */}
      <div className="flex gap-1.5 flex-wrap">
        {(Object.entries(severityCounts) as [string, number][]).map(([tier, count]) => (
          <div key={tier} className="flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[9px] font-bold font-mono"
               style={{
                 background: count > 0 ? `${tierColor(tier as RiskTier)}20` : 'var(--bg-elevated)',
                 color: count > 0 ? tierColor(tier as RiskTier) : 'var(--text-muted)',
                 border: `1px solid ${count > 0 ? tierColor(tier as RiskTier) : 'var(--border-color)'}`,
               }}>
            {tier}: {count}
          </div>
        ))}
      </div>

      {/* Mitigations */}
      {pls?.mitigations && pls.mitigations.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--text-muted)' }}>
            MITIGATIONS
          </span>
          {pls.mitigations.map((m) => (
            <div key={m.rank} className="p-2 rounded-[2px] text-[10px]" style={{ background: 'var(--bg-elevated)' }}>
              <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>{m.rank}. {m.title}</div>
              <div className="font-mono mt-0.5" style={{ color: 'var(--risk-safe)' }}>
                est. PLS reduction: -{m.estimated_pls_reduction.toFixed(1)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* DP Apply */}
      {pls && (
        <div className="flex flex-col gap-2 mt-2 p-2 rounded-[2px]" style={{ background: 'var(--bg-elevated)' }}>
          <span className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>
            DIFFERENTIAL PRIVACY (ε={epsilon.toFixed(2)})
          </span>
          <input
            type="range" min={0.01} max={1.0} step={0.01}
            value={epsilon}
            onChange={e => setEpsilon(Number(e.target.value))}
            className="w-full accent-[#2ECC71]"
          />
          <button
            onClick={handleMitigate}
            disabled={mitigating}
            className="w-full py-2 rounded-[2px] text-[11px] font-semibold uppercase transition-all duration-150"
            style={{
              background: mitigating ? 'var(--bg-surface)' : 'var(--risk-safe)',
              color: mitigating ? 'var(--text-muted)' : '#0A1628',
            }}
          >
            {mitigating ? 'APPLYING...' : 'APPLY DIFFERENTIAL PRIVACY'}
          </button>
        </div>
      )}

      {/* Mitigation comparison */}
      {mitigation && (
        <div className="p-2 rounded-[2px] flex flex-col gap-1" style={{ background: 'var(--bg-elevated)' }}>
          <span className="text-[10px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>BEFORE / AFTER</span>
          <div className="flex justify-between font-mono text-[14px] font-bold">
            <span style={{ color: 'var(--risk-critical)' }}>{mitigation.before.pls.toFixed(1)}</span>
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <span style={{ color: 'var(--risk-safe)' }}>{mitigation.after.pls.toFixed(1)}</span>
          </div>
          <div className="text-[9px] font-mono text-center" style={{ color: 'var(--risk-safe)' }}>
            -{(mitigation.before.pls - mitigation.after.pls).toFixed(1)} PLS (ε={mitigation.epsilon})
          </div>
        </div>
      )}

      {/* Export */}
      <div className="flex flex-col gap-1.5 mt-auto relative">
        <button
          onClick={() => setExportMenu(!exportMenu)}
          disabled={!results?.pls || exporting}
          className="w-full py-2 rounded-[2px] text-[11px] font-semibold uppercase transition-all duration-150"
          style={{
            background: results?.pls && !exporting ? 'var(--accent-primary)' : 'var(--bg-elevated)',
            color: results?.pls && !exporting ? '#fff' : 'var(--text-muted)',
          }}
        >
          {exporting ? 'EXPORTING...' : 'EXPORT REPORT'}
        </button>
        {exportMenu && results?.pls && (
          <div className="flex flex-col gap-1 p-2 rounded-[2px]" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}>
            <button
              onClick={() => { handleExportJson(); setExportMenu(false); }}
              className="w-full py-1.5 rounded-[2px] text-[10px] font-semibold uppercase transition-all duration-150 text-left px-2"
              style={{ color: 'var(--text-primary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              JSON Report
            </button>
            <button
              onClick={() => { handleExportPdf(); setExportMenu(false); }}
              className="w-full py-1.5 rounded-[2px] text-[10px] font-semibold uppercase transition-all duration-150 text-left px-2"
              style={{ color: 'var(--text-primary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-surface)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              PDF Report
            </button>
            <div className="border-t my-1" style={{ borderColor: 'var(--border-color)' }} />
            <div className="flex flex-col gap-1">
              <span className="text-[9px] uppercase font-semibold" style={{ color: 'var(--text-muted)' }}>
                Lit Protocol Encrypted
              </span>
              <input
                value={walletInput}
                onChange={e => setWalletInput(e.target.value)}
                placeholder="0x... wallet address"
                className="w-full px-2 py-1 rounded-[2px] font-mono text-[10px] outline-none"
                style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              />
              <button
                onClick={() => { handleExportEncrypted(); setExportMenu(false); }}
                disabled={!walletInput}
                className="w-full py-1.5 rounded-[2px] text-[10px] font-semibold uppercase transition-all duration-150"
                style={{
                  background: walletInput ? 'var(--accent-gold)' : 'var(--bg-surface)',
                  color: walletInput ? '#0A1628' : 'var(--text-muted)',
                }}
              >
                Encrypt &amp; Download
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
