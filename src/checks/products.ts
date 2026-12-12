import { extractLinks } from "../html.js";
import { type Fetcher, isHtml, isJson } from "../http.js";
import type { ProductFacts } from "../jsonld.js";
import type { Platform } from "../platform.js";
import type { CategoryResult, ProductDetails, ScoreItem } from "../types.js";
import { finish } from "./access.js";

const PRODUCT_PATH = /\/(?:products?|produtos?|productos?|product-page|p|item|items|dp)\/[^/?#]+/i;
const NOT_PRODUCT = /\/(?:product-category|product-tag|collections?\/[^/]+\/?$|products?\/?$)|\.(?:jpg|jpeg|png|webp|gif|xml|json|js|css)(?:$|\?)/i;

export function looksLikeProductUrl(u: string): boolean {
  try {
    const p = new URL(u).pathname;
    return PRODUCT_PATH.test(p) && !NOT_PRODUCT.test(p);
  } catch {
    return false;
  }
}

export function parseSitemapLocs(xml: string): { index: boolean; locs: string[] } {
  const index = /<sitemapindex\b/i.test(xml);
  const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)\s*(?:\]\]>)?\s*<\/loc>/gi)].map((m) =>
    m[1].replace(/&amp;/g, "&"),
  );
  return { index, locs };
}

function sameSite(u: string, origin: string): boolean {
  try {
    const a = new URL(u).hostname.replace(/^www\./, "");
    const b = new URL(origin).hostname.replace(/^www\./, "");
    return a === b;
  } catch {
    return false;
  }
}

/** Finds up to `max` product URLs, trying the cheapest platform-specific source first. */
export async function discoverProducts(
  f: Fetcher,
  origin: string,
  platform: Platform,
  homepageHtml: string,
  sitemapHints: string[],
  max: number,
  ua?: string,
): Promise<{ urls: string[]; via: string }> {
  const pick = (list: string[]) => spread([...new Set(list.filter((u) => sameSite(u, origin)))], max);

  const fromSitemap = async (): Promise<{ urls: string[]; via: string } | undefined> => {
    const sitemapUrl = sitemapHints.find((s) => sameSite(s, origin)) ?? `${origin}/sitemap.xml`;
    const sm = await f.get(sitemapUrl, { ua, accept: "application/xml,text/xml,*/*" });
    if (!sm.ok || isHtml(sm)) return undefined;
    let { index, locs } = parseSitemapLocs(sm.body);
    let via = new URL(sitemapUrl).pathname;
    if (index) {
      const child = locs.find((l) => /product/i.test(l)) ?? locs[0];
      if (!child) return undefined;
      const c = await f.get(child, { ua, accept: "application/xml,text/xml,*/*" });
      via = new URL(child).pathname;
      locs = c.ok ? parseSitemapLocs(c.body).locs : [];
      const productLike = locs.filter(looksLikeProductUrl);
      const fallback = /product/i.test(child) ? locs.filter((l) => sameSite(l, origin) && new URL(l).pathname.length > 1) : [];
      const urls = pick(productLike.length ? productLike : fallback);
      return urls.length ? { urls, via } : undefined;
    }
    const urls = pick(locs.filter(looksLikeProductUrl));
    return urls.length ? { urls, via } : undefined;
  };

  // Shopify: the products sitemap lists only published products; /products.json is the fallback.
  if (platform === "shopify") {
    const sm = await fromSitemap();
    if (sm) return sm;
    const r = await f.get(`${origin}/products.json?limit=${Math.max(max * 3, 10)}`, { ua, accept: "application/json" });
    if (r.ok && isJson(r)) {
      try {
        const data = JSON.parse(r.body) as { products?: { handle?: string }[] };
        const urls = pick((data.products ?? []).filter((p) => p.handle).map((p) => `${origin}/products/${p.handle}`));
        if (urls.length) return { urls, via: "/products.json" };
      } catch {
        /* fall through */
      }
    }
  }
  if (platform === "woocommerce") {
    const r = await f.get(`${origin}/wp-json/wc/store/v1/products?per_page=${Math.max(max * 3, 10)}`, { ua, accept: "application/json" });
    if (r.ok && isJson(r)) {
      try {
        const data = JSON.parse(r.body) as { permalink?: string }[];
        const urls = pick((Array.isArray(data) ? data : []).map((p) => p.permalink ?? "").filter(Boolean));
        if (urls.length) return { urls, via: "WooCommerce Store API" };
      } catch {
        /* fall through */
      }
    }
  }

  // Product links on the homepage cost no extra request; prefer them when there are enough.
  const homeLinks = pick(extractLinks(homepageHtml, origin).map((l) => l.href).filter(looksLikeProductUrl));
  if (homeLinks.length >= max) return { urls: homeLinks, via: "homepage links" };
  if (platform !== "shopify") {
    const sm = await fromSitemap();
    if (sm) return sm;
  }
  if (homeLinks.length) return { urls: homeLinks, via: "homepage links" };
  return { urls: [], via: "none found" };
}

