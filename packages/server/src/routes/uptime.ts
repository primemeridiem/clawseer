import { Elysia, t } from "elysia";
import db from "../db.js";

export const uptimeRoute = new Elysia().get(
  "/uptime",
  ({ query }) => {
    const limit = Math.min(Number(query.limit ?? 30), 100);

    // ── Distinct heartbeat sources ─────────────────────────────────────────
    const sources = db.query<{ source: string }, []>(`
      SELECT DISTINCT COALESCE(json_extract(payload, '$.source'), 'openclaw') AS source
      FROM events WHERE type = 'diagnostic.heartbeat'
    `).all();

    const heartbeats = sources.map(({ source }) => {
      const rows = db.query<
        { created_at: number; memory_mb: number | null; active_sessions: number | null },
        [string, number]
      >(`
        SELECT
          created_at,
          json_extract(payload, '$.memoryMb')       AS memory_mb,
          json_extract(payload, '$.activeSessions') AS active_sessions
        FROM events
        WHERE type = 'diagnostic.heartbeat'
          AND COALESCE(json_extract(payload, '$.source'), 'openclaw') = ?
        ORDER BY created_at DESC LIMIT ?
      `).all(source, limit).reverse();

      return {
        source,
        events: rows.map((r) => ({ ...r, status: "ok" as const })),
      };
    });

    // ── Distinct cron jobs ─────────────────────────────────────────────────
    const jobs = db.query<{ job_name: string }, []>(`
      SELECT DISTINCT json_extract(payload, '$.jobName') AS job_name
      FROM events WHERE type = 'cron.run'
    `).all();

    const crons = jobs.map(({ job_name }) => {
      const rows = db.query<
        { created_at: number; outcome: string; duration_ms: number | null; error: string | null },
        [string, number]
      >(`
        SELECT
          created_at,
          json_extract(payload, '$.outcome')    AS outcome,
          json_extract(payload, '$.durationMs') AS duration_ms,
          json_extract(payload, '$.error')      AS error
        FROM events
        WHERE type = 'cron.run'
          AND json_extract(payload, '$.jobName') = ?
        ORDER BY created_at DESC LIMIT ?
      `).all(job_name, limit).reverse();

      return {
        job_name,
        events: rows.map((r) => ({
          ...r,
          status: r.outcome === "success" ? ("ok" as const) : ("error" as const),
        })),
      };
    });

    return { heartbeats, crons };
  },
  {
    query: t.Object({ limit: t.Optional(t.Numeric()) }),
  }
);
