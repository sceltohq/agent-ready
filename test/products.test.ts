import { describe, expect, it } from "vitest";
import { discoverProducts, looksLikeProductUrl, parseSitemapLocs, scoreProducts, spread } from "../src/checks/products.js";
import { Fetcher } from "../src/http.js";
import { productFactsFromHtml } from "../src/jsonld.js";
import { fakeFetch, fixture } from "./helpers.js";

describe("product discovery", () => {
  it("recognizes product URLs", () => {
    expect(looksLikeProductUrl("https://s.example/products/shoe")).toBe(true);
    expect(looksLikeProductUrl("https://s.example/product/cup/")).toBe(true);
    expect(looksLikeProductUrl("https://s.example/product-page/shirt")).toBe(true);
    expect(looksLikeProductUrl("https://s.example/productos/remera/")).toBe(true);
    expect(looksLikeProductUrl("https://s.example/product-category/cups/")).toBe(false);
    expect(looksLikeProductUrl("https://s.example/collections/all")).toBe(false);
    expect(looksLikeProductUrl("https://s.example/products/")).toBe(false);
  });

  it("parses sitemaps", () => {
    const idx = parseSitemapLocs(fixture("sitemap-index.xml"));
    expect(idx.index).toBe(true);
    expect(idx.locs[1]).toBe("https://store.example/sitemap_products_1.xml?from=1&to=99");
    expect(parseSitemapLocs(fixture("sitemap-products.xml")).locs).toContain("https://store.example/p/beta");
  });

  it("uses /products.json on Shopify", async () => {
    const f = new Fetcher({ fetchImpl: fakeFetch({ "https://s.example/products.json?limit=15": { body: fixture("products.json") } }) });
    const r = await discoverProducts(f, "https://s.example", "shopify", "", [], 5);
    expect(r).toEqual({ urls: ["https://s.example/products/trail-runner", "https://s.example/products/rain-shell"], via: "/products.json" });
  });

  it("uses the WooCommerce Store API", async () => {
    const f = new Fetcher({
      fetchImpl: fakeFetch({ "https://c.example/wp-json/wc/store/v1/products?per_page=15": { body: JSON.stringify([{ permalink: "https://c.example/product/cup/" }]) } }),
    });
    const r = await discoverProducts(f, "https://c.example", "woocommerce", "", [], 5);
    expect(r.urls).toEqual(["https://c.example/product/cup/"]);
  });

  it("falls back to the sitemap index, then a product sitemap", async () => {
    const f = new Fetcher({
      fetchImpl: fakeFetch({
        "https://store.example/sitemap.xml": { body: fixture("sitemap-index.xml") },
        "https://store.example/sitemap_products_1.xml?from=1&to=99": { body: fixture("sitemap-products.xml") },
      }),
    });
    const r = await discoverProducts(f, "https://store.example", "other", "", [], 2);
    expect(r.urls).toEqual(["https://store.example/p/alpha", "https://store.example/p/beta"]);
    expect(r.via).toContain("sitemap_products_1.xml");
  });

  it("prefers the products sitemap on Shopify and samples across it", async () => {
    const f = new Fetcher({
      fetchImpl: fakeFetch({
        "https://store.example/sitemap.xml": { body: fixture("sitemap-index.xml") },
        "https://store.example/sitemap_products_1.xml?from=1&to=99": { body: fixture("sitemap-products.xml") },
      }),
    });
    const r = await discoverProducts(f, "https://store.example", "shopify", "", [], 2);
    expect(r.urls).toEqual(["https://store.example/p/alpha", "https://store.example/p/beta"]);
    expect(spread([1, 2, 3, 4, 5, 6], 3)).toEqual([1, 3, 5]);
  });

  it("falls back to homepage links", async () => {
    const f = new Fetcher({ fetchImpl: fakeFetch({}) });
    const r = await discoverProducts(f, "https://trail.example", "other", fixture("shopify-home.html"), [], 5);
    expect(r.urls).toEqual(["https://trail.example/products/trail-runner", "https://trail.example/collections/shoes/products/rain-shell"]);
  });
});

describe("product scoring", () => {
  it("scores by share of sampled products", () => {
    const full = productFactsFromHtml(fixture("shopify-product.html"));
    const none = productFactsFromHtml(fixture("product-no-jsonld.html"));
    expect(scoreProducts({ discoveredVia: "x", found: 1, samples: [{ url: "a", status: 200, facts: full }] }).score).toBe(100);
    const half = scoreProducts({ discoveredVia: "x", found: 2, samples: [{ url: "a", status: 200, facts: full }, { url: "b", status: 200, facts: none }] });
    expect(half.score).toBe(50);
  });

  it("points all product fixes to discovery when nothing was found", () => {
    const cat = scoreProducts({ discoveredVia: "none found", found: 0, samples: [] });
    expect(cat.score).toBe(0);
    expect(new Set(cat.items.map((i) => i.fixId))).toEqual(new Set(["product-urls"]));
  });
});