/** Picks `n` items spread evenly across the list (a fairer sample than the first n). */
export function spread<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(list[Math.floor((i * list.length) / n)]);
  return out;
}

/** Share of sampled products for which `pred` holds (0-1). */
function share(facts: ProductFacts[], pred: (f: ProductFacts) => number | boolean): number {
  if (!facts.length) return 0;
  return facts.reduce((s, f) => s + Number(pred(f)), 0) / facts.length;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function scoreProducts(d: ProductDetails): CategoryResult {
  const facts = d.samples.filter((s) => s.status >= 200 && s.status < 300).map((s) => s.facts);
  const n = facts.length;
  const items: ScoreItem[] = [];
  const add = (id: string, label: string, max: number, pred: (f: ProductFacts) => number | boolean, fixId: string, extra = "") => {
    const s = share(facts, pred);
    items.push({
      id,
      label,
      max,
      points: Math.round(max * s * 10) / 10,
      detail: n ? `${pct(s)} of ${n} sampled product${n === 1 ? "" : "s"}${extra}.` : noProductsDetail(d),
      fixId,
    });
  };
  const jsOnly = facts.filter((f) => !f.hasJsonLd && f.jsonLdByScript).length;
  add("structured-data", "Product structured data (JSON-LD)", 20, (f) => f.hasJsonLd, n ? "add-product-jsonld" : "product-urls",
    jsOnly ? `; ${jsOnly} add it only with JavaScript, which many agents don't run` : "");
  add("price", "Price and currency", 15, (f) => f.price && f.currency, "add-price");
  add("availability", "Stock availability", 10, (f) => f.availability, "add-availability");
  add("brand", "Brand", 10, (f) => f.brand, "add-brand");
  add("gtin", "Barcode (GTIN) or MPN", 10, (f) => (f.gtin ? 1 : f.mpn ? 0.5 : 0), "add-gtin", " (MPN alone counts half)");
  add("rating", "Ratings in page data", 10, (f) => f.rating, "add-ratings");
  add("attributes", "Color, size, material or other attributes", 10, (f) => f.attributes.length > 0, "add-attributes");
  add("description", "Description of 150+ characters", 5, (f) => f.descriptionLength >= 150, "longer-descriptions");
  add("image", "Image", 5, (f) => f.image, "add-images");
  add("offer-policies", "Return policy and shipping details in product data", 5, (f) => (Number(f.returnPolicy) + Number(f.shippingDetails)) / 2, "add-offer-policies");
  if (!n) for (const it of items) it.fixId = "product-urls";
  // No JSON-LD at all: every missing fact has the same root fix.
  else if (facts.every((f) => !f.hasJsonLd)) for (const it of items) it.fixId = "add-product-jsonld";
  return finish("productData", "Product data", 40, items);
}

function noProductsDetail(d: ProductDetails): string {
  if (!d.samples.length) return "No product pages found to check.";
  return `None of ${d.samples.length} product page(s) opened (HTTP ${d.samples.map((s) => s.status).join(", ")}).`;
}
