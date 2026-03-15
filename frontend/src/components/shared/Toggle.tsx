import './shared.css';

interface Props {
  checked: boolean;
  onChange: (v: boolean) => void;
}

export function Toggle({ checked, onChange }: Props) {
  return (
    <button
      className={`toggle ${checked ? 'toggle--on' : ''}`}
      onClick={() => onChange(!checked)}
      type="button"
    >
      <span className="toggle__thumb" />
    </button>
  );
}
