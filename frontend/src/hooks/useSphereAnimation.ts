import { useEffect, useRef } from 'react';

const BAND_CONFIGS: [number, number, number, number, number][] = [
  [-0.85, 0.8, 0.3, 0.0, 0.4],
  [-0.72, 1.5, -0.5, 1.2, 0.7],
  [-0.65, 1.0, 0.4, 2.1, 0.5],
  [-0.55, 2.0, -0.2, 0.8, 0.85],
  [-0.42, 1.2, 0.6, 3.4, 0.6],
  [-0.30, 2.5, -0.4, 1.9, 0.9],
  [-0.15, 1.8, 0.3, 0.5, 0.75],
  [0.00, 3.0, -0.6, 2.7, 1.0],
  [0.15, 1.8, 0.4, 1.1, 0.75],
  [0.28, 2.2, -0.3, 3.8, 0.85],
  [0.40, 1.5, 0.5, 0.3, 0.65],
  [0.55, 2.0, -0.5, 2.4, 0.8],
  [0.68, 1.0, 0.2, 1.7, 0.5],
  [0.78, 1.5, -0.4, 0.9, 0.6],
  [0.88, 0.8, 0.3, 3.1, 0.35],
];

export function useSphereAnimation(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  radius: number = 160,
) {
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const cx = W / 2;
    const cy = H / 2;
    const R = radius;

    function drawBand(t: number, config: [number, number, number, number, number]) {
      const [yNorm, thickness, speed, phase, baseOpacity] = config;
      const y = cy + yNorm * R;
      const xR = Math.sqrt(Math.max(0, R * R - (yNorm * R) ** 2));
      if (xR < 2) return;

      const xOffset = Math.sin(t * speed * 0.5 + phase) * xR * 0.15;
      const pulseOp = baseOpacity * (0.8 + 0.2 * Math.sin(t * 0.4 + phase));

      const grad = ctx!.createLinearGradient(cx - xR, y, cx + xR, y);
      grad.addColorStop(0, `rgba(0,200,220,0)`);
      grad.addColorStop(0.15, `rgba(0,200,220,${pulseOp * 0.6})`);
      grad.addColorStop(0.45, `rgba(180,255,255,${pulseOp})`);
      grad.addColorStop(0.5, `rgba(230,255,255,${pulseOp})`);
      grad.addColorStop(0.55, `rgba(180,255,255,${pulseOp})`);
      grad.addColorStop(0.85, `rgba(0,200,220,${pulseOp * 0.6})`);
      grad.addColorStop(1, `rgba(0,200,220,0)`);

      ctx!.save();
      ctx!.beginPath();
      ctx!.arc(cx, cy, R - 2, 0, Math.PI * 2);
      ctx!.clip();
      ctx!.fillStyle = grad;
      ctx!.filter = `blur(${thickness * 0.8}px)`;
      ctx!.fillRect(cx - xR + xOffset, y - thickness * 1.5, xR * 2, thickness * 3);
      ctx!.restore();
    }

    function render(ts: number) {
      const t = ts / 1000;
      ctx!.clearRect(0, 0, W, H);

      // Sphere base
      const sg = ctx!.createRadialGradient(
        cx - R * 0.2, cy - R * 0.2, 0,
        cx, cy, R,
      );
      sg.addColorStop(0, '#0a1e22');
      sg.addColorStop(0.6, '#040c10');
      sg.addColorStop(1, '#010608');
      ctx!.beginPath();
      ctx!.arc(cx, cy, R, 0, Math.PI * 2);
      ctx!.fillStyle = sg;
      ctx!.fill();

      // Outer glow
      const gg = ctx!.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 1.25);
      gg.addColorStop(0, 'rgba(0,180,200,0.12)');
      gg.addColorStop(1, 'rgba(0,180,200,0)');
      ctx!.beginPath();
      ctx!.arc(cx, cy, R * 1.25, 0, Math.PI * 2);
      ctx!.fillStyle = gg;
      ctx!.fill();

      // Bands
      for (const cfg of BAND_CONFIGS) drawBand(t, cfg);

      rafRef.current = requestAnimationFrame(render);
    }

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [canvasRef, radius]);
}
