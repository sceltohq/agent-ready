import { decodeEntities, getTitle, htmlToText, type Link } from "../html.js";
import { type FetchResult, isHtml } from "../http.js";
import type { Platform } from "../platform.js";
import type { CategoryResult, PolicyPage, ScoreItem } from "../types.js";
import { finish } from "./access.js";

export type PolicyKind = "returns" | "shipping";

const LINK_RE: Record<PolicyKind, RegExp> = {
  returns: /return|refund|exchange|devoluc|devoluç|reembolso|troca|cambios/i,
  shipping: /shipping|delivery|envio|envío|entrega|frete|despacho/i,
};
const TEXT_RE: Record<PolicyKind, RegExp> = {
  returns: /\b(returns?|refunds?|exchanges?|devoluci[oó]n|devolu[cç][aã]o|reembolso|troca)\b/i,
  shipping: /\b(shipping|ship|delivery|deliver|dispatch|env[ií]o|entrega|frete)\b/i,
};
const PLATFORM_PATHS: Partial<Record<Platform, Record<PolicyKind, string[]>>> = {
  shopify: { returns: ["/policies/refund-policy"], shipping: ["/policies/shipping-policy"] },
  woocommerce: { returns: ["/refund_returns/"], shipping: ["/shipping/"] },
  tiendanube: { returns: ["/politica-de-devolucion/"], shipping: ["/envios/"] },
};
const COMMON_PATHS: Record<PolicyKind, string[]> = {
  returns: ["/returns", "/return-policy", "/refund-policy", "/pages/returns", "/pages/return-policy", "/pages/returns-exchanges"],
  shipping: ["/shipping", "/shipping-policy", "/pages/shipping", "/pages/shipping-policy", "/delivery"],
};

/** Ordered candidate URLs for a policy page: platform path, then footer/nav links, then common paths. */
export function policyCandidates(kind: PolicyKind, links: Link[], platform: Platform, origin: string): string[] {
  const out: string[] = [];
  const push = (u: string) => {
    if (!out.includes(u)) out.push(u);
  };
  for (const p of PLATFORM_PATHS[platform]?.[kind] ?? []) push(origin + p);
  const scored = links
    .filter((l) => {
      let path = "";
      try {
        path = new URL(l.href).pathname;
      } catch {
        return false;
      }
      if (/\/(account|cart|checkout|login|cdn|products?|collections)\b/i.test(path)) return false;
      return LINK_RE[kind].test(path) || LINK_RE[kind].test(l.text);
    })
    .map((l) => ({ l, s: (LINK_RE[kind].test(l.text) ? 2 : 0) + (/polic/i.test(l.href + l.text) ? 1 : 0) }))
    .sort((a, b) => b.s - a.s);
  for (const { l } of scored) push(l.href);
  for (const p of COMMON_PATHS[kind]) push(origin + p);
  return out;
}

/** Text an agent can read without scripts, minus site chrome (nav, header, footer). */
export function mainText(html: string): string {
  return htmlToText(html.replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " "));
}

const WORD_NUMBERS: Record<string, number> = {
  seven: 7, ten: 10, fourteen: 14, fifteen: 15, "twenty-one": 21, thirty: 30, "forty-five": 45, sixty: 60, ninety: 90, "one hundred": 100,
  hundred: 100, "three hundred sixty-five": 365, "365": 365,
};

/** Return window in days, if the returns text states one. */
export function findReturnWindow(text: string): number | undefined {
  const t = decodeEntities(text);
  const num = t.match(/\b(\d{1,3})\s*(?:-|\s)?\s*(?:\(\d{1,3}\)\s*)?(?:calendar\s+|business\s+|working\s+|natural\s+)?(?:days?|d[ií]as|dias)\b/i);
  if (num) {
    const n = Number(num[1]);
    if (n > 0 && n <= 400) return n;
  }
  const word = t.match(/\b(seven|ten|fourteen|fifteen|twenty-one|thirty|forty-five|sixty|ninety|one hundred|hundred)\s*(?:\(\d{1,3}\)\s*)?(?:calendar\s+|business\s+|working\s+)?days?\b/i);
  if (word) return WORD_NUMBERS[word[1].toLowerCase()];
  return undefined;
}

export function analyzePolicyPage(kind: PolicyKind, r: FetchResult): Omit<PolicyPage, "tried"> {
  const base = { kind, url: r.finalUrl || r.url, status: r.status, found: false, readable: false, textLength: 0 } as Omit<PolicyPage, "tried">;
  if (!r.ok || !isHtml(r)) return base;
  const text = mainText(r.body);
  const title = getTitle(r.body);
  const topical = TEXT_RE[kind].test(title) || TEXT_RE[kind].test(text.slice(0, 2000));
  if (!topical && !LINK_RE[kind].test(new URL(base.url!).pathname)) return base;
  base.found = true;
  base.textLength = text.length;
  base.readable = text.length >= 250 && TEXT_RE[kind].test(text);
  if (kind === "returns" && base.readable) base.windowDays = findReturnWindow(text);
  return base;
}

export function scorePolicies(returns: PolicyPage, shipping: PolicyPage): CategoryResult {
  const pageItem = (p: PolicyPage, id: string, label: string, fixId: string): ScoreItem => ({
    id,
    label,
    max: 40,
    points: p.readable ? 40 : 0,
    detail: p.readable
      ? `Readable at ${p.url} (${p.textLength} characters without JavaScript).`
      : p.found
        ? `Found ${p.url}, but its text isn't in the HTML (it needs JavaScript to show).`
        : `No ${p.kind} page found (tried ${p.tried.length} URL${p.tried.length === 1 ? "" : "s"}).`,
    fixId,
  });
  const items: ScoreItem[] = [
    pageItem(returns, "returns-readable", "Returns policy readable without JavaScript", "returns-page"),
    {
      id: "returns-window",
      label: "Returns policy states a window in days",
      max: 20,
      points: returns.windowDays ? 20 : 0,
      detail: returns.windowDays
        ? `States ${returns.windowDays} days.`
        : returns.readable
          ? "No return window in days found in the text."
          : "No readable returns policy to check.",
      fixId: "returns-window",
    },
    pageItem(shipping, "shipping-readable", "Shipping policy readable without JavaScript", "shipping-page"),
  ];
  return finish("policies", "Policies", 15, items);
}
