import { Elysia } from "elysia";
import { queryStats, queryRecentEventCounts, queryP95Latency } from "../db.js";

function computeP95(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.floor(sorted.length * 0.95);
  return sorted[Math.min(idx, sorted.length - 1)];
}

export const statsRoute = new Elysia().get("/stats", () => {
  const totals = queryStats.get();
  const since24h = Date.now() - 24 * 60 * 60 * 1000;
  const recentCounts = queryRecentEventCounts.all(since24h);

  // Compute p95 latency from message.processed durationMs
  const latencyRows = queryP95Latency.all() as Array<{ payload: string }>;
  const durations: number[] = [];
  for (const row of latencyRows) {
    try {
      const parsed = JSON.parse(row.payload) as Record<string, unknown>;
      const dur = parsed.durationMs;
      if (typeof dur === "number") durations.push(dur);
    } catch {
      // skip malformed rows
    }
  }

  return {
    total: totals?.total ?? 0,
    errors: totals?.errors ?? 0,
    last24h: recentCounts,
    p95LatencyMs: computeP95(durations),
  };
});
