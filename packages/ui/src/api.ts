export interface Issue {
  id: number;
  fingerprint: string;
  type: string;
  message: string;
  channel: string | null;
  count: number;
  first_seen: number;
  last_seen: number;
}

export interface Event {
  id: number;
  type: string;
  channel: string | null;
  session_key: string | null;
  outcome: string | null;
  payload: string;
  created_at: number;
}

export interface Stats {
  total: number;
  errors: number;
  last24h: Array<{ type: string; count: number }>;
  p95LatencyMs: number | null;
}

export async function fetchIssues(limit = 50): Promise<Issue[]> {
  const res = await fetch(`/api/issues?limit=${limit}`);
  if (!res.ok) throw new Error(`issues: ${res.status}`);
  return res.json();
}

export async function fetchEvents(limit = 100, type?: string): Promise<Event[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (type) params.set("type", type);
  const res = await fetch(`/api/events?${params}`);
  if (!res.ok) throw new Error(`events: ${res.status}`);
  return res.json();
}

export async function fetchStats(): Promise<Stats> {
  const res = await fetch("/api/stats");
  if (!res.ok) throw new Error(`stats: ${res.status}`);
  return res.json();
}

export interface ToolCall {
  id: number;
  session_key: string | null;
  payload: string;
  created_at: number;
}

export interface ToolStat {
  tool_name: string;
  calls: number;
  success_count: number;
  avg_duration_ms: number;
}

export interface ModelUsage {
  model: string;
  calls: number;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: number;
}

export interface UsageStats {
  models: ModelUsage[];
  totals: { calls: number; input_tokens: number; output_tokens: number; estimated_cost_usd: number };
  tools: { total_calls: number; top_tools: ToolStat[] };
}

export interface PromptRow {
  id: number;
  session_key: string | null;
  payload: string;
  created_at: number;
  tool_count: number;
}

export async function fetchUsage(): Promise<UsageStats> {
  const res = await fetch("/api/usage");
  if (!res.ok) throw new Error(`usage: ${res.status}`);
  return res.json();
}

export async function fetchPrompts(limit = 50): Promise<PromptRow[]> {
  const res = await fetch(`/api/prompts?limit=${limit}`);
  if (!res.ok) throw new Error(`prompts: ${res.status}`);
  return res.json();
}

export async function fetchToolCalls(sessionKey: string): Promise<ToolCall[]> {
  const params = new URLSearchParams({ type: "tool.call", session: sessionKey, limit: "50" });
  const res = await fetch(`/api/events?${params}`);
  if (!res.ok) throw new Error(`tool calls: ${res.status}`);
  return res.json();
}

export interface HeartbeatStatus {
  source: string;
  last_seen: number;
  uptime: number | null;
  active_sessions: number | null;
  memory_mb: number | null;
  interval_sec: number;
  total_pings: number;
  age_sec: number;
  status: "up" | "degraded" | "down";
}

export interface CronStatus {
  job_name: string;
  schedule: string | null;
  last_run: number;
  last_outcome: string;
  total_runs: number;
  success_count: number;
  avg_duration_ms: number | null;
  next_run_at: number | null;
  success_rate: number;
  status: "ok" | "missed" | "failing" | "degraded";
}

export interface MonitorData {
  heartbeats: HeartbeatStatus[];
  crons: CronStatus[];
}

export async function fetchMonitors(): Promise<MonitorData> {
  const res = await fetch("/api/monitors");
  if (!res.ok) throw new Error(`monitors: ${res.status}`);
  return res.json();
}

export async function fetchHeartbeatHistory(source: string, limit = 50): Promise<Event[]> {
  const params = new URLSearchParams({ type: "diagnostic.heartbeat", source, limit: String(limit) });
  const res = await fetch(`/api/events?${params}`);
  if (!res.ok) throw new Error(`heartbeat history: ${res.status}`);
  return res.json();
}

export interface UptimeEvent {
  created_at: number;
  status: "ok" | "error";
  // heartbeat fields
  memory_mb?: number | null;
  active_sessions?: number | null;
  // cron fields
  outcome?: string;
  duration_ms?: number | null;
  error?: string | null;
}

export interface UptimeData {
  heartbeats: { source: string; events: UptimeEvent[] }[];
  crons: { job_name: string; events: UptimeEvent[] }[];
}

export async function fetchUptime(limit = 30): Promise<UptimeData> {
  const res = await fetch(`/api/uptime?limit=${limit}`);
  if (!res.ok) throw new Error(`uptime: ${res.status}`);
  return res.json();
}

export async function fetchCronHistory(job: string, limit = 50): Promise<Event[]> {
  const params = new URLSearchParams({ type: "cron.run", job, limit: String(limit) });
  const res = await fetch(`/api/events?${params}`);
  if (!res.ok) throw new Error(`cron history: ${res.status}`);
  return res.json();
}
