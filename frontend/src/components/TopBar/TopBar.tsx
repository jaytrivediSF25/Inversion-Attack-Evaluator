import { useSessionTimer } from '../../hooks/useSessionTimer';
import './TopBar.css';

interface Props {
  phase: string;
  isRunning: boolean;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const TABS = ['AUDIT MONITOR', 'FINDINGS', 'MITIGATION'];

export function TopBar({ phase, isRunning, activeTab, onTabChange }: Props) {
  const timer = useSessionTimer(isRunning);

  return (
    <>
      <div className="bb-topbar">
        <div className="bb-topbar-left">
          <span className="bb-logo">■ MIRAGE</span>
          <span className="bb-separator">|</span>
          <span className="bb-function"><span style={{ color: '#ff8c00' }}>99)</span> AUDIT PLATFORM</span>
          <span className="bb-separator">/</span>
          <span className="bb-function-active">SESSION #A7-2026-0314</span>
          <span className="bb-separator">/</span>
          <span className="bb-status" data-state={phase}>{phase}</span>
        </div>
        <div className="bb-topbar-right">
          <span className="bb-conn">● VESSL.RUN</span>
          <span className="bb-conn">● DEEPLAKE</span>
          <span className="bb-conn">● LIT PROTOCOL</span>
          <span className="bb-divider">|</span>
          <span className="bb-timer">SESSION {timer}</span>
          <span className="bb-analyst">[ANALYST-7]</span>
        </div>
      </div>
      <div className="bb-tabbar">
        {TABS.map(tab => (
          <button
            key={tab}
            className={`bb-tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => onTabChange(tab)}
          >
            {tab}
          </button>
        ))}
        <div className="bb-tabbar-spacer" />
        <span className="bb-tabbar-meta">
          Data up to {new Date().toISOString().split('T')[0]} ⓘ
        </span>
      </div>
    </>
  );
}
