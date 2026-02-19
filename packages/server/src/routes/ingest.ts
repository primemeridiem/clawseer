import { Elysia, t } from "elysia";
import { insertEvent, upsertIssue } from "../db.js";

const ERROR_TYPES = new Set(["webhook.error", "session.stuck"]);

function isErrorEvent(evt: { type: string; outcome?: string }): boolean {
  if (ERROR_TYPES.has(evt.type)) return true;
  if (evt.type === "message.processed" && evt.outcome === "error") return true;
  return false;
}

function computeFingerprint(evt: Record<string, unknown>): string {
  const detail =
    (evt.error as string | undefined) ??
    (evt.state as string | undefined) ??
    "unknown";
  return `${evt.type}:${detail}`;
}

export const ingestRoute = new Elysia().post(
  "/ingest",
  ({ body }) => {
    const evt = body as Record<string, unknown>;
    const now = Date.now();

    insertEvent.run(
      evt.type as string,
      (evt.channel as string | null) ?? null,
      (evt.sessionKey as string | null) ?? (evt.session_key as string | null) ?? null,
      (evt.outcome as string | null) ?? null,
      JSON.stringify(evt),
      now
    );

    if (isErrorEvent(evt as { type: string; outcome?: string })) {
      const fingerprint = computeFingerprint(evt);
      const message =
        (evt.error as string | undefined) ??
        (evt.state as string | undefined) ??
        (evt.type as string);

      upsertIssue.run(
        fingerprint,
        evt.type as string,
        message,
        (evt.channel as string | null) ?? null,
        now,
        now
      );
    }

    return { ok: true };
  },
  {
    body: t.Record(t.String(), t.Unknown()),
  }
);
