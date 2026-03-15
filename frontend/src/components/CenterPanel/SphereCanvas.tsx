import { useRef } from 'react';
import { useSphereAnimation } from '../../hooks/useSphereAnimation';

interface Props {
  size?: number;
  label?: string;
}

export function SphereCanvas({ size = 320, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useSphereAnimation(canvasRef, size / 2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <canvas
        ref={canvasRef}
        style={{ width: size + 40, height: size + 40, display: 'block' }}
      />
      {label && (
        <span style={{
          fontFamily: 'var(--font-data)',
          fontSize: 10,
          color: 'var(--text-secondary)',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}>
          {label}<span style={{ animation: 'blinkCursor 1s infinite' }}>_</span>
        </span>
      )}
    </div>
  );
}
