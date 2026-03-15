import './shared.css';

interface Props {
  active?: boolean;
}

export function StatusDot({ active = false }: Props) {
  return <span className={`status-dot ${active ? 'status-dot--active' : ''}`} />;
}
