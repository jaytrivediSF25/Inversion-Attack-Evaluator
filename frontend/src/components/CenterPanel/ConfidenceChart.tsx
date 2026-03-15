import { useEffect, useRef } from 'react';
import { PanelHeader } from '../shared/PanelHeader';
import type { AnomalyData } from '../../hooks/useAuditSimulation';
import './CenterPanel.css';

interface Props {
  scores: number[];
  anomalies: AnomalyData[];
  queryCount: number;
  totalBudget: number;
  phase: string;
  isIdle: boolean;
}

export function ConfidenceChart({ scores, anomalies, queryCount, totalBudget, phase, isIdle }: Props) {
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
    const PAD = { top: 12, right: 8, bottom: 28, left: 44 };
    const cW = W - PAD.left - PAD.right;
    const cH = H - PAD.top - PAD.bottom;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    // Grid
    const yTicks = [0, 0.25, 0.50, 0.75, 1.00];
    for (const v of yTicks) {
      const y = PAD.top + cH - v * cH;
      ctx.beginPath();
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 1;
      ctx.moveTo(PAD.left, y);
      ctx.lineTo(PAD.left + cW, y);
      ctx.stroke();
      ctx.fillStyle = '#666666';
      ctx.font = '10px "IBM Plex Mono"';
      ctx.textAlign = 'right';
      ctx.fillText(v.toFixed(2), PAD.left - 4, y + 3);
    }

    // Threshold
    const thY = PAD.top + cH - 0.85 * cH;
    ctx.beginPath();
    ctx.strokeStyle = '#552200';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.moveTo(PAD.left, thY);
    ctx.lineTo(PAD.left + cW, thY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff8c00';
    ctx.font = '9px "IBM Plex Mono"';
    ctx.textAlign = 'left';
    ctx.fillText('THRESHOLD 0.85', PAD.left + 3, thY - 3);

    if (scores.length === 0) return;

    // Downsample + smooth
    const MAX = 300;
    const step = Math.max(1, Math.floor(scores.length / MAX));
    const raw: number[] = [];
    for (let i = 0; i < scores.length; i += step) {
      const bucket = scores.slice(i, i + step);
      raw.push(bucket.reduce((a, b) => a + b, 0) / bucket.length);
    }
    const pts: number[] = [];
    const win = 3;
    for (let i = 0; i < raw.length; i++) {
      let s = 0, cnt = 0;
      for (let j = Math.max(0, i - win); j <= Math.min(raw.length - 1, i + win); j++) { s += raw[j]; cnt++; }
      pts.push(s / cnt);
    }

    const xS = cW / Math.max(pts.length - 1, 1);

    // White line — Bloomberg style
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const x = PAD.left + i * xS;
      const y = PAD.top + cH - pts[i] * cH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Anomaly squares — red filled squares
    for (const a of anomalies) {
      const idx = Math.min(Math.floor(a.queryIndex / step), pts.length - 1);
      const x = PAD.left + idx * xS;
      const y = PAD.top + cH - a.confidence * cH;
      ctx.fillStyle = '#ff2222';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    // X-axis
    ctx.fillStyle = '#555555';
    ctx.font = '9px "IBM Plex Mono"';
    ctx.textAlign = 'center';
    for (let i = 0; i <= 6; i++) {
      const qIdx = Math.floor((i / 6) * Math.max(scores.length - 1, 0));
      const x = PAD.left + (i / 6) * cW;
      ctx.fillText(String(qIdx), x, PAD.top + cH + 16);
    }
  }, [scores, anomalies]);

  const isActive = phase === 'PROBING' || phase === 'RECONSTRUCTING';

  return (
    <div className="center__top-left">
      <PanelHeader
        fnNum="1"
        label="CONFIDENCE FISHER"
        status={isActive ? 'ACTIVE' : phase}
        isActive={isActive}
      />
      <canvas ref={canvasRef} className="chart-canvas" />
      <div className="chart-footer">
        QUERIES{' '}
        <span className="chart-footer__val">{String(queryCount).padStart(4, '0')}</span>
        {' / '}
        <span className="chart-footer__val">{totalBudget.toLocaleString()}</span>
      </div>
      {isIdle && (
        <div className="panel-idle-state">
          <div className="idle-icon">◈</div>
          <div className="idle-title">AWAITING AUDIT</div>
          <div className="idle-description">Configure target and launch audit to begin confidence analysis.</div>
        </div>
      )}
    </div>
  );
}
