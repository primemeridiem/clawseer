/**
 * mock.ts — seed clawseer with fake diagnostic events
 * Usage: bun run scripts/mock.ts [--url http://localhost:4321] [--count 50]
 */

const args = process.argv.slice(2);
const urlIdx = args.indexOf("--url");
const countIdx = args.indexOf("--count");
const BASE_URL = urlIdx !== -1 ? args[urlIdx + 1] : "http://localhost:4321";
const COUNT = countIdx !== -1 ? Number(args[countIdx + 1]) : 50;

const CHANNELS = ["telegram", "discord", "slack", "whatsapp", "matrix"];

// Shared session pool so tool.call events link up with LLM http.request events
const SESSION_POOL = Array.from({ length: 15 }, () =>
  `sess_${Math.random().toString(36).slice(2, 10)}`
);

const TOOL_NAMES = [
  "web.search", "web.search", "web.search",  // most common
  "code.execute",
  "file.read", "file.write",
  "calendar.get", "calendar.create",
  "email.send", "email.read",
  "weather.get",
  "translate.text",
  "database.query",
  "memory.store", "memory.recall",
  "image.generate",
];

const TOOL_IO: Record<string, () => { input: unknown; output: unknown }> = {
  "web.search": () => {
    const q = pick(["latest AI news", "weather in tokyo", "usd to jpy exchange rate", "how to reset iphone", "best ramen in shibuya"]);
    return {
      input: { query: q, max_results: 5 },
      output: { results: [
        { title: "Result 1", url: "https://example.com/1", snippet: "Relevant snippet here..." },
        { title: "Result 2", url: "https://example.com/2", snippet: "Another relevant snippet..." },
      ]},
    };
  },
  "code.execute": () => ({
    input: { language: pick(["python", "javascript", "bash"]), code: `print("${pick(["hello world", "sum([1,2,3])", "os.getcwd()"])}")` },
    output: { stdout: pick(["hello world\n", "6\n", "/home/user\n"]), stderr: "", exit_code: 0 },
  }),
  "file.read": () => ({
    input: { path: pick(["/data/config.json", "/tmp/output.txt", "/home/user/notes.md"]) },
    output: { content: "file contents here...", size_bytes: rand(100, 4096) },
  }),
  "file.write": () => ({
    input: { path: "/tmp/result.txt", content: "generated content..." },
    output: { success: true, bytes_written: rand(50, 2048) },
  }),
  "calendar.get": () => ({
    input: { date: new Date().toISOString().slice(0, 10), calendar: "primary" },
    output: { events: [{ title: "Team standup", time: "09:00", duration_min: 30 }] },
  }),
  "calendar.create": () => ({
    input: { title: "Meeting", time: "14:00", duration_min: 60 },
    output: { event_id: `evt_${Math.random().toString(36).slice(2, 10)}`, success: true },
  }),
  "email.send": () => ({
    input: { to: "user@example.com", subject: "Update", body: "Here is your update..." },
    output: { message_id: `msg_${Math.random().toString(36).slice(2, 12)}`, success: true },
  }),
  "email.read": () => ({
    input: { folder: "inbox", limit: 5 },
    output: { emails: [{ from: "boss@company.com", subject: "Re: Project", preview: "Looks good, proceed..." }] },
  }),
  "weather.get": () => ({
    input: { location: pick(["Tokyo", "New York", "London", "Sydney"]), units: "metric" },
    output: { temp_c: rand(10, 35), condition: pick(["sunny", "cloudy", "rainy"]), humidity: rand(40, 90) },
  }),
  "translate.text": () => ({
    input: { text: "Hello, how are you?", target_lang: pick(["ja", "es", "fr", "de"]) },
    output: { translated: pick(["こんにちは、元気ですか？", "Hola, ¿cómo estás?", "Bonjour, comment allez-vous?"]), confidence: 0.99 },
  }),
  "database.query": () => ({
    input: { sql: `SELECT * FROM users WHERE active = 1 LIMIT ${rand(5, 50)}` },
    output: { rows: rand(1, 20), columns: ["id", "name", "email"], duration_ms: rand(5, 200) },
  }),
  "memory.store": () => ({
    input: { key: `pref_${Math.random().toString(36).slice(2, 8)}`, value: "user prefers formal tone" },
    output: { stored: true },
  }),
  "memory.recall": () => ({
    input: { query: "user preferences" },
    output: { memories: [{ key: "pref_tone", value: "formal", relevance: 0.92 }] },
  }),
  "image.generate": () => ({
    input: { prompt: "a cat sitting on a keyboard", size: "512x512", model: "dall-e-3" },
    output: { url: "https://cdn.openai.com/images/abc123.png", revised_prompt: "a fluffy cat perched on a mechanical keyboard" },
  }),
};
const MODELS = ["claude-3-5-sonnet", "claude-3-haiku", "gpt-4o"];
const ERRORS = [
  "connection refused",
  "timeout after 30s",
  "rate limit exceeded",
  "invalid token",
  "upstream 502",
];
const STATES = ["waiting_for_reply", "tool_call_pending", "stuck_in_loop"];

