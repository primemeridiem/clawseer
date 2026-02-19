import React, { useState } from "react";
import type { UptimeEvent } from "../api.js";

function relativeTime(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60)   return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

function barColor(evt: UptimeEvent): string {
  return evt.status === "ok" ? "bg-[#26a641]" : "bg-red-600";
}

function tooltipContent(evt: UptimeEvent): React.ReactNode {
  const time = relativeTime(evt.created_at);
  if (evt.outcome !== undefined) {
    // cron
    return (
      <>
        <p className="text-[11px] font-semibold text-foreground">{time}</p>
        <p className={`text-[11px] mt-0.5 ${evt.status === "ok" ? "text-green-400" : "text-red-400"}`}>
          {evt.outcome}
        </p>
        {evt.duration_ms != null && (
          <p className="text-[11px] text-muted-foreground">{evt.duration_ms}ms</p>
        )}
        {evt.error && (
          <p className="text-[11px] text-red-400 mt-0.5 truncate">{evt.error}</p>
        )}
      </>
    );
  }
  // heartbeat
  return (
    <>
      <p className="text-[11px] font-semibold text-foreground">{time}</p>
      {evt.memory_mb != null && (
        <p className="text-[11px] text-muted-foreground">{evt.memory_mb} MB</p>
      )}
      {evt.active_sessions != null && (
        <p className="text-[11px] text-muted-foreground">{evt.active_sessions} sessions</p>
      )}
    </>
  );
}

interface Props {
  name: string;
  events: UptimeEvent[];
  onClick?: () => void;
}

export function UptimeBar({ name, events, onClick }: Props) {
  const [hovered, setHovered] = useState<{ evt: UptimeEvent; x: number; y: number } | null>(null);

  const lastStatus = events.at(-1)?.status;
  const overallOk = events.length === 0 ? null : lastStatus === "ok";
  const errorCount = events.filter((e) => e.status === "error").length;

  return (
    <div
      className={`flex flex-col gap-2 ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick}
    >
      {/* Name + status */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground truncate">{name}</span>
        <span className={`text-[10px] shrink-0 font-medium ${
          overallOk === null  ? "text-muted-foreground" :
          overallOk           ? "text-green-400"        : "text-red-400"
        }`}>
          {overallOk === null ? "no data" : overallOk ? "operational" : "incident"}
        </span>
      </div>

      {/* Event bars */}
      <div
        className="relative flex gap-[2px] items-stretch h-8"
        onMouseLeave={() => setHovered(null)}
      >
        {events.length === 0 ? (
          <div className="flex-1 rounded-sm bg-white/5 flex items-center justify-center">
            <span className="text-[9px] text-muted-foreground/50">no events</span>
          </div>
        ) : (
          events.map((evt, i) => (
            <div
              key={i}
              className={`flex-1 rounded-[2px] ${barColor(evt)} hover:brightness-125 transition-all`}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const parent = e.currentTarget.closest(".relative")!.getBoundingClientRect();
                setHovered({
                  evt,
                  x: rect.left - parent.left + rect.width / 2,
                  y: rect.top - parent.top,
                });
              }}
            />
          ))
        )}

        {/* Tooltip */}
        {hovered && (
          <div
            className="absolute z-50 pointer-events-none bg-popover border border-border rounded-lg shadow-lg px-3 py-2 min-w-[130px]"
            style={{ left: hovered.x, top: hovered.y - 8, transform: "translate(-50%, -100%)" }}
          >
            {tooltipContent(hovered.evt)}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex justify-between text-[9px] text-muted-foreground/50">
        <span>{events.length} events</span>
        {errorCount > 0 && (
          <span className="text-red-400/70">{errorCount} error{errorCount !== 1 ? "s" : ""}</span>
        )}
      </div>
    </div>
  );
}
