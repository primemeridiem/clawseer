import React, { useEffect, useState, useCallback } from "react";
import { fetchIssues, fetchEvents, fetchStats, fetchUsage, fetchPrompts, fetchMonitors, fetchUptime } from "./api.js";
import type { Issue, Event, Stats, UsageStats, PromptRow, MonitorData, UptimeData } from "./api.js";
import { IssueList } from "./components/IssueList.js";
import { EventFeed } from "./components/EventFeed.js";
import { NetworkTable } from "./components/NetworkTable.js";
import { UsageTab } from "./components/UsageTab.js";
import { MonitorsTab } from "./components/MonitorsTab.js";
import { StatsBar } from "./components/Stats.js";
import { DetailPanel } from "./components/DetailPanel.js";
import type { Selected } from "./components/DetailPanel.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function App() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [networkEvents, setNetworkEvents] = useState<Event[]>([]);
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [monitors, setMonitors] = useState<MonitorData | null>(null);
  const [uptime, setUptime] = useState<UptimeData | null>(null);
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<Selected | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [i, e, n, u, pr, s, m, up] = await Promise.all([
        fetchIssues(),
        fetchEvents(),
        fetchEvents(200, "http.request"),
        fetchUsage(),
        fetchPrompts(100),
        fetchStats(),
        fetchMonitors(),
        fetchUptime(30),
      ]);
      setIssues(i);
      setEvents(e);
      setNetworkEvents(n);
      setUsage(u);
      setPrompts(pr);
      setStats(s);
      setMonitors(m);
      setUptime(up);
      setServerOk(true);
    } catch (err) {
      console.error("refresh failed", err);
      setServerOk(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [refresh]);

  return (
    <div className="dark min-h-screen bg-background text-foreground font-sans flex flex-col">
      {/* Header */}
      <header className="border-b border-border px-6 py-4 flex items-center gap-6 shrink-0">
        <h1 className="text-xl font-bold tracking-tight text-pink-400">clawseer</h1>
        {stats && <StatsBar stats={stats} />}
        <div className="ml-auto flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            {serverOk === true && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            )}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${
              serverOk === null ? "bg-muted-foreground" :
              serverOk          ? "bg-green-500"        : "bg-red-500"
            }`} />
          </span>
          <span className={`text-[10px] uppercase tracking-widest font-mono ${
            serverOk === null ? "text-muted-foreground" :
            serverOk          ? "text-green-400"        : "text-red-400"
          }`}>
            {serverOk === null ? "connecting" : serverOk ? "live" : "offline"}
          </span>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <Tabs defaultValue="monitors" className="flex-1 flex flex-col">
          <div className="border-b border-border px-4">
            <TabsList variant="line" className="h-11 w-full justify-start">
              <TabsTrigger value="monitors">
                Monitors
                {monitors && (
                  <span className={`ml-1.5 text-[11px] ${
                    monitors.heartbeats.some(h => h.status === "down") || monitors.crons.some(c => c.status === "failing")
                      ? "text-red-400"
                      : monitors.heartbeats.some(h => h.status === "degraded") || monitors.crons.some(c => c.status !== "ok")
                      ? "text-yellow-400"
                      : "text-green-400"
                  }`}>
                    {monitors.heartbeats.length + monitors.crons.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="usage">Usage</TabsTrigger>
              <TabsTrigger value="network">
                Network
                <span className="ml-1.5 text-[11px] text-muted-foreground/70">{networkEvents.length}</span>
              </TabsTrigger>
              <TabsTrigger value="issues">
                Issues
                <span className="ml-1.5 text-[11px] text-muted-foreground/70">{issues.length}</span>
              </TabsTrigger>
              <TabsTrigger value="events">
                Events
                <span className="ml-1.5 text-[11px] text-muted-foreground/70">{events.length}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="monitors" className="flex-1 overflow-auto p-6 mt-0">
            <MonitorsTab
              monitors={monitors}
              uptime={uptime}
              onSelectSource={(source) => setSelected({ kind: "heartbeat", source })}
              onSelectJob={(jobName) => setSelected({ kind: "cron", jobName })}
            />
          </TabsContent>

          <TabsContent value="network" className="flex-1 overflow-auto p-6 mt-0">
            <NetworkTable
              events={networkEvents}
              onSelect={(evt) => setSelected({ kind: "event", data: evt })}
            />
          </TabsContent>

          <TabsContent value="issues" className="flex-1 overflow-auto p-6 mt-0">
            <IssueList
              issues={issues}
              onSelect={(issue) => setSelected({ kind: "issue", data: issue })}
            />
          </TabsContent>

          <TabsContent value="events" className="flex-1 overflow-auto p-6 mt-0">
            <EventFeed
              events={events}
              onSelect={(evt) => setSelected({ kind: "event", data: evt })}
            />
          </TabsContent>

          <TabsContent value="usage" className="flex-1 overflow-auto p-6 mt-0">
            <UsageTab
              usage={usage}
              prompts={prompts}
              onSelectPrompt={(evt) => setSelected({ kind: "event", data: evt })}
            />
          </TabsContent>
        </Tabs>
      </div>

      <DetailPanel selected={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
