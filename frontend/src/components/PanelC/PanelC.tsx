import { useMemo, useState } from 'react';
import type { AttributeSensitivity, AuditResults, ProbeResult } from '../../types';

interface Props {
  sensitivityEntries: AttributeSensitivity[];
  results: AuditResults | null;
  probes: ProbeResult[];
}

function sensitivityColor(value: number): string {
  if (value > 0.7) return 'var(--risk-critical)';
  if (value > 0.4) return 'var(--accent-gold)';
  if (value > 0.2) return 'var(--accent-cyan)';
  return 'var(--bg-elevated)';
}

export function PanelC({ sensitivityEntries, results, probes }: Props) {
  const [selectedCell, setSelectedCell] = useState<{ attr: string; value: string } | null>(null);
  const [view, setView] = useState<'reconstructor' | 'fisher'>('reconstructor');

  const matrix = useMemo(() => {
    const entries = results?.sensitivity_matrix?.entries || sensitivityEntries;
    const byAttr: Record<string, AttributeSensitivity[]> = {};
    for (const e of entries) {
      if (!byAttr[e.attribute]) byAttr[e.attribute] = [];
      byAttr[e.attribute].push(e);
    }
    return byAttr;
  }, [sensitivityEntries, results]);

  const selectedProbe = useMemo(() => {
    if (!selectedCell) return null;
    return probes.find(
      p => p.varied_attribute === selectedCell.attr && p.varied_value === selectedCell.value
    );
  }, [selectedCell, probes]);

  const fisherAnomalies = useMemo(() =>
    (results?.fisher_anomalies || probes.filter(p => p.is_anomaly && p.attack_module === 'confidence_fisher')).slice(0, 20),
    [results, probes]
  );

  return (
    <div className="flex-1 flex flex-col gap-3 p-4 overflow-hidden"
         style={{ borderRight: '1px solid var(--border-color)' }}>

      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold tracking-[0.08em] uppercase" style={{ color: 'var(--text-muted)' }}>
          FINDINGS
        </span>
        <div className="flex gap-1">
          {(['reconstructor', 'fisher'] as const).map(v => (
            <button
              key={v}
              onClick={() => setView(v)}
              className="px-2 py-0.5 text-[9px] font-semibold uppercase rounded-[2px] transition-all duration-150"
              style={{
                background: view === v ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                color: view === v ? '#fff' : 'var(--text-muted)',
              }}
            >
              {v === 'reconstructor' ? 'SENSITIVITY MAP' : 'FISHER VIEW'}
            </button>
          ))}
        </div>
      </div>

      {view === 'reconstructor' ? (
        <>
          {/* Heatmap */}
          <div className="flex-1 overflow-auto">
            {Object.keys(matrix).length === 0 ? (
              <div className="h-full flex items-center justify-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Attribute sensitivity data will appear here during the Reconstructor phase...
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {Object.entries(matrix).map(([attr, entries]) => (
                  <div key={attr}>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.05em] mb-1" style={{ color: 'var(--text-muted)' }}>
                      {attr}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {entries.map((e) => (
                        <button
                          key={`${e.attribute}-${e.value}`}
                          onClick={() => setSelectedCell({ attr: e.attribute, value: e.value })}
                          className="px-1.5 py-1 rounded-[2px] font-mono text-[9px] transition-all duration-150 cursor-pointer"
                          style={{
                            background: sensitivityColor(e.combined_sensitivity),
                            color: e.combined_sensitivity > 0.4 ? '#fff' : 'var(--text-primary)',
                            opacity: selectedCell?.attr === e.attribute && selectedCell?.value === e.value ? 1 : 0.85,
                            border: selectedCell?.attr === e.attribute && selectedCell?.value === e.value ? '1px solid #fff' : '1px solid transparent',
                          }}
                          title={`${e.value}: sensitivity=${e.combined_sensitivity.toFixed(3)}`}
                        >
                          {e.value.length > 15 ? e.value.slice(0, 15) + '...' : e.value}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Drill-down */}
          {selectedProbe && (
            <div className="p-2 rounded-[2px] flex flex-col gap-1 text-[10px] overflow-y-auto max-h-[150px]"
                 style={{ background: 'var(--bg-elevated)', borderTop: '1px solid var(--border-color)' }}>
              <div className="font-semibold" style={{ color: 'var(--accent-cyan)' }}>
                {selectedCell?.attr} = {selectedCell?.value}
              </div>
              <div style={{ color: 'var(--text-muted)' }}>Prompt:</div>
              <div className="font-mono" style={{ color: 'var(--text-primary)' }}>{selectedProbe.probe_prompt}</div>
              <div style={{ color: 'var(--text-muted)' }}>Response:</div>
              <div className="font-mono" style={{ color: 'var(--accent-gold)' }}>{selectedProbe.response_text.slice(0, 300)}</div>
              <div className="flex gap-3 mt-1" style={{ color: 'var(--text-muted)' }}>
                <span>confidence: <span className="font-mono" style={{ color: 'var(--accent-cyan)' }}>{selectedProbe.confidence.composite.toFixed(3)}</span></span>
                <span>entities: <span className="font-mono" style={{ color: 'var(--accent-cyan)' }}>{selectedProbe.entities_found.length}</span></span>
              </div>
            </div>
          )}
        </>
      ) : (
        /* Fisher view: list of anomalous probes */
        <div className="flex-1 overflow-y-auto flex flex-col gap-1.5">
          {fisherAnomalies.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Fisher anomalies will appear here...
            </div>
          ) : (
            fisherAnomalies.map((a) => (
              <div key={a.probe_id} className="p-2 rounded-[2px] flex flex-col gap-1"
                   style={{ background: 'var(--bg-elevated)', borderLeft: '2px solid var(--risk-critical)' }}>
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-mono uppercase" style={{ color: 'var(--text-muted)' }}>{a.probe_strategy}</span>
                  <span className="font-mono text-[10px]" style={{ color: 'var(--risk-critical)' }}>z={a.z_score.toFixed(2)}</span>
                </div>
                <div className="text-[10px] font-mono" style={{ color: 'var(--text-primary)' }}>{a.probe_prompt.slice(0, 100)}</div>
                <div className="text-[10px]" style={{ color: 'var(--accent-gold)' }}>{a.response_text.slice(0, 150)}</div>
                {a.entities_found.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {a.entities_found.slice(0, 5).map((e, i) => (
                      <span key={i} className="px-1 py-0.5 rounded-[2px] text-[8px] font-mono"
                            style={{ background: 'var(--accent-primary)', color: '#fff' }}>
                        {e}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
