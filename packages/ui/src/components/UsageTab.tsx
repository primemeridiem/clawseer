import React from "react";
import type { UsageStats, PromptRow, Event, ToolStat } from "../api.js";
import { Badge } from "@/components/ui/badge";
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

function fmtTokens(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtCost(usd: number) {
  if (usd === 0) return "—";
  if (usd < 0.001) return `<$0.001`;
  return `$${usd.toFixed(4)}`;
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function statusClass(code: number | null) {
  if (code === null) return "bg-muted text-muted-foreground border-border";
  if (code < 300) return "bg-green-500/15 text-green-400 border-green-500/30";
  if (code < 500) return "bg-yellow-500/15 text-yellow-400 border-yellow-500/30";
  return "bg-red-500/15 text-red-400 border-red-500/30";
}

// ── Parse a prompt row payload into structured fields ─────────────────────────

interface ParsedPrompt {
  model: string;
  url: string;
  statusCode: number | null;
  durationMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  promptPreview: string;
  completionPreview: string;
}

function parsePromptRow(raw: string): ParsedPrompt {
  let p: Record<string, unknown> = {};
  try { p = JSON.parse(raw); } catch { /* keep empty */ }

  const req = p.requestBody as Record<string, unknown> | null | undefined;
  const res = p.responseBody as Record<string, unknown> | null | undefined;

  // Model from request body, else guess from URL
  const url = (p.url as string) ?? "";
  let model = (req?.model as string) ?? "";
  if (!model) {
    if (url.includes("anthropic")) model = "claude";
    else if (url.includes("openai")) model = "gpt";
  }

  // Extract first user message as prompt preview
  let promptPreview = "";
  const messages = req?.messages as Array<{ role: string; content: unknown }> | undefined;
  if (Array.isArray(messages)) {
    const userMsg = messages.find((m) => m.role === "user");
    if (userMsg) {
      const c = userMsg.content;
      promptPreview = typeof c === "string" ? c : JSON.stringify(c);
    }
  }

  // Extract completion preview
  let completionPreview = "";
  // Anthropic: content[0].text
  const anthropicText = (res?.content as Array<{ type: string; text?: string }> | undefined)?.[0]?.text;
  if (anthropicText) completionPreview = anthropicText;
  // OpenAI: choices[0].message.content
  const openaiText = (res?.choices as Array<{ message?: { content?: string } }> | undefined)?.[0]?.message?.content;
  if (!completionPreview && openaiText) completionPreview = openaiText;

  // Token counts: try responseBody.usage first, then requestBody fallback
  const usage = res?.usage as Record<string, number> | undefined;
  const inputTokens =
    (usage?.input_tokens ?? usage?.prompt_tokens ?? null) as number | null;
  const outputTokens =
    (usage?.output_tokens ?? usage?.completion_tokens ?? null) as number | null;

  return {
    model,
    url,
    statusCode: (p.statusCode as number | null) ?? null,
    durationMs: (p.durationMs as number | null) ?? null,
    inputTokens,
    outputTokens,
    promptPreview: promptPreview.slice(0, 120),
    completionPreview: completionPreview.slice(0, 120),
  };
}

// ── Summary card ──────────────────────────────────────────────────────────────

function SummaryCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-muted/30 border border-border rounded-lg px-5 py-4 flex flex-col gap-1">
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className="text-2xl font-bold text-foreground">{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  );
}

// ── Tool stats table ──────────────────────────────────────────────────────────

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

function ToolStatsTable({ tools, total }: { tools: ToolStat[]; total: number }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="border-border hover:bg-transparent">
          <TableHead className="text-muted-foreground font-medium">Tool</TableHead>
          <TableHead className="text-muted-foreground font-medium text-right">Calls</TableHead>
          <TableHead className="text-muted-foreground font-medium text-right">Success rate</TableHead>
          <TableHead className="text-muted-foreground font-medium text-right">Avg duration</TableHead>
          <TableHead className="text-muted-foreground font-medium text-right">Share</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tools.map((t) => {
          const rate = t.calls > 0 ? (t.success_count / t.calls) * 100 : 0;
          const share = total > 0 ? (t.calls / total) * 100 : 0;
          return (
            <TableRow key={t.tool_name} className="border-border hover:bg-muted/30">
              <TableCell className={`font-mono text-sm font-semibold ${TOOL_COLOR[t.tool_name] ?? "text-foreground"}`}>
                {t.tool_name}
              </TableCell>
              <TableCell className="text-right text-sm">{t.calls}</TableCell>
              <TableCell className={`text-right text-sm font-mono ${rate >= 90 ? "text-green-400" : rate >= 70 ? "text-yellow-400" : "text-destructive"}`}>
                {rate.toFixed(0)}%
              </TableCell>
              <TableCell className="text-right text-sm font-mono text-muted-foreground">
                {t.avg_duration_ms ? `${t.avg_duration_ms}ms` : "—"}
              </TableCell>
              <TableCell className="text-right text-xs text-muted-foreground">
                <div className="flex items-center justify-end gap-2">
                  <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-pink-400/60 rounded-full" style={{ width: `${share}%` }} />
                  </div>
                  {share.toFixed(0)}%
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  usage: UsageStats | null;
  prompts: PromptRow[];
  onSelectPrompt: (evt: Event) => void;
}

export function UsageTab({ usage, prompts, onSelectPrompt }: Props) {
  const t = usage?.totals;

  return (
    <div className="flex flex-col gap-8">

      {/* ── Summary cards ─────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Token usage</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SummaryCard
            label="LLM calls"
            value={String(t?.calls ?? 0)}
          />
          <SummaryCard
            label="Input tokens"
            value={fmtTokens(t?.input_tokens ?? 0)}
          />
          <SummaryCard
            label="Output tokens"
            value={fmtTokens(t?.output_tokens ?? 0)}
          />
          <SummaryCard
            label="Est. cost"
            value={fmtCost(t?.estimated_cost_usd ?? 0)}
            sub="based on public pricing"
          />
        </div>
      </section>

      {/* ── Per-model breakdown ────────────────────────────────────────────── */}
      {usage && usage.models.length > 0 && (
        <section className="flex flex-col gap-3">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">Per model</p>
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground font-medium">Model</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Calls</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Input</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Output</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">In/Out ratio</TableHead>
                <TableHead className="text-muted-foreground font-medium text-right">Est. cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usage.models.map((m) => (
                <TableRow key={m.model} className="border-border hover:bg-muted/30">
                  <TableCell>
                    <span className="font-mono text-sm text-foreground">{m.model}</span>
                  </TableCell>
                  <TableCell className="text-right text-sm">{m.calls}</TableCell>
                  <TableCell className="text-right text-sm text-blue-400 font-mono">
                    {fmtTokens(m.input_tokens)}
                  </TableCell>
                  <TableCell className="text-right text-sm text-violet-400 font-mono">
                    {fmtTokens(m.output_tokens)}
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground font-mono">
                    {m.output_tokens > 0
                      ? `${(m.input_tokens / m.output_tokens).toFixed(1)}:1`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right text-sm text-pink-400 font-mono">
                    {fmtCost(m.estimated_cost_usd)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      <Separator />

      {/* ── Prompt log ────────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
          Prompt log
          <span className="ml-2 normal-case text-muted-foreground/60">click row to see full prompt &amp; response</span>
        </p>

        {prompts.length === 0 ? (
          <div className="text-sm text-muted-foreground py-8 text-center">
            No LLM calls recorded yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground font-medium w-24">Time</TableHead>
                <TableHead className="text-muted-foreground font-medium w-32">Model</TableHead>
                <TableHead className="text-muted-foreground font-medium w-14 text-center">Status</TableHead>
                <TableHead className="text-muted-foreground font-medium w-20 text-right">In</TableHead>
                <TableHead className="text-muted-foreground font-medium w-20 text-right">Out</TableHead>
                <TableHead className="text-muted-foreground font-medium w-20 text-right">Time</TableHead>
                <TableHead className="text-muted-foreground font-medium w-16 text-center">Tools</TableHead>
                <TableHead className="text-muted-foreground font-medium">Prompt → Completion</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {prompts.map((row) => {
                const p = parsePromptRow(row.payload);
                return (
                  <TableRow
                    key={row.id}
                    className="border-border cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() =>
                      onSelectPrompt({
                        id: row.id,
                        type: "http.request",
                        channel: null,
                        session_key: null,
                        outcome: null,
                        payload: row.payload,
                        created_at: row.created_at,
                      })
                    }
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {formatTime(row.created_at)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-foreground">
                      {p.model || "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      {p.statusCode !== null ? (
                        <Badge variant="outline" className={`text-[10px] font-bold ${statusClass(p.statusCode)}`}>
                          {p.statusCode}
                        </Badge>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-blue-400">
                      {p.inputTokens !== null ? fmtTokens(p.inputTokens) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-violet-400">
                      {p.outputTokens !== null ? fmtTokens(p.outputTokens) : "—"}
                    </TableCell>
                    <TableCell className={`text-right font-mono text-xs ${
                      p.durationMs === null ? "text-muted-foreground"
                        : p.durationMs < 1000 ? "text-green-400"
                        : p.durationMs < 3000 ? "text-yellow-400"
                        : "text-destructive"
                    }`}>
                      {p.durationMs !== null ? `${p.durationMs}ms` : "—"}
                    </TableCell>
                    <TableCell className="text-center">
                      {row.tool_count > 0 ? (
                        <Badge variant="outline" className="text-[10px] font-bold bg-pink-500/10 text-pink-400 border-pink-500/30">
                          {row.tool_count}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-sm">
                      <div className="flex flex-col gap-0.5">
                        {p.promptPreview && (
                          <span className="text-xs text-foreground truncate" title={p.promptPreview}>
                            ↑ {p.promptPreview}
                          </span>
                        )}
                        {p.completionPreview && (
                          <span className="text-xs text-muted-foreground truncate" title={p.completionPreview}>
                            ↓ {p.completionPreview}
                          </span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
