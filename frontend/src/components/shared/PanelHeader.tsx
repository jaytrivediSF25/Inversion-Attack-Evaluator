import './shared.css';

interface Props {
  fnNum?: string;
  label: string;
  status?: string;
  isActive?: boolean;
}

export function PanelHeader({ fnNum, label, status, isActive = false }: Props) {
  return (
    <div className="bb-panel-header">
      {fnNum && <span className="bb-panel-fn">{fnNum})</span>}
      <span className="bb-panel-title">{label}</span>
      {status && (
        <span className="bb-panel-status" style={{ color: isActive ? '#ff8c00' : '#888888' }}>
          // {status}
        </span>
      )}
    </div>
  );
}
