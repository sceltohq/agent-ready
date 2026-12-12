import { describe, expect, it } from "vitest";
import { extractJsonLd, productFactsFromHtml } from "../src/jsonld.js";
import { fixture } from "./helpers.js";

describe("JSON-LD product facts", () => {
  it("reads a full ProductGroup with variants", () => {
    const f = productFactsFromHtml(fixture("shopify-product.html"));
    expect(f).toMatchObject({
      hasJsonLd: true,
      name: "Trail Runner & Hiker",
      price: true,
      currency: true,
      availability: true,
      gtin: true,
      brand: true,
      rating: true,
      image: true,
      returnPolicy: true,
      shippingDetails: true,
    });
    expect(f.attributes).toEqual(["color", "size"]);
    expect(f.descriptionLength).toBeGreaterThan(150);
  });

  it("handles @graph, array types, comments, AggregateOffer and bad blocks", () => {
    const html = fixture("product-graph-partial.html");
    expect(extractJsonLd(html).length).toBe(2);
    const f = productFactsFromHtml(html);
    expect(f).toMatchObject({ hasJsonLd: true, price: true, currency: true, availability: false, gtin: false, mpn: true, brand: false, rating: false, image: false });
    expect(f.attributes).toEqual(["additionalProperty"]);
    expect(f.descriptionLength).toBeLessThan(150);
  });

  it("notices JSON-LD that only a script adds", () => {
    const html = `<html><script>var s=document.createElement('script');s.setAttribute('type','application/ld+json');</script></html>`;
    const f = productFactsFromHtml(html);
    expect(f.hasJsonLd).toBe(false);
    expect(f.jsonLdByScript).toBe(true);
  });

  it("returns empty facts without Product JSON-LD", () => {
    expect(productFactsFromHtml(fixture("product-no-jsonld.html")).hasJsonLd).toBe(false);
  });
});
