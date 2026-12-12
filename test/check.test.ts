import { describe, expect, it } from "vitest";
import { checkStore, normalizeUrl } from "../src/check.js";
import { fakeFetch, fixture } from "./helpers.js";

const O = "https://trail.example";

function shopifyRoutes(blockMeta = false) {
  const product = (ua: string) =>
    blockMeta && /meta-externalagent/i.test(ua) ? { status: 403, body: fixture("challenge.html") } : { body: fixture("shopify-product.html") };
  return {
    [`${O}/robots.txt`]: { body: fixture("robots.txt"), type: "text/plain" },
    [`${O}/`]: { body: fixture("shopify-home.html") },
    [`${O}/products.json?limit=15`]: { body: fixture("products.json") },
    [`${O}/products/trail-runner`]: product,
    [`${O}/products/rain-shell`]: product,
    [`${O}/policies/refund-policy`]: { body: fixture("returns-readable.html") },
    [`${O}/policies/shipping-policy`]: { body: fixture("shipping-readable.html") },
    [`${O}/llms.txt`]: { body: fixture("llms.txt"), type: "text/plain" },
    [`${O}/.well-known/ucp`]: { body: fixture("ucp.json") },
    [`${O}/agents.md`]: { body: "# Agents\nUse /api/ucp/mcp", type: "text/markdown" },
  };
}

describe("checkStore (end to end with fixtures)", () => {
  it("checks a well-prepared Shopify store", async () => {
    const fetchImpl = fakeFetch(shopifyRoutes());
    const r = await checkStore("trail.example", { fetchImpl });
    expect(r.platform).toBe("shopify");
    expect(r.categories.productData.score).toBe(100);
    expect(r.categories.policies.score).toBe(100);
    expect(r.categories.agentFiles.score).toBe(80);
    expect(r.details.policies.returns.windowDays).toBe(30);
    // robots.txt: PerplexityBot is blocked from /products/ in the fixture.
    expect(r.fixes.map((f) => f.id)).toEqual(["add-poppy", "add-agent-card", "robots-allow-agents"]);
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(r.requests).toBeLessThanOrEqual(30);
    // Polite: identifies itself for content requests.
    expect(fetchImpl.calls.find((c) => c.url === `${O}/robots.txt`)!.ua).toMatch(/^agent-ready\//);
  });

  it("finds an agent that a firewall turns away", async () => {
    const r = await checkStore(O, { fetchImpl: fakeFetch(shopifyRoutes(true)) });
    const meta = r.details.access.product!.agents.find((a) => a.agent === "Meta-ExternalAgent")!;
    expect(meta.verdict).toBe("blocked");
    expect(r.fixes.map((f) => f.id)).toContain("unblock-agents");
    expect(r.fixes.find((f) => f.id === "unblock-agents")!.priority).toBe("medium");
  });

  it("respects robots.txt for its own requests", async () => {
    const routes = { ...shopifyRoutes(), [`${O}/robots.txt`]: { body: "User-agent: agent-ready\nDisallow: /products/\n", type: "text/plain" } };
    const fetchImpl = fakeFetch(routes);
    const r = await checkStore(O, { fetchImpl });
    expect(fetchImpl.calls.some((c) => c.url.startsWith(`${O}/products/`))).toBe(false);
    expect(r.notes.join(" ")).toMatch(/robots\.txt/);
  });

  it("handles a password-protected store", async () => {
    const r = await checkStore(O, {
      fetchImpl: fakeFetch({ [`${O}/`]: { body: fixture("password.html"), url: `${O}/password` } }),
    });
    expect(r.details.access.passwordProtected).toBe(true);
    expect(r.categories.access.score).toBe(0);
    expect(r.fixes[0].id).toBe("product-urls");
    expect(r.fixes.map((f) => f.id)).toContain("remove-password");
  });

  it("checks a WooCommerce store via the Store API", async () => {
    const C = "https://casa.example";
    const r = await checkStore(C, {
      maxProducts: 1,
      fetchImpl: fakeFetch({
        [`${C}/`]: { body: fixture("woo-home.html") },
        [`${C}/wp-json/wc/store/v1/products?per_page=10`]: { body: JSON.stringify([{ permalink: `${C}/product/espresso-cup/` }]) },
        [`${C}/product/espresso-cup/`]: { body: fixture("woo-product.html") },
        [`${C}/refund_returns/`]: { body: fixture("returns-js.html") },
      }),
    });
    expect(r.platform).toBe("woocommerce");
    expect(r.details.products.samples).toHaveLength(1);
    expect(r.details.policies.returns.found).toBe(true);
    expect(r.details.policies.returns.readable).toBe(false);
    const ids = r.fixes.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["add-gtin", "add-brand", "add-ratings", "returns-page", "shipping-page", "add-llms-txt"]));
    expect(r.fixes.find((f) => f.id === "add-gtin")!.howTo).toMatch(/WooCommerce 9\.2/);
  });

  it("normalizes URLs", () => {
    expect(normalizeUrl("shop.example/path#x").toString()).toBe("https://shop.example/path");
    expect(() => normalizeUrl("ftp://x")).toThrow();
  });
});
