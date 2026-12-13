import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/args.js";
import { badgeColor, renderBadge } from "../src/badge.js";
import { VERSION } from "../src/config.js";
import { buildFixes, explainFix, FIX_CATALOG } from "../src/fixes.js";
import { formatMarkdown, formatText } from "../src/report.js";
import { scoreAgentFiles } from "../src/checks/agentFiles.js";

describe("badge", () => {
  it("renders an SVG with the score and a color by score", () => {
    const svg = renderBadge(82);
    expect(svg).toMatch(/^<svg/);
    expect(svg).toContain("82/100");
    expect(svg).toContain("agent-ready");
    expect(badgeColor(95)).not.toBe(badgeColor(30));
  });
});

describe("fixes", () => {
  it("ranks fixes by recoverable points and tailors to platform", () => {
    const cat = scoreAgentFiles([]);
    const fixes = buildFixes([cat], "shopify");
    expect(fixes[0].id).toBe("add-llms-txt");
    expect(fixes[0].impact).toBe(5.3);
    expect(fixes[0].howTo).toMatch(/URL Redirects/);
  });

  it("explains every fix id", () => {
    for (const f of FIX_CATALOG) expect(explainFix(f.id)).toContain(f.title);
    expect(explainFix("nope")).toBeUndefined();
  });
});

describe("cli args", () => {
  it("parses flags", () => {
    const a = parseArgs(["shop.example", "--json", "--badge", "b.svg", "--max-products=3", "--min-score", "70"]);
    expect(a).toMatchObject({ positional: ["shop.example"], json: true, badge: "b.svg", maxProducts: 3, minScore: 70 });
    expect(() => parseArgs(["--min-score"])).toThrow();
    expect(() => parseArgs(["--wat"])).toThrow();
  });
});

describe("project hygiene", () => {
  it("keeps VERSION in sync with package.json", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(pkg.version).toBe(VERSION);
    const server = JSON.parse(readFileSync(new URL("../server.json", import.meta.url), "utf8"));
    expect(server.version).toBe(VERSION);
    for (const p of server.packages ?? []) expect(p.version).toBe(VERSION);
    expect(server.name).toBe(pkg.mcpName);
    for (const f of ["../.claude-plugin/plugin.json"]) expect(JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8")).version).toBe(VERSION);
    const market = JSON.parse(readFileSync(new URL("../.claude-plugin/marketplace.json", import.meta.url), "utf8"));
    expect(market.plugins[0].version).toBe(VERSION);
  });

  it("keeps public docs free of names we don't use", () => {
    const files = ["../README.md", "../CONTRIBUTING.md", "../skills/agent-ready/SKILL.md", "../src/fixes.ts", "../src/config.ts"];
    const text = files.map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n").toLowerCase();
    for (const banned of ["will rank", "improves your ranking", "guarantees recommendations"]) expect(text).not.toContain(banned);
  });

  it("never claims rankings in report text", () => {
    const r = { tool: { name: "agent-ready", version: VERSION, url: "" }, input: "", url: "", origin: "https://x.example", checkedAt: "", platform: "other", platformName: "Other", score: 50, categories: { agentFiles: scoreAgentFiles([]) }, fixes: [], details: {}, requests: 0, notes: [] } as never;
    const text = formatText(r) + formatMarkdown(r);
    expect(text).toMatch(/not how they rank/);
  });
});
