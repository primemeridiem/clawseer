import { Elysia, t } from "elysia";
import db from "../db.js";

const PRICING: Record<string, { input: number; output: number }> = {
  "claude-3-5-sonnet": { input: 0.003,   output: 0.015   },
  "claude-3-haiku":    { input: 0.00025, output: 0.00125 },
  "gpt-4o":            { input: 0.005,   output: 0.015   },
};

function estimateCost(model: string, inputTokens: number, outputTokens: number) {
  const p = PRICING[model];
  if (!p) return 0;
  return (inputTokens / 1000) * p.input + (outputTokens / 1000) * p.output;
}

export const usageRoute = new Elysia()
  // ── Token stats by model ─────────────────────────────────────────────────
  .get("/usage", () => {
    const rows = db.query<
      { model: string; calls: number; input_tokens: number; output_tokens: number; cost_usd: number },
      []
    >(`
      SELECT
        json_extract(payload, '$.model')                          AS model,
        COUNT(*)                                                   AS calls,
        COALESCE(SUM(json_extract(payload, '$.inputTokens')),  0) AS input_tokens,
        COALESCE(SUM(json_extract(payload, '$.outputTokens')), 0) AS output_tokens,
        COALESCE(SUM(json_extract(payload, '$.costUsd')),      0) AS cost_usd
      FROM events
      WHERE type = 'model.usage'
      GROUP BY model
      ORDER BY input_tokens DESC
    `).all();

    const models = rows.map((r) => ({
      ...r,
      estimated_cost_usd: +(r.cost_usd > 0
        ? r.cost_usd
        : estimateCost(r.model, r.input_tokens, r.output_tokens)
      ).toFixed(6),
    }));

    const totals = models.reduce(
      (acc, r) => ({
        calls: acc.calls + r.calls,
        input_tokens: acc.input_tokens + r.input_tokens,
        output_tokens: acc.output_tokens + r.output_tokens,
        estimated_cost_usd: acc.estimated_cost_usd + r.estimated_cost_usd,
      }),
      { calls: 0, input_tokens: 0, output_tokens: 0, estimated_cost_usd: 0 }
    );

    // ── Tool stats ───────────────────────────────────────────────────────────
    const toolRows = db.query<
      { tool_name: string; calls: number; success_count: number; avg_duration_ms: number },
      []
    >(`
      SELECT
        json_extract(payload, '$.toolName')                              AS tool_name,
        COUNT(*)                                                          AS calls,
        SUM(CASE WHEN json_extract(payload, '$.success') = 1 THEN 1 ELSE 0 END) AS success_count,
        ROUND(AVG(json_extract(payload, '$.durationMs')), 0)             AS avg_duration_ms
      FROM events
      WHERE type = 'tool.call'
      GROUP BY tool_name
      ORDER BY calls DESC
    `).all();

    const totalToolCalls = toolRows.reduce((s, r) => s + r.calls, 0);

    return {
      models,
      totals: { ...totals, estimated_cost_usd: +totals.estimated_cost_usd.toFixed(6) },
      tools: {
        total_calls: totalToolCalls,
        top_tools: toolRows,
      },
    };
  })

  // ── Prompt log with per-session tool_count ───────────────────────────────
  .get(
    "/prompts",
    ({ query }) => {
      const limit = Math.min(Number(query.limit ?? 50), 200);
      return db.query<
        { id: number; session_key: string | null; payload: string; created_at: number; tool_count: number },
        [number]
      >(`
        SELECT
          e.id,
          e.session_key,
          e.payload,
          e.created_at,
          (
            SELECT COUNT(*) FROM events t
            WHERE t.type = 'tool.call'
              AND t.session_key = e.session_key
              AND e.session_key IS NOT NULL
          ) AS tool_count
        FROM events e
        WHERE e.type = 'http.request'
          AND (
            json_extract(e.payload, '$.url') LIKE '%anthropic.com%'
            OR json_extract(e.payload, '$.url') LIKE '%openai.com%'
          )
        ORDER BY e.created_at DESC
        LIMIT ?
      `).all(limit);
    },
    { query: t.Object({ limit: t.Optional(t.Numeric()) }) }
  );
