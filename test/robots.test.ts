import { describe, expect, it } from "vitest";
import { RobotsRules } from "../src/robots.js";
import { robotsRows } from "../src/checks/access.js";
import { fixture } from "./helpers.js";

describe("robots.txt", () => {
  const rules = new RobotsRules(fixture("robots.txt"));

  it("applies wildcard rules to agents without their own group", () => {
    expect(rules.isAllowed("ChatGPT-User", "/products/a")).toBe(true);
    expect(rules.isAllowed("ChatGPT-User", "/cart")).toBe(false);
    expect(rules.rulesFor("ChatGPT-User").matched).toBe("wildcard");
  });

  it("handles grouped user-agent lines and full disallow", () => {
    expect(rules.isAllowed("GPTBot", "/")).toBe(false);
    expect(rules.isAllowed("claudebot", "/anything")).toBe(false);
  });

  it("uses longest match and $ anchors", () => {
    expect(rules.isAllowed("Googlebot", "/checkout/thanks")).toBe(true);
    expect(rules.isAllowed("Googlebot", "/checkout/thanks/more")).toBe(false);
    expect(rules.isAllowed("PerplexityBot", "/")).toBe(true);
    expect(rules.isAllowed("PerplexityBot", "/products/x")).toBe(false);
  });

  it("collects sitemaps", () => {
    expect(rules.sitemaps).toEqual(["https://trail.example/sitemap.xml"]);
  });

  it("treats an empty Disallow as allow-all", () => {
    expect(new RobotsRules("User-agent: *\nDisallow:\n").isAllowed("Bingbot", "/x")).toBe(true);
  });

  it("builds rows for the tracked agents", () => {
    const rows = robotsRows(rules, "/products/trail-runner");
    const pplx = rows.find((r) => r.token === "PerplexityBot")!;
    expect(pplx.homepageAllowed).toBe(true);
    expect(pplx.productAllowed).toBe(false);
    expect(rows.find((r) => r.token === "GPTBot")!.counted).toBe(false);
    expect(robotsRows(undefined, "/p").every((r) => r.homepageAllowed && r.productAllowed)).toBe(true);
  });
});
