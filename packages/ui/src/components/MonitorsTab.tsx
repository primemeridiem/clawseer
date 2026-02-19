import React from "react";
import type { HeartbeatStatus, CronStatus, MonitorData, UptimeData } from "../api.js";
import { Badge } from "@/components/ui/badge";
import { UptimeBar } from "./UptimeBar.js";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtAge(sec: number): string {
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  return `${Math.floor(sec / 3600)}h ago`;
}

function fmtUptime(sec: number | null): string {
  if (sec === null) return "—";
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86400)}d`;
}

function fmtDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function fmtTime(ts: number | null): string {
  if (ts === null) return "—";
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

// ── Heartbeat status badge ────────────────────────────────────────────────────

const HEARTBEAT_BADGE: Record<HeartbeatStatus["status"], string> = {
  up:       "bg-green-500/15 text-green-400 border-green-500/30",
  degraded: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  down:     "bg-red-500/15 text-red-400 border-red-500/30",
};

// ── Cron status badge ─────────────────────────────────────────────────────────

const CRON_BADGE: Record<CronStatus["status"], string> = {
  ok:       "bg-green-500/15 text-green-400 border-green-500/30",
  degraded: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  failing:  "bg-red-500/15 text-red-400 border-red-500/30",
  missed:   "bg-orange-500/15 text-orange-400 border-orange-500/30",
};

// ── Heartbeat card ────────────────────────────────────────────────────────────

function HeartbeatCard({ hb, onClick }: { hb: HeartbeatStatus; onClick: () => void }) {
  return (
    <div
      className="bg-muted/30 border border-border rounded-lg p-4 flex flex-col gap-3 cursor-pointer hover:bg-muted/50 hover:border-pink-500/30 transition-colors"
      onClick={onClick}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-sm font-semibold text-foreground truncate">
          {hb.source}
        </span>
        <Badge variant="outline" className={`text-[10px] font-bold shrink-0 ${HEARTBEAT_BADGE[hb.status]}`}>
          {hb.status}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        <div className="text-muted-foreground">Last ping</div>
        <div className="text-foreground font-mono text-right">{fmtAge(hb.age_sec)}</div>

        <div className="text-muted-foreground">Uptime</div>
        <div className="text-foreground font-mono text-right">{fmtUptime(hb.uptime)}</div>

        <div className="text-muted-foreground">Sessions</div>
        <div className="text-foreground font-mono text-right">
          {hb.active_sessions !== null ? hb.active_sessions : "—"}
        </div>

        <div className="text-muted-foreground">Memory</div>
        <div className="text-foreground font-mono text-right">
          {hb.memory_mb !== null ? `${hb.memory_mb} MB` : "—"}
        </div>

        <div className="text-muted-foreground">Interval</div>
        <div className="text-foreground font-mono text-right">{hb.interval_sec}s</div>

        <div className="text-muted-foreground">Total pings</div>
        <div className="text-foreground font-mono text-right">{hb.total_pings}</div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  monitors: MonitorData | null;
  uptime: UptimeData | null;
  onSelectSource: (source: string) => void;
  onSelectJob: (jobName: string) => void;
}

export function MonitorsTab({ monitors, uptime, onSelectSource, onSelectJob }: Props) {
  if (!monitors) {
    return (
      <div className="text-sm text-muted-foreground py-16 text-center">
        Loading monitor data…
      </div>
    );
  }

  const { heartbeats, crons } = monitors;

  return (
    <div className="flex flex-col gap-8">

      {/* ── Heartbeats ────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
          Heartbeats
          <span className="ml-2 normal-case text-muted-foreground/60">live process health</span>
        </p>

        {heartbeats.length === 0 ? (
          <div className="text-sm text-muted-foreground py-8 text-center">
            No heartbeat events yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {heartbeats.map((hb) => (
              <HeartbeatCard key={hb.source} hb={hb} onClick={() => onSelectSource(hb.source)} />
            ))}
          </div>
        )}
      </section>

      {/* ── Cron jobs ─────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
          Cron jobs
          <span className="ml-2 normal-case text-muted-foreground/60">scheduled task history</span>
        </p>

        {crons.length === 0 ? (
          <div className="text-sm text-muted-foreground py-8 text-center">
            No cron events yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground font-medium">Job</TableHead>
                <TableHead className="text-muted-foreground font-medium">Schedule</TableHead>
                <TableHead className="text-muted-foreground font-medium text-center">Status</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Runs</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Success rate</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Avg duration</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Last run</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Next run</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {crons.map((cron) => (
                <TableRow
                  key={cron.job_name}
                  className="border-border hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => onSelectJob(cron.job_name)}
                >
                  <TableCell className="font-mono text-sm font-semibold text-foreground">
                    {cron.job_name}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {cron.schedule ?? "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className={`text-[10px] font-bold ${CRON_BADGE[cron.status]}`}>
                      {cron.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-sm">{cron.total_runs}</TableCell>
                  <TableCell className={`text-right text-sm font-mono ${
                    cron.success_rate >= 90 ? "text-green-400"
                    : cron.success_rate >= 70 ? "text-yellow-400"
                    : "text-destructive"
                  }`}>
                    {cron.success_rate}%
                  </TableCell>
                  <TableCell className="text-right text-sm font-mono text-muted-foreground">
                    {fmtDuration(cron.avg_duration_ms)}
                  </TableCell>
                  <TableCell className="text-right text-xs font-mono text-muted-foreground">
                    {fmtTime(cron.last_run)}
                  </TableCell>
                  <TableCell className="text-right text-xs font-mono text-muted-foreground">
                    {cron.next_run_at ? fmtTime(cron.next_run_at) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      {/* ── Uptime history ────────────────────────────────────────────────── */}
      {uptime && (uptime.heartbeats.length > 0 || uptime.crons.length > 0) && (
        <section className="flex flex-col gap-5">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
            Uptime history
            <span className="ml-2 normal-case text-muted-foreground/60">last 30 events</span>
          </p>

          {uptime.heartbeats.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground/50">Heartbeats</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {uptime.heartbeats.map((row) => (
                  <div key={row.source} className="bg-muted/20 border border-border rounded-lg p-3">
                    <UptimeBar
                      name={row.source}
                      events={row.events}
                      onClick={() => onSelectSource(row.source)}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {uptime.crons.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground/50">Cron jobs</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {uptime.crons.map((row) => (
                  <div key={row.job_name} className="bg-muted/20 border border-border rounded-lg p-3">
                    <UptimeBar
                      name={row.job_name}
                      events={row.events}
                      onClick={() => onSelectJob(row.job_name)}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

    </div>
  );
}
