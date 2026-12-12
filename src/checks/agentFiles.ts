import { type FetchResult, isHtml } from "../http.js";
import type { Platform } from "../platform.js";
import type { AgentFile, CategoryResult, ScoreItem } from "../types.js";
import { finish } from "./access.js";

export const AGENT_FILES: { id: AgentFile["id"]; path: string; label: string; kind: "text" | "json"; points: number }[] = [
  { id: "llms-txt", path: "/llms.txt", label: "llms.txt", kind: "text", points: 35 },
  { id: "ucp", path: "/.well-known/ucp", label: "UCP profile (/.well-known/ucp)", kind: "json", points: 25 },
  { id: "agents-md", path: "/agents.md", label: "agents.md", kind: "text", points: 20 },
  { id: "poppy", path: "/.well-known/poppy.json", label: "Poppy manifest (/.well-known/poppy.json)", kind: "json", points: 10 },
  { id: "agent-card", path: "/.well-known/agent-card.json", label: "A2A agent card (/.well-known/agent-card.json)", kind: "json", points: 10 },
];

/** Decides whether a fetched agent file is really there (not a soft 404 HTML page). */
export function analyzeAgentFile(id: AgentFile["id"], r: FetchResult, platform: Platform): AgentFile {
  const def = AGENT_FILES.find((a) => a.id === id)!;
  const out: AgentFile = { id, path: def.path, label: def.label, status: r.status, present: false, platformGenerated: false };
  if (r.skipped) {
    out.note = r.error;
    return out;
  }
  if (!r.ok || !r.body.trim()) return out;
  if (def.kind === "text") {
    if (isHtml(r)) {
      out.note = "Returns an HTML page, not a text file.";
      return out;
    }
    out.present = true;
  } else {
    try {
      const j = JSON.parse(r.body) as Record<string, unknown>;
      out.present = !!j && typeof j === "object";
      if (id === "agent-card" && !("name" in j)) out.note = "JSON has no name field.";
    } catch {
      out.note = "Not valid JSON.";
      return out;
    }
  }
  if (platform === "shopify" && (id === "ucp" || id === "agents-md" || id === "poppy")) {
    out.platformGenerated = true;
    out.note = "Added by Shopify automatically.";
  }
  return out;
}

export function scoreAgentFiles(files: AgentFile[]): CategoryResult {
  const items: ScoreItem[] = AGENT_FILES.map((def) => {
    const f = files.find((x) => x.id === def.id);
    const present = !!f?.present;
    return {
      id: def.id,
      label: def.label,
      max: def.points,
      points: present ? def.points : 0,
      detail: present
        ? `Present${f?.platformGenerated ? " (platform-generated)" : ""}.`
        : `Not found${f?.status ? ` (HTTP ${f.status}${f.note ? `; ${f.note}` : ""})` : f?.note ? ` (${f.note})` : ""}.`,
      fixId: `add-${def.id}`,
    };
  });
  return finish("agentFiles", "Agent files", 15, items);
}
