import { useEffect, useRef } from 'react';
import type { TimelineEvent } from '../../hooks/useAuditSimulation';
import { PLSSparkline } from './PLSSparkline';
import './BottomBar.css';

interface Props {
  events: TimelineEvent[];
  plsHistory: number[];
}

function fmtMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sec}`;
}

function sourceCode(type: string): string {
  if (type === 'anomaly') return 'ANML';
  if (type === 'module') return 'MOD';
  return 'SYS';
}

export function AuditTimeline({ events, plsHistory }: Props) {
  const tickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tickerRef.current) {
      tickerRef.current.scrollLeft = tickerRef.current.scrollWidth;
    }
  }, [events.length]);

  return (
    <div className="bb-bottom-bar">
      <div className="bb-bottom-left">
        <span className="bb-bottom-label">AUDIT LOG</span>
        <div className="bb-ticker-scroll" ref={tickerRef}>
          {events.map((ev, i) => (
            <span key={i} className={`bb-ticker-event bb-ticker-event--${ev.type}`}>
              <span className="bb-ticker-source">{sourceCode(ev.type)}</span>
              <span className="bb-ticker-time">{fmtMs(ev.time)}</span>
              <span className="bb-ticker-text">{ev.label}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="bb-bottom-right">
        <span className="bb-bottom-label" style={{ textAlign: 'right' }}>PLS TREND</span>
        <PLSSparkline scores={plsHistory} />
      </div>
    </div>
  );
}
