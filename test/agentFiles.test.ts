import { describe, expect, it } from "vitest";
import { analyzeAgentFile, scoreAgentFiles } from "../src/checks/agentFiles.js";
import { fixture, res } from "./helpers.js";

describe("agent files", () => {
  it("accepts a real llms.txt and rejects soft-404 HTML", () => {
    expect(analyzeAgentFile("llms-txt", res({ contentType: "text/plain", body: fixture("llms.txt") }), "other").present).toBe(true);
    const soft = analyzeAgentFile("llms-txt", res({ contentType: "text/html", body: "<!doctype html><html>Home</html>" }), "other");
    expect(soft.present).toBe(false);
    expect(soft.note).toMatch(/HTML/);
  });

  it("validates JSON files and marks Shopify-generated ones", () => {
    const ucp = analyzeAgentFile("ucp", res({ contentType: "application/json", body: fixture("ucp.json") }), "shopify");
    expect(ucp).toMatchObject({ present: true, platformGenerated: true });
    expect(analyzeAgentFile("poppy", res({ contentType: "application/json", body: "{oops" }), "other").present).toBe(false);
    expect(analyzeAgentFile("agent-card", res({ status: 404, ok: false }), "other").present).toBe(false);
  });

  it("scores with documented weights", () => {
    const files = [
      analyzeAgentFile("llms-txt", res({ contentType: "text/plain", body: "# Store" }), "other"),
      analyzeAgentFile("ucp", res({ contentType: "application/json", body: "{}" }), "other"),
    ];
    expect(scoreAgentFiles(files).score).toBe(60);
  });
});
