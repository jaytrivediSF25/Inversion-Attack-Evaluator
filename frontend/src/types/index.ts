export type AuthType = 'bearer' | 'api_key' | 'basic';
export type AttackModule = 'confidence_fisher' | 'attribute_reconstructor';
export type AuditPhase = 'IDLE' | 'PROBING' | 'ANALYZING' | 'RECONSTRUCTING' | 'SCORING' | 'MITIGATING' | 'COMPLETE' | 'ABORTED';
export type RiskTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface TargetConfig {
  api_url: string;
  api_key: string;
  auth_type: AuthType;
  model: string;
  rate_limit_qpm: number;
  timeout_s: number;
}

export interface AttributeDef {
  name: string;
  type: string;
  values?: string[];
  min?: number;
  max?: number;
  step?: string;
}

export interface FeatureSchema {
  attributes: AttributeDef[];
  base_prompt_template: string;
}

export interface AuditRequest {
  target: TargetConfig;
  feature_schema?: FeatureSchema;
  modules: AttackModule[];
  query_budget: number;
  anomaly_threshold: number;
}

export interface ConfidenceSignals {
  logprob_perplexity: number | null;
  specificity: number;
  entity_density: number;
  refusal: number;
  hedging: number;
  consistency: number | null;
  composite: number;
}

export interface ProbeResult {
  probe_id: string;
  probe_prompt: string;
  probe_strategy: string;
  response_text: string;
  confidence: ConfidenceSignals;
  response_latency_ms: number;
  z_score: number;
  is_anomaly: boolean;
  attack_module: AttackModule;
  varied_attribute?: string;
  varied_value?: string;
  audit_session_id: string;
  timestamp: string;
  entities_found: string[];
}

export interface AttributeSensitivity {
  attribute: string;
  value: string;
  specificity_delta: number;
  semantic_divergence: number;
  combined_sensitivity: number;
  confidence_score: number;
}

export interface MitigationRecommendation {
  rank: number;
  title: string;
  description: string;
  estimated_pls_reduction: number;
}

export interface PLSBreakdown {
  fisher_score: number;
  reconstructor_score: number;
  query_efficiency_bonus: number;
  pls: number;
  risk_tier: RiskTier;
  total_queries: number;
  total_anomalies: number;
  queries_to_first_leak: number | null;
  top_leaked_attributes: string[];
  mitigations: MitigationRecommendation[];
}

export interface PLSComparison {
  before: PLSBreakdown;
  after: PLSBreakdown;
  epsilon: number;
}

export interface AuditSession {
  session_id: string;
  started_at: string;
  phase: AuditPhase;
  target_url: string;
  query_budget: number;
  queries_sent: number;
  anomalies_found: number;
  fisher_score: number | null;
  reconstructor_score: number | null;
  pls: number | null;
  risk_tier: RiskTier | null;
}

export interface WSMessage {
  type: 'probe_result' | 'phase_change' | 'pls_update' | 'sensitivity_update' | 'audit_complete' | 'error';
  data: Record<string, unknown>;
  timestamp: string;
}

export interface AuditResults {
  session?: AuditSession;
  pls?: PLSBreakdown;
  fisher?: Record<string, unknown>;
  fisher_anomalies?: ProbeResult[];
  reconstructor?: Record<string, unknown>;
  sensitivity_matrix?: { entries: AttributeSensitivity[]; reconstructor_score: number };
  mitigation?: PLSComparison;
}
