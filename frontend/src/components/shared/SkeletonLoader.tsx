export function SkeletonBar({ width = '100%', height = 12 }: { width?: string | number; height?: number }) {
  return (
    <div
      className="rounded-[2px] animate-pulse"
      style={{
        width,
        height,
        background: 'linear-gradient(90deg, var(--bg-elevated) 25%, var(--border-color) 50%, var(--bg-elevated) 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.5s infinite',
      }}
    />
  );
}

export function SkeletonBlock({ lines = 4 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonBar key={i} width={`${60 + Math.random() * 40}%`} />
      ))}
    </div>
  );
}
