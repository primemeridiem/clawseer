import type { OpenClawPluginApi } from "openclaw/plugin-sdk";
import { startDiagnosticForwarding } from "./service.js";

export default function register(api: OpenClawPluginApi) {
  const config = api.config as { url?: string };
  const serverUrl = config.url ?? "http://localhost:4321";
  startDiagnosticForwarding(api, serverUrl);
}
