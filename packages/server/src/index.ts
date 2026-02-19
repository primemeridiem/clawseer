import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { ingestRoute } from "./routes/ingest.js";
import { issuesRoute } from "./routes/issues.js";
import { eventsRoute } from "./routes/events.js";
import { statsRoute } from "./routes/stats.js";
import { usageRoute } from "./routes/usage.js";
import { monitorsRoute } from "./routes/monitors.js";
import { uptimeRoute } from "./routes/uptime.js";

const app = new Elysia()
  .use(
    staticPlugin({
      assets: "public",
      prefix: "/",
    })
  )
  .use(ingestRoute)
  .group("/api", (app) =>
    app
      .use(issuesRoute)
      .use(eventsRoute)
      .use(statsRoute)
      .use(usageRoute)
      .use(monitorsRoute)
      .use(uptimeRoute)
  )
  .listen(4321);

console.log(`clawseer server running at http://localhost:${app.server!.port}`);
