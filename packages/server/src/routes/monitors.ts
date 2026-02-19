import { Elysia } from "elysia";
import db from "../db.js";

const now = () => Date.now();

export const monitorsRoute = new Elysia().get("/monitors", () => {
  // ── Heartbeats ─────────────────────────────────────────────────────────────
  // Group by source, take latest payload per source
  const heartbeatRows = db.query<
    {
      source: string;
      last_seen: number;
      uptime: number | null;
      active_sessions: number | null;
      memory_mb: number | null;
      interval_sec: number;
      total_pings: number;
    },
    []
  >(`
    SELECT
      COALESCE(json_extract(payload, '$.source'), 'openclaw')  AS source,
      MAX(created_at)                                           AS last_seen,
      json_extract(
        (SELECT payload FROM events e2
         WHERE e2.type = 'diagnostic.heartbeat'
           AND COALESCE(json_extract(e2.payload,'$.source'),'openclaw')
             = COALESCE(json_extract(e.payload,'$.source'),'openclaw')
         ORDER BY e2.created_at DESC LIMIT 1),
        '$.uptime'
      )                                                         AS uptime,
      json_extract(
        (SELECT payload FROM events e2
         WHERE e2.type = 'diagnostic.heartbeat'
           AND COALESCE(json_extract(e2.payload,'$.source'),'openclaw')
             = COALESCE(json_extract(e.payload,'$.source'),'openclaw')
         ORDER BY e2.created_at DESC LIMIT 1),
        '$.activeSessions'
      )                                                         AS active_sessions,
      json_extract(
        (SELECT payload FROM events e2
         WHERE e2.type = 'diagnostic.heartbeat'
           AND COALESCE(json_extract(e2.payload,'$.source'),'openclaw')
             = COALESCE(json_extract(e.payload,'$.source'),'openclaw')
         ORDER BY e2.created_at DESC LIMIT 1),
        '$.memoryMb'
      )                                                         AS memory_mb,
      COALESCE(json_extract(payload, '$.intervalSec'), 60)      AS interval_sec,
      COUNT(*)                                                   AS total_pings
    FROM events e
    WHERE type = 'diagnostic.heartbeat'
    GROUP BY COALESCE(json_extract(payload, '$.source'), 'openclaw')
    ORDER BY last_seen DESC
  `).all();

  const t = now();
  const heartbeats = heartbeatRows.map((r) => {
    const age = (t - r.last_seen) / 1000; // seconds
    const status =
      age < r.interval_sec * 2   ? "up" :
      age < r.interval_sec * 5   ? "degraded" :
                                   "down";
    return { ...r, age_sec: Math.round(age), status };
  });

  // ── Cron jobs ──────────────────────────────────────────────────────────────
  const cronRows = db.query<
    {
      job_name: string;
      schedule: string | null;
      last_run: number;
      last_outcome: string;
      total_runs: number;
      success_count: number;
      avg_duration_ms: number | null;
      next_run_at: number | null;
    },
    []
  >(`
    SELECT
      json_extract(payload, '$.jobName')                                           AS job_name,
      json_extract(payload, '$.schedule')                                          AS schedule,
      MAX(created_at)                                                               AS last_run,
      json_extract(
        (SELECT payload FROM events e2
         WHERE e2.type = 'cron.run'
           AND json_extract(e2.payload,'$.jobName') = json_extract(e.payload,'$.jobName')
         ORDER BY e2.created_at DESC LIMIT 1),
        '$.outcome'
      )                                                                             AS last_outcome,
      COUNT(*)                                                                      AS total_runs,
      SUM(CASE WHEN json_extract(payload,'$.outcome') = 'success' THEN 1 ELSE 0 END) AS success_count,
      ROUND(AVG(json_extract(payload,'$.durationMs')), 0)                           AS avg_duration_ms,
      json_extract(
        (SELECT payload FROM events e2
         WHERE e2.type = 'cron.run'
           AND json_extract(e2.payload,'$.jobName') = json_extract(e.payload,'$.jobName')
         ORDER BY e2.created_at DESC LIMIT 1),
        '$.nextRunAt'
      )                                                                             AS next_run_at
    FROM events e
    WHERE type = 'cron.run'
    GROUP BY json_extract(payload, '$.jobName')
    ORDER BY last_run DESC
  `).all();

  const crons = cronRows.map((r) => {
    const successRate = r.total_runs > 0
      ? Math.round((r.success_count / r.total_runs) * 100)
      : 0;
    const missed = r.next_run_at != null && r.next_run_at < t - 60_000;
    const status =
      missed              ? "missed" :
      r.last_outcome !== "success" ? "failing" :
      successRate < 80    ? "degraded" :
                            "ok";
    return { ...r, success_rate: successRate, status };
  });

  return { heartbeats, crons };
});
