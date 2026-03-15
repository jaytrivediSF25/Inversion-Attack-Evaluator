import { useEffect, useRef } from 'react';
import './BottomBar.css';

interface Props {
  scores: number[];
}

export function PLSSparkline({ scores }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || scores.length < 2) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = c.getBoundingClientRect();
    c.width = rect.width * dpr;
    c.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height - 4;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, rect.width, rect.height);

    const xS = W / (scores.length - 1);

    ctx.beginPath();
    for (let i = 0; i < scores.length; i++) {
      const x = i * xS;
      const y = 2 + H - (scores[i] / 100) * H;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }

    const current = scores[scores.length - 1];
    ctx.strokeStyle = current >= 70 ? '#ff2222' : current >= 30 ? '#ff8c00' : '#00cc44';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [scores]);

  return <canvas ref={canvasRef} className="bb-sparkline" />;
}
