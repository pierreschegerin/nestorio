import type { AuditPhase } from "@/types/audit";

export const auditProgressStages = {
  connecting: { start: 0, cap: 29, pace: 750 },
  scraping: { start: 30, cap: 71, pace: 4200 },
  analysis: { start: 72, cap: 95, pace: 3200 },
  finalizing: { start: 95, cap: 96, pace: 1000 },
} satisfies Record<AuditPhase, { start: number; cap: number; pace: number }>;

export function estimateAuditProgress(phase: AuditPhase, elapsedMs: number) {
  const { start, cap, pace } = auditProgressStages[phase];
  const fraction = 1 - Math.exp(-Math.max(0, elapsedMs) / pace);
  return Math.round(start + (cap - start) * fraction);
}
