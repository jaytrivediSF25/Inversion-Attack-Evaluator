import './shared.css';

interface Props {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}

export function RangeSlider({ min, max, step, value, onChange }: Props) {
  return (
    <input
      type="range"
      className="range-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={e => onChange(Number(e.target.value))}
    />
  );
}
