import React from "react";
import type { Event } from "../api.js";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface NetworkEvent {
  id: number;
  created_at: number;
  method: string;
  url: string;
  statusCode: number | null;
  durationMs: number | null;
  requestBodySize: number | null;
  responseBodySize: number | null;
  channel: string | null;
  error: string | null;
}

interface Props {
  events: Event[];
  onSelect: (evt: Event) => void;
}

function parseNetworkEvent(evt: Event): NetworkEvent | null {
  try {
    const p = JSON.parse(evt.payload) as Record<string, unknown>;
    if (p.type !== "http.request") return null;
    return {
      id: evt.id,
      created_at: evt.created_at,
      method: (p.method as string) ?? "?",
      url: (p.url as string) ?? "",
      statusCode: typeof p.statusCode === "number" ? p.statusCode : null,
      durationMs: typeof p.durationMs === "number" ? p.durationMs : null,
      requestBodySize: typeof p.requestBodySize === "number" ? p.requestBodySize : null,
      responseBodySize: typeof p.responseBodySize === "number" ? p.responseBodySize : null,
      channel: (p.channel as string | null) ?? null,
      error: (p.error as string | null) ?? null,
    };
  } catch {
    return null;
  }
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatBytes(n: number | null) {
  if (n === null) return "—";
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

// ── Method badge ──────────────────────────────────────────────────────────────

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

// ── Status code badge ─────────────────────────────────────────────────────────

function statusClass(code: number | null) {
  if (code === null) return "bg-muted text-muted-foreground border-border";
  if (code < 300) return "bg-green-500/15 text-green-400 border-green-500/30";
  if (code < 400) return "bg-blue-500/15 text-blue-400 border-blue-500/30";
  if (code < 500) return "bg-yellow-500/15 text-yellow-400 border-yellow-500/30";
  return "bg-red-500/15 text-red-400 border-red-500/30";
}

// ── Duration coloring ─────────────────────────────────────────────────────────

function durationClass(ms: number | null) {
  if (ms === null) return "text-muted-foreground";
  if (ms < 300)  return "text-green-400";
  if (ms < 1000) return "text-yellow-400";
  return "text-red-400";
}

// ── URL display ───────────────────────────────────────────────────────────────

function UrlCell({ url }: { url: string }) {
  let host = url;
  let path = "";
  try {
    const u = new URL(url);
    host = u.hostname;
    path = u.pathname;
  } catch { /* not parseable, show as-is */ }

  return (
    <span className="font-mono text-xs">
      <span className="text-foreground">{host}</span>
      <span className="text-muted-foreground">{path}</span>
    </span>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function NetworkTable({ events, onSelect }: Props) {
  const rows = events
    .map((evt) => ({ evt, net: parseNetworkEvent(evt) }))
    .filter((r): r is { evt: Event; net: NetworkEvent } => r.net !== null);

  if (rows.length === 0) {
    return (
      <div className="flex items-center justify-center mt-16 text-muted-foreground text-sm">
        No network requests recorded yet.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border hover:bg-transparent">
          <TableHead className="text-muted-foreground font-medium w-24">Time</TableHead>
          <TableHead className="text-muted-foreground font-medium w-16">Method</TableHead>
          <TableHead className="text-muted-foreground font-medium">URL</TableHead>
          <TableHead className="text-muted-foreground font-medium w-16 text-center">Status</TableHead>
          <TableHead className="text-muted-foreground font-medium w-20 text-right">Duration</TableHead>
          <TableHead className="text-muted-foreground font-medium w-24 text-right">↑ / ↓</TableHead>
          <TableHead className="text-muted-foreground font-medium w-24">Channel</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ evt, net }) => (
          <TableRow
            key={net.id}
            className="border-border cursor-pointer hover:bg-muted/50 transition-colors font-mono text-xs"
            onClick={() => onSelect(evt)}
          >
            <TableCell className="text-muted-foreground whitespace-nowrap">
              {formatTime(net.created_at)}
            </TableCell>
            <TableCell>
              <Badge
                variant="outline"
                className={`text-[10px] font-bold ${methodClass(net.method)}`}
              >
                {net.method}
              </Badge>
            </TableCell>
            <TableCell className="max-w-xs">
              <div className="flex items-center gap-2 min-w-0">
                <UrlCell url={net.url} />
                {net.error && (
                  <span className="text-destructive text-[10px] shrink-0">{net.error}</span>
                )}
              </div>
            </TableCell>
            <TableCell className="text-center">
              {net.statusCode !== null ? (
                <Badge
                  variant="outline"
                  className={`text-[10px] font-bold ${statusClass(net.statusCode)}`}
                >
                  {net.statusCode}
                </Badge>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </TableCell>
            <TableCell className={`text-right font-semibold ${durationClass(net.durationMs)}`}>
              {net.durationMs !== null ? `${net.durationMs} ms` : "—"}
            </TableCell>
            <TableCell className="text-right text-muted-foreground whitespace-nowrap">
              {formatBytes(net.requestBodySize)} / {formatBytes(net.responseBodySize)}
            </TableCell>
            <TableCell className="text-muted-foreground">
              {net.channel ?? "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
