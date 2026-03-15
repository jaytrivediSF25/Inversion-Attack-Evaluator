import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProbeResult, WSMessage, AuditPhase, AttributeSensitivity, AuditResults } from '../types';

interface UseWSReturn {
  connected: boolean;
  probeResults: ProbeResult[];
  phase: AuditPhase;
  auditResults: AuditResults | null;
  sensitivityEntries: AttributeSensitivity[];
}

export function useWebSocket(): UseWSReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [probeResults, setProbeResults] = useState<ProbeResult[]>([]);
  const [phase, setPhase] = useState<AuditPhase>('IDLE');
  const [auditResults, setAuditResults] = useState<AuditResults | null>(null);
  const [sensitivityEntries, setSensitivityEntries] = useState<AttributeSensitivity[]>([]);

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => setConnected(true);
    ws.onclose = () => {
      setConnected(false);
      setTimeout(connect, 2000);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const messages: WSMessage[] = Array.isArray(data) ? data : [data];

        for (const msg of messages) {
          switch (msg.type) {
            case 'probe_result': {
              const probe = msg.data as unknown as ProbeResult;
              setProbeResults(prev => [...prev.slice(-999), probe]);
              if (probe.attack_module === 'attribute_reconstructor' && probe.varied_attribute) {
                setSensitivityEntries(prev => [...prev, {
                  attribute: probe.varied_attribute!,
                  value: probe.varied_value || '',
                  specificity_delta: 0,
                  semantic_divergence: 0,
                  combined_sensitivity: probe.confidence.composite,
                  confidence_score: probe.confidence.composite,
                }]);
              }
              break;
            }
            case 'phase_change':
              setPhase((msg.data as { phase: AuditPhase }).phase);
              break;
            case 'audit_complete':
              setAuditResults(msg.data as unknown as AuditResults);
              setPhase('COMPLETE');
              break;
          }
        }
      } catch { /* ignore parse errors */ }
    };

    wsRef.current = ws;
  }, []);

  useEffect(() => {
    connect();
    return () => wsRef.current?.close();
  }, [connect]);

  return { connected, probeResults, phase, auditResults, sensitivityEntries };
}
