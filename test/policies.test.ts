import { describe, expect, it } from "vitest";
import { analyzePolicyPage, findReturnWindow, policyCandidates, scorePolicies } from "../src/checks/policies.js";
import { extractLinks } from "../src/html.js";
import { fixture, res } from "./helpers.js";

describe("policies", () => {
  it("finds candidates from platform paths, footer links and common paths", () => {
    const links = extractLinks(fixture("woo-home.html"), "https://casa.example");
    const ret = policyCandidates("returns", links, "woocommerce", "https://casa.example");
    expect(ret[0]).toBe("https://casa.example/refund_returns/");
    const ship = policyCandidates("shipping", links, "woocommerce", "https://casa.example");
    expect(ship).toContain("https://casa.example/spedizioni/");
    const shop = policyCandidates("returns", [], "shopify", "https://s.example");
    expect(shop[0]).toBe("https://s.example/policies/refund-policy");
  });

  it("reads a returns policy and its window", () => {
    const a = analyzePolicyPage("returns", res({ url: "https://s.example/policies/refund-policy", body: fixture("returns-readable.html") }));
    expect(a).toMatchObject({ found: true, readable: true, windowDays: 30 });
  });

  it("flags a policy that needs JavaScript", () => {
    const a = analyzePolicyPage("returns", res({ url: "https://s.example/pages/returns", body: fixture("returns-js.html") }));
    expect(a.found).toBe(true);
    expect(a.readable).toBe(false);
  });

  it("reads a policy without a window", () => {
    const a = analyzePolicyPage("returns", res({ url: "https://s.example/returns", body: fixture("returns-no-window.html") }));
    expect(a.readable).toBe(true);
    expect(a.windowDays).toBeUndefined();
  });

  it("ignores 404s and unrelated pages", () => {
    expect(analyzePolicyPage("shipping", res({ status: 404, ok: false, url: "https://s.example/shipping" })).found).toBe(false);
    expect(analyzePolicyPage("shipping", res({ url: "https://s.example/about", body: "<title>About</title><p>We love tea.</p>" })).found).toBe(false);
  });

  it("parses windows in several forms", () => {
    expect(findReturnWindow("within thirty (30) days of delivery")).toBe(30);
    expect(findReturnWindow("Return within 14-day period")).toBe(14);
    expect(findReturnWindow("tienes 15 días para devolver")).toBe(15);
    expect(findReturnWindow("sixty days")).toBe(60);
    expect(findReturnWindow("contact us")).toBeUndefined();
  });

  it("scores", () => {
    const r = { ...analyzePolicyPage("returns", res({ url: "https://s.example/r", body: fixture("returns-readable.html") })), tried: ["a"] };
    const s = { ...analyzePolicyPage("shipping", res({ url: "https://s.example/s", body: fixture("shipping-readable.html") })), tried: ["b"] };
    expect(scorePolicies(r, s).score).toBe(100);
    expect(scorePolicies({ ...r, windowDays: undefined }, { ...s, readable: false }).score).toBe(40);
  });
});
