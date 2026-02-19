import { Database } from "bun:sqlite";

const db = new Database("clawseer.db", { create: true });

db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    type        TEXT    NOT NULL,
    channel     TEXT,
    session_key TEXT,
    outcome     TEXT,
    payload     TEXT    NOT NULL,
    created_at  INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS issues (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    fingerprint TEXT    UNIQUE NOT NULL,
    type        TEXT    NOT NULL,
    message     TEXT    NOT NULL,
    channel     TEXT,
    count       INTEGER DEFAULT 1,
    first_seen  INTEGER NOT NULL,
    last_seen   INTEGER NOT NULL
  );
`);

export interface EventRow {
  id: number;
  type: string;
  channel: string | null;
  session_key: string | null;
  outcome: string | null;
  payload: string;
  created_at: number;
}

export interface IssueRow {
  id: number;
  fingerprint: string;
  type: string;
  message: string;
  channel: string | null;
  count: number;
  first_seen: number;
  last_seen: number;
}

export const insertEvent = db.prepare<void, [string, string | null, string | null, string | null, string, number]>(`
  INSERT INTO events (type, channel, session_key, outcome, payload, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
`);

export const upsertIssue = db.prepare<void, [string, string, string, string | null, number, number]>(`
  INSERT INTO issues (fingerprint, type, message, channel, first_seen, last_seen)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(fingerprint) DO UPDATE SET
    count    = count + 1,
    last_seen = excluded.last_seen
`);

export const queryIssues = db.prepare<IssueRow, [number]>(`
  SELECT * FROM issues ORDER BY last_seen DESC LIMIT ?
`);

export const queryEvents = db.prepare<EventRow, [number]>(`
  SELECT * FROM events ORDER BY created_at DESC LIMIT ?
`);

export const queryEventsByType = db.prepare<EventRow, [string, number]>(`
  SELECT * FROM events WHERE type = ? ORDER BY created_at DESC LIMIT ?
`);

export const queryStats = db.prepare<{ total: number; errors: number }, []>(`
  SELECT
    COUNT(*) AS total,
    SUM(CASE WHEN type IN ('webhook.error', 'session.stuck') OR (type = 'message.processed' AND outcome = 'error') THEN 1 ELSE 0 END) AS errors
  FROM events
`);

export const queryRecentEventCounts = db.prepare<{ type: string; count: number }, [number]>(`
  SELECT type, COUNT(*) AS count
  FROM events
  WHERE created_at >= ?
  GROUP BY type
`);

export const queryP95Latency = db.prepare<{ p95: number | null }, []>(`
  SELECT payload FROM events
  WHERE type = 'message.processed' AND json_extract(payload, '$.durationMs') IS NOT NULL
  ORDER BY created_at DESC
  LIMIT 1000
`);

export default db;
