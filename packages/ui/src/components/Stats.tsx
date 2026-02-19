import React from "react";
import type { Stats } from "../api.js";
import { Separator } from "@/components/ui/separator";

interface Props {
  stats: Stats;
}

export function StatsBar({ stats }: Props) {
  const errorRate =
    stats.total > 0
      ? ((stats.errors / stats.total) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="flex items-center gap-1">
      <Stat label="Total events" value={stats.total.toLocaleString()} />
      <Separator orientation="vertical" className="h-8 mx-1" />
      <Stat
        label="Errors"
        value={`${stats.errors.toLocaleString()} (${errorRate}%)`}
        valueClass={stats.errors > 0 ? "text-destructive" : "text-green-400"}
      />
      <Separator orientation="vertical" className="h-8 mx-1" />
      <Stat
        label="p95 latency"
        value={stats.p95LatencyMs !== null ? `${stats.p95LatencyMs.toFixed(0)} ms` : "—"}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="flex flex-col px-3">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className={`text-sm font-bold ${valueClass ?? "text-foreground"}`}>{value}</span>
    </div>
  );
}
