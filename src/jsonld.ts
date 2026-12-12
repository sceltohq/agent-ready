import { decodeEntities, htmlToText } from "./html.js";

type Node = Record<string, unknown>;

/** All JSON-LD nodes on a page, with @graph and arrays flattened. Bad blocks are skipped. */
export function extractJsonLd(html: string): Node[] {
  const out: Node[] = [];
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const raw = m[1]
      .replace(/^\s*<!\[CDATA\[/, "")
      .replace(/\]\]>\s*$/, "")
      .replace(/^\s*<!--/, "")
      .replace(/-->\s*$/, "")
      .trim();
    if (!raw) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      try {
        // Common breakage: raw newlines/tabs inside strings.
        parsed = JSON.parse(raw.replace(/[\n\r\t]+/g, " "));
      } catch {
        continue;
      }
    }
    flatten(parsed, out);
  }
  return out;
}

function flatten(v: unknown, out: Node[]): void {
  if (Array.isArray(v)) {
    for (const x of v) flatten(x, out);
    return;
  }
  if (!v || typeof v !== "object") return;
  const node = v as Node;
  if (Array.isArray(node["@graph"])) flatten(node["@graph"], out);
  if (node["@type"]) out.push(node);
}

function types(n: Node): string[] {
  const t = n["@type"];
  const arr = Array.isArray(t) ? t : [t];
  return arr.filter((x): x is string => typeof x === "string").map((x) => x.replace(/^.*[/#]/, ""));
}

const asArray = <T>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

const nonEmpty = (v: unknown): boolean =>
  v != null && !(typeof v === "string" && v.trim() === "") && !(Array.isArray(v) && v.length === 0);

export interface ProductFacts {
  hasJsonLd: boolean;
  name?: string;
  price: boolean;
  currency: boolean;
  availability: boolean;
  /** Any GTIN (gtin, gtin8/12/13/14). */
  gtin: boolean;
  mpn: boolean;
  brand: boolean;
  rating: boolean;
  image: boolean;
  descriptionLength: number;
  /** color / size / material / additionalProperty (on the product or its variants). */
  attributes: string[];
  returnPolicy: boolean;
  shippingDetails: boolean;
  /** No JSON-LD in the HTML, but a script appears to add it in the browser. */
  jsonLdByScript: boolean;
}

export const emptyFacts = (): ProductFacts => ({
  hasJsonLd: false,
  price: false,
  currency: false,
  availability: false,
  gtin: false,
  mpn: false,
  brand: false,
  rating: false,
  image: false,
  descriptionLength: 0,
  attributes: [],
  returnPolicy: false,
  shippingDetails: false,
  jsonLdByScript: false,
});

/** Reads the facts an agent can get from a product page's JSON-LD (Product or ProductGroup). */
export function productFactsFromHtml(html: string): ProductFacts {
  const nodes = extractJsonLd(html);
  const products = nodes.filter((n) => types(n).some((t) => t === "Product" || t === "ProductGroup" || t === "IndividualProduct"));
  const facts = emptyFacts();
  if (!products.length) {
    // "ld+json" mentioned more often than there are ld+json script tags: a script builds it in the browser.
    const mentions = (html.match(/ld\+json/gi) ?? []).length;
    const tags = (html.match(/<script\b[^>]*ld\+json[^>]*>/gi) ?? []).length;
    facts.jsonLdByScript = mentions > tags;
    return facts;
  }
  facts.hasJsonLd = true;
  // Variants count as part of the product.
  const all: Node[] = [];
  for (const p of products) {
    all.push(p);
    for (const v of asArray(p.hasVariant as Node | Node[])) if (v && typeof v === "object") all.push(v);
  }
  const offers: Node[] = [];
  for (const p of all) {
    for (const o of asArray(p.offers as Node | Node[])) {
      if (!o || typeof o !== "object") continue;
      offers.push(o);
      for (const inner of asArray(o.offers as Node | Node[])) if (inner && typeof inner === "object") offers.push(inner);
    }
  }
  const main = products[0];
  facts.name = typeof main.name === "string" ? decodeEntities(main.name) : undefined;
  const any = (pred: (n: Node) => boolean, list: Node[] = all) => list.some(pred);

  facts.price = any((o) => {
    const ps = asArray(o.priceSpecification as Node | Node[]);
    return nonEmpty(o.price) || nonEmpty(o.lowPrice) || ps.some((s) => s && nonEmpty((s as Node).price));
  }, offers);
  facts.currency = any((o) => {
    const ps = asArray(o.priceSpecification as Node | Node[]);
    return nonEmpty(o.priceCurrency) || ps.some((s) => s && nonEmpty((s as Node).priceCurrency));
  }, offers);
  facts.availability = any((o) => nonEmpty(o.availability), offers);
  const gtinKeys = ["gtin", "gtin8", "gtin12", "gtin13", "gtin14", "isbn"];
  facts.gtin = any((n) => gtinKeys.some((k) => nonEmpty(n[k])), [...all, ...offers]);
  facts.mpn = any((n) => nonEmpty(n.mpn), [...all, ...offers]);
  facts.brand = any((n) => {
    const b = n.brand;
    if (typeof b === "string") return b.trim() !== "";
    return asArray(b as Node | Node[]).some((x) => x && typeof x === "object" && nonEmpty((x as Node).name));
  });
  facts.rating = any((n) => {
    const r = n.aggregateRating as Node | undefined;
    return !!r && typeof r === "object" && nonEmpty(r.ratingValue) && Number(r.ratingCount ?? r.reviewCount ?? 1) > 0;
  });
  facts.image = any((n) => nonEmpty(n.image));
  const desc = all.map((n) => (typeof n.description === "string" ? htmlToText(n.description) : "")).sort((a, b) => b.length - a.length)[0] ?? "";
  facts.descriptionLength = desc.length;
  const attrs = new Set<string>();
  for (const n of all) {
    for (const k of ["color", "size", "material", "pattern", "audience", "suggestedGender"]) if (nonEmpty(n[k])) attrs.add(k);
    if (asArray(n.additionalProperty as Node | Node[]).length) attrs.add("additionalProperty");
  }
  facts.attributes = [...attrs].sort();
  facts.returnPolicy = any((n) => nonEmpty(n.hasMerchantReturnPolicy), [...all, ...offers, ...nodes]);
  facts.shippingDetails = any((n) => nonEmpty(n.shippingDetails), [...all, ...offers]);
  return facts;
}
