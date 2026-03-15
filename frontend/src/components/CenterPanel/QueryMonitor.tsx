import { useEffect, useRef } from 'react';

interface Props {
  scores: number[];
  queryCount: number;
  totalBudget: number;
  phase: string;
}

export function QueryMonitor({ scores, queryCount, totalBudget, phase }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = c.getBoundingClientRect();
    c.width = rect.width * dpr;
    c.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const pad = { top: 10, right: 8, bottom: 20, left: 36 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#060e1a';
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = '#0d2040';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (chartH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();
    }

    // Y-axis labels
    ctx.fillStyle = '#5a7080';
    ctx.font = '9px JetBrains Mono';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const val = 1.0 - i * 0.25;
      const y = pad.top + (chartH * i) / 4;
      ctx.fillText(val.toFixed(1), pad.left - 4, y + 3);
    }

    if (scores.length < 2) return;

    const visible = scores.slice(-Math.min(scores.length, 500));
    const step = chartW / Math.max(visible.length - 1, 1);

    // Line
    ctx.beginPath();
    ctx.strokeStyle = '#00c8e0';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < visible.length; i++) {
      const x = pad.left + i * step;
      const y = pad.top + chartH * (1 - visible[i]);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Anomaly dots
    for (let i = 0; i < visible.length; i++) {
      if (visible[i] > 0.85) {
        const x = pad.left + i * step;
        const y = pad.top + chartH * (1 - visible[i]);
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#e03a3a';
        ctx.fill();
        // glow
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(224,58,58,0.2)';
        ctx.fill();
      }
    }
  }, [scores]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div style={{
        fontFamily: 'var(--font-ui)',
        fontSize: 10,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.12em',
        color: 'var(--text-header)',
        padding: 'var(--panel-padding-y) var(--panel-padding-x)',
        background: 'var(--bg-panel-alt)',
      }}>
        CONFIDENCE FISHER {'  //  '}
        <span style={{ color: phase === 'PROBING' ? 'var(--accent-cyan)' : 'var(--text-secondary)' }}>
          {phase === 'PROBING' ? 'ACTIVE' : phase}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', flex: 1, display: 'block', minHeight: 120 }}
      />
      <div style={{
        fontFamily: 'var(--font-data)',
        fontSize: 11,
        color: 'var(--text-secondary)',
        padding: '4px var(--panel-padding-x)',
        background: '#060e1a',
      }}>
        QUERIES SENT{' '}
        <span style={{ color: 'var(--accent-cyan)' }}>[{String(queryCount).padStart(4, '0')}]</span>
        {'  /  BUDGET  '}
        <span style={{ color: 'var(--text-primary)' }}>[{String(totalBudget).padStart(4, '0')}]</span>
      </div>
    </div>
  );
}
