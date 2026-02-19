import { Elysia, t } from "elysia";
import { queryEvents, queryEventsByType } from "../db.js";
import db from "../db.js";

export const eventsRoute = new Elysia().get(
  "/events",
  ({ query }) => {
    const limit = Math.min(Number(query.limit ?? 100), 500);

    // type + session filter (used by tool call lookup)
    if (query.type && query.session) {
      return db.query<{ id: number; type: string; session_key: string | null; payload: string; created_at: number }, [string, string, number]>(
        `SELECT * FROM events WHERE type = ? AND session_key = ? ORDER BY created_at ASC LIMIT ?`
      ).all(query.type, query.session, limit);
    }

    // heartbeat history by source
    if (query.type === "diagnostic.heartbeat" && query.source) {
      return db.query<{ id: number; type: string; session_key: string | null; payload: string; created_at: number }, [string, number]>(
        `SELECT * FROM events WHERE type = 'diagnostic.heartbeat' AND COALESCE(json_extract(payload, '$.source'), 'openclaw') = ? ORDER BY created_at DESC LIMIT ?`
      ).all(query.source, limit);
    }

    // cron run history by job name
    if (query.type === "cron.run" && query.job) {
      return db.query<{ id: number; type: string; session_key: string | null; payload: string; created_at: number }, [string, number]>(
        `SELECT * FROM events WHERE type = 'cron.run' AND json_extract(payload, '$.jobName') = ? ORDER BY created_at DESC LIMIT ?`
      ).all(query.job, limit);
    }

    if (query.type) return queryEventsByType.all(query.type, limit);
    return queryEvents.all(limit);
  },
  {
    query: t.Object({
      limit:   t.Optional(t.Numeric()),
      type:    t.Optional(t.String()),
      session: t.Optional(t.String()),
      source:  t.Optional(t.String()),
      job:     t.Optional(t.String()),
    }),
  }
);
