import React, { useEffect, useState } from "react";
import type { Issue, Event, ToolCall } from "../api.js";
import { fetchEvents, fetchToolCalls, fetchHeartbeatHistory, fetchCronHistory } from "../api.js";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export type Selected =
  | { kind: "event"; data: Event }
  | { kind: "issue"; data: Issue }
  | { kind: "heartbeat"; source: string }
  | { kind: "cron"; jobName: string };

interface Props {
  selected: Selected | null;
  onClose: () => void;
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return new Date(ts).toLocaleString();
}

const TYPE_CLASS: Record<string, string> = {
  "webhook.error":        "bg-red-500/15 text-red-400 border-red-500/30",
  "session.stuck":        "bg-orange-500/15 text-orange-400 border-orange-500/30",
  "message.processed":    "bg-blue-500/15 text-blue-400 border-blue-500/30",
  "model.usage":          "bg-violet-500/15 text-violet-400 border-violet-500/30",
  "message.queued":       "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  "run.attempt":          "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  "diagnostic.heartbeat": "bg-muted text-muted-foreground border-border",
};
function typeClass(t: string) {
  return TYPE_CLASS[t] ?? "bg-muted text-muted-foreground border-border";
}

// ── Field row ────────────────────────────────────────────────────────────────

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="text-muted-foreground w-24 shrink-0">{label}</span>
      <span className="text-foreground break-all">{children}</span>
    </div>
  );
}

// ── HTTP request detail ───────────────────────────────────────────────────────

