import type { AuditRequest, AuditResults } from '../types';

const BASE = '/api';

export async function startAudit(request: AuditRequest): Promise<{ session_id: string }> {
  const res = await fetch(`${BASE}/audit/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function abortAudit(): Promise<void> {
  await fetch(`${BASE}/audit/abort`, { method: 'POST' });
}

export async function getAuditStatus() {
  const res = await fetch(`${BASE}/audit/status`);
  return res.json();
}

export async function getAuditResults(): Promise<AuditResults> {
  const res = await fetch(`${BASE}/audit/results`);
  return res.json();
}

export async function applyMitigation(epsilon: number = 0.1): Promise<void> {
  await fetch(`${BASE}/audit/mitigate?epsilon=${epsilon}`, { method: 'POST' });
}

export async function exportJsonReport(): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}/audit/report/json`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function exportPdfReport(): Promise<Blob> {
  const res = await fetch(`${BASE}/audit/report/pdf`);
  if (!res.ok) throw new Error(await res.text());
  return res.blob();
}

export async function exportEncryptedReport(walletAddress: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}/audit/report/encrypted?wallet_address=${encodeURIComponent(walletAddress)}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function healthCheck(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/health`);
    return res.ok;
  } catch {
    return false;
  }
}