const USER_MESSAGES = [
  "what's the weather in tokyo?",
  "summarise this article for me",
  "translate 'hello world' to japanese",
  "remind me to take my meds at 9pm",
  "who won the last world cup?",
];

function makeHttpEndpoint(ok: boolean, statusCode: number): {
  method: string; url: string;
  requestBody: unknown; responseBody: unknown;
} {
  const kind = pick([
    "anthropic", "openai",
    "telegram_send", "telegram_updates", "telegram_getme",
    "discord_webhook", "slack_webhook",
    "matrix_send", "whatsapp", "discord_gateway",
  ]);

  const msgId = `msg_${Math.random().toString(36).slice(2, 14)}`;
  const chatId = rand(100000000, 999999999);
  const sessionId = `sess_${Math.random().toString(36).slice(2, 10)}`;
  const model = pick(MODELS);
  const inputTokens = rand(50, 2000);
  const outputTokens = rand(50, 800);
  const userMsg = pick(USER_MESSAGES);

  switch (kind) {
    case "anthropic":
      return {
        method: "POST", url: "https://api.anthropic.com/v1/messages",
        requestBody: {
          model, max_tokens: rand(256, 2048),
          messages: [{ role: "user", content: userMsg }],
        },
        responseBody: ok
          ? { id: msgId, type: "message", role: "assistant",
              content: [{ type: "text", text: "Sure, here is the answer…" }],
              model, usage: { input_tokens: inputTokens, output_tokens: outputTokens } }
          : { type: "error", error: { type: "overloaded_error", message: "Overloaded" } },
      };

    case "openai":
      return {
        method: "POST", url: "https://api.openai.com/v1/chat/completions",
        requestBody: {
          model: "gpt-4o", max_tokens: rand(256, 2048),
          messages: [{ role: "user", content: userMsg }],
        },
        responseBody: ok
          ? { id: `chatcmpl-${Math.random().toString(36).slice(2, 12)}`,
              object: "chat.completion",
              choices: [{ index: 0, message: { role: "assistant", content: "Here you go…" }, finish_reason: "stop" }],
              usage: { prompt_tokens: inputTokens, completion_tokens: outputTokens, total_tokens: inputTokens + outputTokens } }
          : { error: { message: "Rate limit exceeded", type: "rate_limit_error", code: "rate_limit_exceeded" } },
      };

    case "telegram_send":
      return {
        method: "POST", url: "https://api.telegram.org/bot<token>/sendMessage",
        requestBody: { chat_id: chatId, text: "Hello from clawseer! 👋", parse_mode: "HTML" },
        responseBody: ok
          ? { ok: true, result: { message_id: rand(1000, 9999), chat: { id: chatId, type: "private" }, text: "Hello from clawseer! 👋", date: Math.floor(Date.now() / 1000) } }
          : { ok: false, error_code: statusCode, description: "Bad Request: chat not found" },
      };

    case "telegram_updates":
      return {
        method: "POST", url: "https://api.telegram.org/bot<token>/getUpdates",
        requestBody: { offset: rand(100, 9999), limit: 100, timeout: 30 },
        responseBody: ok
          ? { ok: true, result: [{ update_id: rand(10000, 99999), message: { message_id: rand(1000, 9999), from: { id: chatId, first_name: "User" }, text: userMsg } }] }
          : { ok: false, error_code: 401, description: "Unauthorized" },
      };

    case "telegram_getme":
      return {
        method: "GET", url: "https://api.telegram.org/bot<token>/getMe",
        requestBody: null,
        responseBody: ok
          ? { ok: true, result: { id: rand(1000000, 9999999), is_bot: true, first_name: "ClawBot", username: "clawseer_bot", can_join_groups: true } }
          : { ok: false, error_code: 401, description: "Unauthorized" },
      };

    case "discord_webhook":
      return {
        method: "POST", url: "https://discord.com/api/webhooks/1234567890/abcdef",
        requestBody: { content: `[${pick(CHANNELS)}] ${userMsg}`, username: "clawseer" },
        responseBody: ok ? null : { code: statusCode, message: "Unknown Webhook" },
      };

    case "slack_webhook":
      return {
        method: "POST", url: "https://hooks.slack.com/services/T00/B00/xxxx",
        requestBody: { text: userMsg, username: "clawseer", icon_emoji: ":robot_face:" },
        responseBody: ok ? "ok" : { error: "invalid_token" },
      };

    case "matrix_send":
      return {
        method: "PUT",
        url: `https://matrix.org/_matrix/client/v3/rooms/!abc:matrix.org/send/m.room.message/${sessionId}`,
        requestBody: { msgtype: "m.text", body: userMsg },
        responseBody: ok
          ? { event_id: `$${Math.random().toString(36).slice(2, 20)}:matrix.org` }
          : { errcode: "M_FORBIDDEN", error: "You are not a member of this room" },
      };

    case "whatsapp":
      return {
        method: "POST", url: "https://api.whatsapp.com/v1/messages",
        requestBody: { recipient_type: "individual", to: `+1${rand(2000000000, 9999999999)}`, type: "text", text: { body: userMsg } },
        responseBody: ok
          ? { messages: [{ id: `wamid.${Math.random().toString(36).slice(2, 20)}` }] }
          : { errors: [{ code: statusCode, title: "Recipient not in allowed list" }] },
      };

    default: // discord_gateway
      return {
        method: "GET", url: "https://discord.com/api/v10/gateway",
        requestBody: null,
        responseBody: ok ? { url: "wss://gateway.discord.gg", shards: 1 } : { code: 0, message: "502: Bad Gateway" },
      };
  }
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const EVENT_FACTORIES: Array<() => object> = [
  // webhook.error (always becomes an issue)
  () => ({
    type: "webhook.error",
    channel: pick(CHANNELS),
    error: pick(ERRORS),
    statusCode: pick([400, 401, 403, 500, 502, 503]),
    url: "https://api.example.com/webhook",
  }),

  // message.processed — success
  () => ({
    type: "message.processed",
    channel: pick(CHANNELS),
    sessionKey: `sess_${Math.random().toString(36).slice(2, 10)}`,
    outcome: "success",
    durationMs: rand(80, 4000),
    model: pick(MODELS),
    inputTokens: rand(100, 2000),
    outputTokens: rand(50, 800),
  }),

  // message.processed — error (becomes an issue)
  () => ({
    type: "message.processed",
    channel: pick(CHANNELS),
    sessionKey: `sess_${Math.random().toString(36).slice(2, 10)}`,
    outcome: "error",
    error: pick(ERRORS),
    durationMs: rand(200, 8000),
    model: pick(MODELS),
  }),

  // session.stuck (always becomes an issue)
  () => ({
    type: "session.stuck",
    channel: pick(CHANNELS),
    sessionKey: `sess_${Math.random().toString(36).slice(2, 10)}`,
    state: pick(STATES),
    stuckForMs: rand(30_000, 300_000),
  }),

  // model.usage
  () => ({
    type: "model.usage",
    model: pick(MODELS),
    inputTokens: rand(500, 5000),
    outputTokens: rand(100, 2000),
    costUsd: +(Math.random() * 0.05).toFixed(5),
  }),

  // message.queued
  () => ({
    type: "message.queued",
    channel: pick(CHANNELS),
    sessionKey: `sess_${Math.random().toString(36).slice(2, 10)}`,
    queueDepth: rand(1, 20),
  }),

  // run.attempt
  () => ({
    type: "run.attempt",
    channel: pick(CHANNELS),
    attempt: rand(1, 3),
    maxAttempts: 3,
    outcome: pick(["success", "retry", "failed"]),
  }),

  // diagnostic.heartbeat — multiple sources with stable intervals
  () => {
    const source = pick(["openclaw", "openclaw", "openclaw-worker-1", "openclaw-worker-2"]);
    return {
      type: "diagnostic.heartbeat",
      source,
      uptime: rand(60, 864000),
      activeSessions: rand(0, 50),
      memoryMb: rand(80, 600),
      intervalSec: source === "openclaw" ? 30 : 60,
    };
  },

  // http.request — outbound HTTP calls (model APIs, webhooks, etc.)
  () => {
    const ok = Math.random() > 0.15;
    const statusCode = ok
      ? pick([200, 200, 200, 201, 204])
      : pick([400, 401, 403, 429, 500, 502, 503]);
    const endpoint = makeHttpEndpoint(ok, statusCode);
    const reqBodyStr = endpoint.requestBody ? JSON.stringify(endpoint.requestBody) : null;
    const resBodyStr = endpoint.responseBody != null ? JSON.stringify(endpoint.responseBody) : null;
    return {
      type: "http.request",
      method: endpoint.method,
      url: endpoint.url,
      statusCode,
      durationMs: ok ? rand(40, 2500) : rand(100, 8000),
      requestBodySize: reqBodyStr ? reqBodyStr.length : null,
      responseBodySize: resBodyStr ? resBodyStr.length : null,
      requestBody: endpoint.requestBody ?? null,
      responseBody: endpoint.responseBody ?? null,
      channel: pick([...CHANNELS, null as unknown as string, null as unknown as string]),
      // Use session pool so tool.call events can link up with LLM calls
      sessionKey: Math.random() > 0.3 ? pick(SESSION_POOL) : null,
      error: !ok && statusCode >= 500 ? pick(ERRORS) : null,
    };
  },

  // cron.run — scheduled job executions
  () => {
    const jobs = [
      { name: "sync.contacts", schedule: "0 */6 * * *", avgMs: 800 },
      { name: "cleanup.sessions", schedule: "0 2 * * *", avgMs: 200 },
      { name: "digest.daily", schedule: "0 8 * * *", avgMs: 3000 },
      { name: "health.check", schedule: "*/5 * * * *", avgMs: 50 },
      { name: "export.reports", schedule: "0 0 * * 0", avgMs: 12000 },
    ];
    const job = pick(jobs);
    const success = Math.random() > 0.12;
    const durationMs = rand(Math.round(job.avgMs * 0.5), Math.round(job.avgMs * 2));
    const nextRunAt = Date.now() + rand(60_000, 3_600_000);
    return {
      type: "cron.run",
      jobName: job.name,
      schedule: job.schedule,
      outcome: success ? "success" : pick(["error", "timeout"]),
      durationMs,
      nextRunAt,
      error: success ? null : pick(["connection refused", "timeout", "unhandled exception"]),
    };
  },

  // tool.call — agent tool/skill invocations linked to sessions
  () => {
    const toolName = pick(TOOL_NAMES);
    const success = Math.random() > 0.08;
    const ioFn = TOOL_IO[toolName] ?? TOOL_IO["web.search"];
    const { input, output } = ioFn();
    return {
      type: "tool.call",
      toolName,
      sessionKey: pick(SESSION_POOL), // always linked to a session
      channel: pick([...CHANNELS, null as unknown as string]),
      input,
      output: success ? output : null,
      durationMs: rand(30, 3000),
      success,
      error: success ? null : pick(["tool timeout", "permission denied", "rate limited", "invalid arguments"]),
    };
  },
];

// Weights: [webhook.error, msg.processed-ok, msg.processed-err, session.stuck,
//           model.usage, msg.queued, run.attempt, heartbeat, http.request, cron.run, tool.call]
const WEIGHTS = [3, 5, 2, 2, 4, 3, 3, 2, 8, 4, 10];
const TOTAL_WEIGHT = WEIGHTS.reduce((a, b) => a + b, 0);

function weightedPick(): object {
  let r = Math.random() * TOTAL_WEIGHT;
  for (let i = 0; i < WEIGHTS.length; i++) {
    r -= WEIGHTS[i];
    if (r <= 0) return EVENT_FACTORIES[i]();
  }
  return EVENT_FACTORIES[0]();
}

async function sendEvent(evt: object): Promise<void> {
  const res = await fetch(`${BASE_URL}/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(evt),
  });
  if (!res.ok) throw new Error(`ingest failed: ${res.status}`);
}

// --- main ---

console.log(`Sending ${COUNT} mock events to ${BASE_URL} ...\n`);

const results = { ok: 0, err: 0 };
const typeCounts: Record<string, number> = {};

for (let i = 0; i < COUNT; i++) {
  const evt = weightedPick() as Record<string, unknown>;
  const type = evt.type as string;
  try {
    await sendEvent(evt);
    results.ok++;
    typeCounts[type] = (typeCounts[type] ?? 0) + 1;
    process.stdout.write(`\r${results.ok}/${COUNT}`);
  } catch (e) {
    results.err++;
    console.error(`\nfailed to send ${type}:`, e);
  }
  // small delay so timestamps spread out in the feed
  await Bun.sleep(30);
}

console.log("\n\nBreakdown:");
for (const [type, count] of Object.entries(typeCounts).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${type.padEnd(28)} ${count}`);
}
console.log(`\n✓ ${results.ok} sent, ${results.err} errors`);
console.log(`\nOpen http://localhost:5173 (or :4321) to see the dashboard.`);
