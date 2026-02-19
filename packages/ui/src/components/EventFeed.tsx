import React from "react";
import type { Event } from "../api.js";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Props {
  events: Event[];
  onSelect: (evt: Event) => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const TYPE_CLASS: Record<string, string> = {
  "webhook.error":       "bg-red-500/15 text-red-400 border-red-500/30",
  "session.stuck":       "bg-orange-500/15 text-orange-400 border-orange-500/30",
  "message.processed":   "bg-blue-500/15 text-blue-400 border-blue-500/30",
  "model.usage":         "bg-violet-500/15 text-violet-400 border-violet-500/30",
  "message.queued":      "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  "run.attempt":         "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  "diagnostic.heartbeat":"bg-muted text-muted-foreground border-border",
};

function typeClass(type: string) {
  return TYPE_CLASS[type] ?? "bg-muted text-muted-foreground border-border";
}

export function EventFeed({ events, onSelect }: Props) {
  if (events.length === 0) {
    return (
      <div className="flex items-center justify-center mt-16 text-muted-foreground text-sm">
        No events yet. Waiting for data…
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-0.5">
        {events.map((evt) => (
          <div
            key={evt.id}
            onClick={() => onSelect(evt)}
            className="flex items-center gap-3 px-3 py-2 rounded-md text-xs cursor-pointer hover:bg-muted/50 transition-colors border border-transparent hover:border-border"
          >
            <span className="font-mono text-muted-foreground w-18 shrink-0">
              {formatTime(evt.created_at)}
            </span>
            <Badge
              variant="outline"
              className={`text-[11px] font-semibold shrink-0 ${typeClass(evt.type)}`}
            >
              {evt.type}
            </Badge>
            {evt.channel && (
              <span className="text-muted-foreground">{evt.channel}</span>
            )}
            {evt.outcome && (
              <span
                className={`font-semibold ${
                  evt.outcome === "error" ? "text-destructive" : "text-green-400"
                }`}
              >
                {evt.outcome}
              </span>
            )}
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
