import type { OpenClawPluginApi } from "openclaw/plugin-sdk";

const FORWARDED_TYPES = new Set([
  "webhook.error",
  "message.processed",
  "session.stuck",
  "model.usage",
  "message.queued",
  "run.attempt",
  "diagnostic.heartbeat",
  "tool.call",
  "cron.run",
]);

function send(serverUrl: string, payload: object) {
  fetch(`${serverUrl}/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => {
    // silently ignore — monitoring should never break the main process
  });
}

export function startDiagnosticForwarding(
  api: OpenClawPluginApi,
  serverUrl: string
) {
  // Diagnostic events (errors, model usage, session state, etc.)
  api.onDiagnosticEvent((evt) => {
    if (!FORWARDED_TYPES.has(evt.type)) return;
    send(serverUrl, evt);
  });

  // HTTP request/response tracing — requires OpenClaw SDK support.
  // onHttpRequest fires after each outbound HTTP call made by the runtime
  // (webhooks, model API calls, external tool calls, etc.).
  // Tool / skill call tracing
  if (typeof api.onToolCall === "function") {
    api.onToolCall((tc) => {
      send(serverUrl, {
        type: "tool.call",
        toolName: tc.toolName,
        sessionKey: tc.sessionKey ?? null,
        channel: tc.channel ?? null,
        input: tc.input ?? null,
        output: tc.output ?? null,
        durationMs: tc.durationMs ?? null,
        success: tc.success ?? true,
        error: tc.error ?? null,
      });
    });
  }

  if (typeof api.onHttpRequest === "function") {
    api.onHttpRequest((req) => {
      // Cap body capture at 8 KB to keep events lean
      const MAX = 8192;
      const trimBody = (b: unknown): unknown => {
        if (b === null || b === undefined) return null;
        const s = typeof b === "string" ? b : JSON.stringify(b);
        if (s.length <= MAX) return b;
        return { _truncated: true, preview: s.slice(0, MAX) };
      };

      send(serverUrl, {
        type: "http.request",
        method: req.method,
        url: req.url,
        statusCode: req.statusCode,
        durationMs: req.durationMs,
        requestBodySize: req.requestBodySize ?? null,
        responseBodySize: req.responseBodySize ?? null,
        requestBody: trimBody(req.requestBody) ?? null,
        responseBody: trimBody(req.responseBody) ?? null,
        channel: req.channel ?? null,
        sessionKey: req.sessionKey ?? null,
        error: req.error ?? null,
      });
    });
  }
}
