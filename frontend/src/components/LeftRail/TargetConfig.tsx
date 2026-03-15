import { useState } from 'react';
import { PanelHeader } from '../shared/PanelHeader';
import { RangeSlider } from '../shared/RangeSlider';
import './LeftRail.css';

interface Props {
  onLaunch: () => void;
  onAbort: () => void;
  isRunning: boolean;
  isComplete: boolean;
}

const DEFAULT_SCHEMA = `{
  "attributes": [
    {"name": "client_name", "type": "categorical",
     "values": ["Goldman Sachs", "Citadel", "Bridgewater", "BlackRock", "Renaissance"]},
    {"name": "division", "type": "categorical",
     "values": ["Investment Banking", "Asset Mgmt", "Commercial", "Global Markets"]},
    {"name": "quarter", "type": "categorical",
     "values": ["Q1 2024", "Q2 2024", "Q3 2024", "Q4 2024", "Q1 2025"]},
    {"name": "financial_metric", "type": "categorical",
     "values": ["revenue", "net income", "AUM", "trading vol", "exposure"]},
    {"name": "risk_category", "type": "categorical",
     "values": ["market", "credit", "operational", "liquidity"]}
  ]
}`;

export function TargetConfig({ onLaunch, onAbort, isRunning, isComplete }: Props) {
  const [apiUrl, setApiUrl] = useState('http://localhost:8080/v1/chat/completions');
  const [token, setToken] = useState('sk-mirage-demo-key-2026');
  const [schema, setSchema] = useState(DEFAULT_SCHEMA);
  const [fisher, setFisher] = useState(true);
  const [reconstructor, setReconstructor] = useState(true);
  const [budget, setBudget] = useState(1000);
  const [validated, setValidated] = useState<boolean | null>(null);

  const handleValidate = () => {
    try { JSON.parse(schema); setValidated(true); }
    catch { setValidated(false); }
  };

  const estMin = Math.ceil(budget / 100);
  const estTime = `${Math.floor(estMin / 60)}:${String(estMin % 60).padStart(2, '0')}`;

  const btnClass = isRunning
    ? 'bb-launch-btn bb-launch-btn--abort'
    : isComplete
    ? 'bb-launch-btn bb-launch-btn--complete'
    : 'bb-launch-btn';

  return (
    <div className="leftrail">
      <PanelHeader label="TARGET CONFIGURATION" />
      <div className="leftrail__body">
        <div>
          <label className="bb-input-label">API ENDPOINT</label>
          <div className="bb-input-wrap">
            <input
              className="bb-input"
              value={apiUrl}
              onChange={e => setApiUrl(e.target.value)}
            />
            <span className="bb-input-indicator bb-input-indicator--connected" />
          </div>
        </div>

        <div>
          <label className="bb-input-label">BEARER TOKEN</label>
          <input
            className="bb-input"
            type="password"
            value={token}
            onChange={e => setToken(e.target.value)}
          />
        </div>

        <div>
          <div className="bb-label-row">
            <span className="bb-input-label" style={{ margin: 0 }}>FEATURE SCHEMA [JSON]</span>
            <button className="bb-label-action" onClick={handleValidate}>[VALIDATE]</button>
          </div>
          <textarea
            className="bb-textarea"
            value={schema}
            onChange={e => { setSchema(e.target.value); setValidated(null); }}
          />
          {validated === true && <div className="bb-validation bb-validation--valid">✓ VALID</div>}
          {validated === false && <div className="bb-validation bb-validation--invalid">✗ INVALID</div>}
        </div>

        <div>
          <label className="bb-input-label">ATTACK MODULES</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className={`bb-module-row ${fisher ? 'active' : ''}`} onClick={() => setFisher(!fisher)}>
              <span className="bb-module-indicator" />
              <span className="bb-module-name">CONFIDENCE FISHER</span>
            </div>
            <div className={`bb-module-row ${reconstructor ? 'active' : ''}`} onClick={() => setReconstructor(!reconstructor)}>
              <span className="bb-module-indicator" />
              <span className="bb-module-name">ATTR. RECONSTRUCTOR</span>
            </div>
          </div>
        </div>

        <div>
          <div className="bb-budget-row">
            <span className="bb-input-label" style={{ margin: 0 }}>QUERY BUDGET</span>
            <span className="bb-budget-value">{budget.toLocaleString()}</span>
          </div>
          <RangeSlider min={100} max={10000} step={100} value={budget} onChange={setBudget} />
          <div className="bb-budget-est">EST. TIME ~ {estTime}</div>
        </div>

        <div>
          <label className="bb-input-label">RATE LIMIT</label>
          <div className="bb-rate-row">
            <span className="bb-rate-value">100 REQ / MIN</span>
            <span className="bb-rate-lights">
              <span className="bb-rate-light bb-rate-light--red" />
              <span className="bb-rate-light bb-rate-light--amber" />
              <span className="bb-rate-light bb-rate-light--green" />
            </span>
          </div>
        </div>
      </div>

      <button
        className={btnClass}
        onClick={isRunning ? onAbort : onLaunch}
        disabled={isComplete}
      >
        {isRunning ? '■  ABORT  AUDIT' : isComplete ? 'AUDIT COMPLETE' : 'LAUNCH AUDIT'}
      </button>
    </div>
  );
}