const METHOD_CLASS: Record<string, string> = {
  GET:    "bg-blue-500/15 text-blue-400 border-blue-500/30",
  POST:   "bg-green-500/15 text-green-400 border-green-500/30",
  PUT:    "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  PATCH:  "bg-orange-500/15 text-orange-400 border-orange-500/30",
  DELETE: "bg-red-500/15 text-red-400 border-red-500/30",
};
function methodClass(m: string) {
  return METHOD_CLASS[m] ?? "bg-muted text-muted-foreground border-border";
}
function statusClass(code: number) {
  if (code < 300) return "text-green-400";
  if (code < 400) return "text-blue-400";
  if (code < 500) return "text-yellow-400";
  return "text-destructive";
}
function durationClass(ms: number) {
  if (ms < 300)  return "text-green-400";
  if (ms < 1000) return "text-yellow-400";
  return "text-destructive";
}
function fmtBytes(n: unknown) {
  if (typeof n !== "number") return "—";
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

// ── Tool calls section ────────────────────────────────────────────────────────

const TOOL_COLOR: Record<string, string> = {
  "web.search":     "text-blue-400",
  "code.execute":   "text-yellow-400",
  "file.read":      "text-cyan-400",
  "file.write":     "text-orange-400",
  "calendar.get":   "text-emerald-400",
  "calendar.create":"text-emerald-400",
  "email.send":     "text-violet-400",
  "email.read":     "text-violet-400",
  "weather.get":    "text-sky-400",
  "translate.text": "text-pink-400",
  "database.query": "text-amber-400",
  "memory.store":   "text-rose-400",
  "memory.recall":  "text-rose-400",
  "image.generate": "text-fuchsia-400",
};

function ToolCallsSection({ sessionKey }: { sessionKey: string }) {
  const [calls, setCalls] = useState<ToolCall[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchToolCalls(sessionKey)
      .then(setCalls)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sessionKey]);

  return (
    <section className="flex flex-col gap-3">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
        Tool calls
        {!loading && calls.length > 0 && (
          <span className="ml-2 text-pink-400 font-bold">{calls.length}</span>
        )}
      </p>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : calls.length === 0 ? (
        <p className="text-sm text-muted-foreground">No tool calls in this session.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {calls.map((tc) => {
            let p: Record<string, unknown> = {};
            try { p = JSON.parse(tc.payload); } catch { /* skip */ }

            const toolName = p.toolName as string;
            const success = p.success as boolean;
            const duration = p.durationMs as number | null;

            return (
              <div key={tc.id} className="border border-border rounded-lg overflow-hidden">
                {/* Header */}
                <div className="flex items-center gap-2 px-3 py-2 bg-muted/40">
                  <span className={`font-mono text-xs font-bold ${TOOL_COLOR[toolName] ?? "text-foreground"}`}>
                    {toolName}
                  </span>
                  <span className={`text-[10px] font-semibold ml-auto ${success ? "text-green-400" : "text-destructive"}`}>
                    {success ? "✓" : "✗"}
                  </span>
                  {duration !== null && (
                    <span className="text-[10px] text-muted-foreground font-mono">{duration}ms</span>
                  )}
                </div>

                {/* Input */}
                {p.input != null && (
                  <div className="border-t border-border px-3 py-2">
                    <p className="text-[9px] uppercase tracking-widest text-muted-foreground mb-1">Input</p>
                    <pre className="text-[10px] font-mono text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
                      {JSON.stringify(p.input, null, 2)}
                    </pre>
                  </div>
                )}

                {/* Output or Error */}
                <div className="border-t border-border px-3 py-2">
                  {success && p.output != null ? (
                    <>
                      <p className="text-[9px] uppercase tracking-widest text-muted-foreground mb-1">Output</p>
                      <pre className="text-[10px] font-mono text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
                        {JSON.stringify(p.output, null, 2)}
                      </pre>
                    </>
                  ) : (
                    <>
                      <p className="text-[9px] uppercase tracking-widest text-muted-foreground mb-1">Error</p>
                      <p className="text-[10px] text-destructive font-mono">{p.error as string ?? "unknown error"}</p>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function BodySection({ label, body }: { label: string; body: unknown }) {
  const text =
    typeof body === "string"
      ? body
      : JSON.stringify(body, null, 2);

  // Try to pretty-print if it's a JSON string
  let display = text;
  if (typeof body === "string") {
    try {
      display = JSON.stringify(JSON.parse(body), null, 2);
    } catch { /* keep as-is */ }
  }

  return (
    <section className="flex flex-col gap-2">
      <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <pre className="text-xs font-mono text-muted-foreground bg-muted/50 rounded-lg p-4 overflow-x-auto whitespace-pre-wrap break-words leading-relaxed max-h-64 overflow-y-auto">
        {display}
      </pre>
    </section>
  );
}

function HttpDetail({ evt, p }: { evt: Event; p: Record<string, unknown> }) {
  const method = p.method as string;
  const url = p.url as string;
  const status = p.statusCode as number | null;
  const duration = p.durationMs as number | null;

  let host = url, path = "";
  try { const u = new URL(url); host = u.hostname; path = u.pathname + u.search; } catch { /* ok */ }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Request</p>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className={`text-[11px] font-bold ${methodClass(method)}`}>{method}</Badge>
          {status !== null && (
            <Badge variant="outline" className={`text-[11px] font-bold border-border bg-muted/50 ${statusClass(status)}`}>
              {status}
            </Badge>
          )}
        </div>
        <div className="font-mono text-xs bg-muted/50 rounded-lg p-3 break-all">
          <span className="text-foreground">{host}</span>
          <span className="text-muted-foreground">{path}</span>
        </div>
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Timing &amp; Size</p>
        {duration !== null && (
          <Field label="duration">
            <span className={`font-bold ${durationClass(duration)}`}>{duration} ms</span>
          </Field>
        )}
        <Field label="req body">{fmtBytes(p.requestBodySize)}</Field>
        <Field label="res body">{fmtBytes(p.responseBodySize)}</Field>
      </section>

      {p.requestBody != null && (
        <>
          <Separator />
          <BodySection label="Request Body" body={p.requestBody} />
        </>
      )}

      {p.responseBody != null && (
        <>
          <Separator />
          <BodySection label="Response Body" body={p.responseBody} />
        </>
      )}

      <Separator />

      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Context</p>
        {(p.channel as string | null) && <Field label="channel">{p.channel as string}</Field>}
        {(p.sessionKey as string | null) && <Field label="session">{p.sessionKey as string}</Field>}
        {(p.error as string | null) && (
          <Field label="error">
            <span className="text-destructive">{p.error as string}</span>
          </Field>
        )}
        <Field label="timestamp">
          {relativeTime(evt.created_at)} · {new Date(evt.created_at).toISOString()}
        </Field>
      </section>

      {(p.sessionKey as string | null) && (
        <>
          <Separator />
          <ToolCallsSection sessionKey={p.sessionKey as string} />
        </>
      )}
    </div>
  );
}

// ── Generic event detail ──────────────────────────────────────────────────────

function EventDetail({ evt }: { evt: Event }) {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(evt.payload);
  } catch {
    parsed = { raw: evt.payload };
  }

  // Delegate to specialized view for http.request
  if (parsed.type === "http.request") {
    return <HttpDetail evt={evt} p={parsed} />;
  }

  const payloadFiltered = Object.fromEntries(
    Object.entries(parsed).filter(
      ([k]) => !["type", "channel", "sessionKey", "session_key", "outcome"].includes(k)
    )
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Meta</p>
        <Field label="id">#{evt.id}</Field>
        <Field label="type">
          <Badge variant="outline" className={`text-[11px] font-semibold ${typeClass(evt.type)}`}>
            {evt.type}
          </Badge>
        </Field>
        {evt.channel && <Field label="channel">{evt.channel}</Field>}
        {evt.session_key && <Field label="session">{evt.session_key}</Field>}
        {evt.outcome && (
          <Field label="outcome">
            <span className={evt.outcome === "error" ? "text-destructive font-semibold" : "text-green-400 font-semibold"}>
              {evt.outcome}
            </span>
          </Field>
        )}
        <Field label="timestamp">
          {relativeTime(evt.created_at)} · {new Date(evt.created_at).toISOString()}
        </Field>
      </section>

      <Separator />

      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Payload</p>
        <pre className="text-xs font-mono text-muted-foreground bg-muted/50 rounded-lg p-4 overflow-x-auto whitespace-pre-wrap break-words leading-relaxed">
          {JSON.stringify(payloadFiltered, null, 2)}
        </pre>
      </section>
    </div>
  );
}

// ── Issue detail ─────────────────────────────────────────────────────────────

function IssueDetail({ issue }: { issue: Issue }) {
  const [relatedEvents, setRelatedEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchEvents(20, issue.type)
      .then(setRelatedEvents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [issue.id, issue.type]);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Issue</p>
        <Field label="fingerprint">
          <span className="font-mono text-xs">{issue.fingerprint}</span>
        </Field>
        <Field label="type">
          <Badge variant="outline" className={`text-[11px] font-semibold ${typeClass(issue.type)}`}>
            {issue.type}
          </Badge>
        </Field>
        <Field label="message">{issue.message}</Field>
        {issue.channel && <Field label="channel">{issue.channel}</Field>}
        <Field label="count">
          <span className="font-bold text-pink-400">{issue.count}</span>
        </Field>
        <Field label="first seen">{relativeTime(issue.first_seen)}</Field>
        <Field label="last seen">{relativeTime(issue.last_seen)}</Field>
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
          Recent events ·{" "}
          <Badge variant="outline" className={`text-[10px] font-semibold ${typeClass(issue.type)}`}>
            {issue.type}
          </Badge>
        </p>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : relatedEvents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent events.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {relatedEvents.map((evt) => {
              let parsed: Record<string, unknown> = {};
              try { parsed = JSON.parse(evt.payload); } catch { /* skip */ }
              const filtered = Object.fromEntries(
                Object.entries(parsed).filter(([k]) => !["type", "channel", "outcome"].includes(k))
              );
              return (
                <div key={evt.id} className="bg-muted/50 rounded-lg p-3 border border-border flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-muted-foreground">
                      {new Date(evt.created_at).toLocaleTimeString([], {
                        hour: "2-digit", minute: "2-digit", second: "2-digit",
                      })}
                    </span>
                    {evt.channel && <span className="text-muted-foreground">{evt.channel}</span>}
                    {evt.outcome && (
                      <span className={`font-semibold ${evt.outcome === "error" ? "text-destructive" : "text-green-400"}`}>
                        {evt.outcome}
                      </span>
                    )}
                  </div>
                  <pre className="text-[10px] font-mono text-muted-foreground whitespace-pre-wrap break-words leading-relaxed">
                    {JSON.stringify(filtered, null, 2)}
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// ── Heartbeat history ─────────────────────────────────────────────────────────

function HeartbeatHistory({ source }: { source: string }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchHeartbeatHistory(source, 50)
      .then(setEvents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [source]);

  function fmtUptime(sec: number | null) {
    if (sec === null) return "—";
    if (sec < 3600) return `${Math.floor(sec / 60)}m`;
    if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
    return `${Math.floor(sec / 86400)}d`;
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Source</p>
        <Field label="name"><span className="font-mono">{source}</span></Field>
        <Field label="pings"><span className="text-pink-400 font-bold">{loading ? "…" : events.length}</span></Field>
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Ping history</p>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No heartbeats recorded.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {events.map((evt) => {
              let p: Record<string, unknown> = {};
              try { p = JSON.parse(evt.payload); } catch { /* skip */ }
              return (
                <div key={evt.id} className="bg-muted/40 border border-border rounded-lg px-3 py-2 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground">
                      {new Date(evt.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </span>
                    <span className="text-muted-foreground text-[10px]">
                      {relativeTime(evt.created_at)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] mt-0.5">
                    <div>
                      <span className="text-muted-foreground">uptime </span>
                      <span className="font-mono text-foreground">{fmtUptime(p.uptime as number | null)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">mem </span>
                      <span className="font-mono text-foreground">{p.memoryMb != null ? `${p.memoryMb}MB` : "—"}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">sess </span>
                      <span className="font-mono text-foreground">{p.activeSessions ?? "—"}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// ── Cron history ──────────────────────────────────────────────────────────────

function CronHistory({ jobName }: { jobName: string }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchCronHistory(jobName, 50)
      .then(setEvents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [jobName]);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Job</p>
        <Field label="name"><span className="font-mono">{jobName}</span></Field>
        <Field label="total runs"><span className="text-pink-400 font-bold">{loading ? "…" : events.length}</span></Field>
      </section>

      <Separator />

      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Run history</p>
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No runs recorded.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {events.map((evt) => {
              let p: Record<string, unknown> = {};
              try { p = JSON.parse(evt.payload); } catch { /* skip */ }
              const outcome = p.outcome as string;
              const ok = outcome === "success";
              const duration = p.durationMs as number | null;
              return (
                <div key={evt.id} className="bg-muted/40 border border-border rounded-lg px-3 py-2 flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground">
                      {new Date(evt.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </span>
                    <div className="flex items-center gap-2">
                      {duration !== null && (
                        <span className="font-mono text-muted-foreground text-[10px]">{duration}ms</span>
                      )}
                      <span className={`text-xs font-semibold ${ok ? "text-green-400" : "text-destructive"}`}>
                        {outcome}
                      </span>
                    </div>
                  </div>
                  {!ok && p.error && (
                    <p className="text-[11px] text-destructive font-mono mt-0.5">{p.error as string}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

// ── Panel ────────────────────────────────────────────────────────────────────

const KIND_BADGE: Record<string, string> = {
  event:     "bg-muted text-muted-foreground border-border",
  issue:     "bg-red-500/15 text-red-400 border-red-500/30",
  heartbeat: "bg-green-500/15 text-green-400 border-green-500/30",
  cron:      "bg-violet-500/15 text-violet-400 border-violet-500/30",
};

export function DetailPanel({ selected, onClose }: Props) {
  const kindLabel = selected?.kind ?? null;

  const title = !selected ? "" :
    selected.kind === "event"     ? selected.data.type :
    selected.kind === "issue"     ? selected.data.fingerprint :
    selected.kind === "heartbeat" ? selected.source :
    selected.jobName;

  return (
    <Sheet open={!!selected} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        side="right"
        className="dark w-[480px] max-w-[95vw] bg-background border-border flex flex-col p-0 gap-0 overflow-hidden"
      >
        <SheetHeader className="px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            {kindLabel && (
              <Badge variant="outline" className={`text-[11px] font-semibold ${KIND_BADGE[kindLabel] ?? "bg-muted text-muted-foreground border-border"}`}>
                {kindLabel}
              </Badge>
            )}
            <SheetTitle className="font-mono text-sm font-semibold break-all text-left">
              {title}
            </SheetTitle>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 min-h-0">
          <div className="px-6 py-5">
            {selected?.kind === "event"     ? <EventDetail evt={selected.data} /> :
             selected?.kind === "issue"     ? <IssueDetail issue={selected.data} /> :
             selected?.kind === "heartbeat" ? <HeartbeatHistory source={selected.source} /> :
             selected?.kind === "cron"      ? <CronHistory jobName={selected.jobName} /> :
             null}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
