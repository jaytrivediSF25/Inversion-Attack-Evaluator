import { useEffect, useRef } from 'react';

interface Props {
  isRunning: boolean;
  queryCount: number;
}

// North America, Europe, Africa, Asia, South America, Australia
const MAP_PATHS = [
  // North America
  `M 40,42 L 50,38 60,36 75,35 90,36 100,38 108,42 115,48 120,52 125,56 130,60 
   L 132,66 128,72 122,76 115,78 108,80 100,82 90,84 82,80 75,76 70,72 65,68 
   L 56,64 48,60 42,56 38,50 Z`,
  // South America
  `M 110,100 L 118,96 125,98 130,102 134,108 136,116 135,124 132,132 128,140 
   L 122,146 116,148 110,146 106,140 104,132 103,124 104,116 106,108 Z`,
  // Europe
  `M 220,38 L 230,35 240,36 250,38 258,40 264,44 268,48 270,54 266,58 260,60 
   L 252,62 244,60 238,56 232,52 226,48 222,44 Z`,
  // Africa
  `M 228,72 L 238,68 248,70 258,72 264,78 268,86 270,96 268,106 264,114 258,120 
   L 250,124 242,126 234,124 228,118 224,110 222,100 224,90 226,82 Z`,
  // Asia
  `M 270,32 L 290,28 310,30 330,32 350,36 365,40 376,46 382,54 386,62 384,72 
   L 378,78 370,82 360,84 348,82 336,78 324,76 310,74 298,72 286,68 276,62 
   L 272,54 270,46 Z`,
  // Australia
  `M 360,118 L 372,114 384,116 392,120 396,128 394,136 388,142 378,144 368,142 
   L 362,136 358,128 Z`,
];

// Target: New York area (North America)
const TARGET = { x: 100, y: 58 };
// Attacker: somewhere in Asia/Eurasia
const ATTACKER = { x: 340, y: 55 };

interface Arc {
  startTime: number;
  duration: number;
  cp: { x: number; y: number };
}

export function WorldMap({ isRunning, queryCount }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arcsRef = useRef<Arc[]>([]);
  const lastCountRef = useRef(0);
  const rafRef = useRef(0);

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
    const sx = W / 440;
    const sy = H / 170;

    function render() {
      ctx!.clearRect(0, 0, W, H);

      // Draw arcs
      const now = performance.now();
      const activeArcs = arcsRef.current.filter(a => now - a.startTime < a.duration + 200);
      arcsRef.current = activeArcs;

      for (const arc of activeArcs) {
        const t = (now - arc.startTime) / arc.duration;
        if (t < 0 || t > 1.2) continue;

        // Arc path
        ctx!.beginPath();
        ctx!.strokeStyle = 'rgba(0,200,224,0.15)';
        ctx!.lineWidth = 1;
        ctx!.moveTo(ATTACKER.x * sx, ATTACKER.y * sy);
        ctx!.quadraticCurveTo(arc.cp.x * sx, arc.cp.y * sy, TARGET.x * sx, TARGET.y * sy);
        ctx!.stroke();

        // Traveling dot
        if (t <= 1) {
          const dt = Math.min(t, 1);
          const ix = (1 - dt) * (1 - dt) * ATTACKER.x + 2 * (1 - dt) * dt * arc.cp.x + dt * dt * TARGET.x;
          const iy = (1 - dt) * (1 - dt) * ATTACKER.y + 2 * (1 - dt) * dt * arc.cp.y + dt * dt * TARGET.y;

          ctx!.beginPath();
          ctx!.arc(ix * sx, iy * sy, 3, 0, Math.PI * 2);
          ctx!.fillStyle = 'rgba(0,200,224,0.9)';
          ctx!.fill();

          // Glow
          ctx!.beginPath();
          ctx!.arc(ix * sx, iy * sy, 8, 0, Math.PI * 2);
          ctx!.fillStyle = 'rgba(0,200,224,0.15)';
          ctx!.fill();
        }
      }

      // Target marker (pulsing red)
      const pulse = 0.5 + 0.5 * Math.sin(now / 500);
      ctx!.beginPath();
      ctx!.arc(TARGET.x * sx, TARGET.y * sy, 4, 0, Math.PI * 2);
      ctx!.fillStyle = `rgba(224,58,58,${0.6 + pulse * 0.4})`;
      ctx!.fill();
      ctx!.beginPath();
      ctx!.arc(TARGET.x * sx, TARGET.y * sy, 8 + pulse * 6, 0, Math.PI * 2);
      ctx!.strokeStyle = `rgba(224,58,58,${0.3 - pulse * 0.2})`;
      ctx!.lineWidth = 1;
      ctx!.stroke();

      // Attacker marker (cyan diamond)
      const ax = ATTACKER.x * sx;
      const ay = ATTACKER.y * sy;
      ctx!.beginPath();
      ctx!.moveTo(ax, ay - 5);
      ctx!.lineTo(ax + 4, ay);
      ctx!.lineTo(ax, ay + 5);
      ctx!.lineTo(ax - 4, ay);
      ctx!.closePath();
      ctx!.fillStyle = '#00c8e0';
      ctx!.fill();

      rafRef.current = requestAnimationFrame(render);
    }

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  // Spawn arcs on new queries
  useEffect(() => {
    if (!isRunning) return;
    const delta = queryCount - lastCountRef.current;
    if (delta > 0 && delta < 20) {
      for (let i = 0; i < Math.min(delta, 3); i++) {
        arcsRef.current.push({
          startTime: performance.now() + Math.random() * 200,
          duration: 600 + Math.random() * 400,
          cp: {
            x: 180 + Math.random() * 80,
            y: 10 + Math.random() * 30,
          },
        });
      }
    }
    lastCountRef.current = queryCount;
  }, [queryCount, isRunning]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* SVG map base */}
      <svg
        viewBox="0 0 440 170"
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}
      >
        {/* Ocean */}
        <rect width="440" height="170" fill="#060f1a" />
        {/* Graticule */}
        {[34, 68, 102, 136].map(y => (
          <line key={`h${y}`} x1="0" y1={y} x2="440" y2={y} stroke="#091828" strokeWidth="0.5" />
        ))}
        {[88, 176, 264, 352].map(x => (
          <line key={`v${x}`} x1={x} y1="0" x2={x} y2="170" stroke="#091828" strokeWidth="0.5" />
        ))}
        {/* Landmasses */}
        {MAP_PATHS.map((d, i) => (
          <path key={i} d={d} fill="#0a1a2a" stroke="#0d2540" strokeWidth="0.5" />
        ))}
      </svg>
      {/* Canvas overlay for arcs */}
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}
      />
      {/* Header */}
      <div style={{
        position: 'absolute',
        top: 4,
        left: 8,
        fontFamily: 'var(--font-ui)',
        fontSize: 10,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.1em',
        color: 'var(--text-header)',
      }}>
        ATTACK SURFACE {'  //  '} PROBE VECTORS {'  //  '}
        <span style={{ color: isRunning ? 'var(--accent-cyan)' : 'var(--text-secondary)' }}>
          {isRunning ? 'LIVE' : 'STANDBY'}
        </span>
      </div>
    </div>
  );
}
