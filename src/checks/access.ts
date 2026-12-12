import { AGENT_PROBES, ROBOTS_AGENTS } from "../config.js";
import { getTitle } from "../html.js";
import type { FetchResult } from "../http.js";
import type { RobotsRules } from "../robots.js";
import type { AccessDetails, CategoryResult, Probe, ProbeSet, RobotsAgentRow, ScoreItem } from "../types.js";

export function robotsRows(rules: RobotsRules | undefined, productPath: string): RobotsAgentRow[] {
  return ROBOTS_AGENTS.map((a) => {
    if (!rules) return { ...a, homepageAllowed: true, productAllowed: true, matched: "none" as const };
    return {
      ...a,
      homepageAllowed: rules.isAllowed(a.token, "/"),
      productAllowed: rules.isAllowed(a.token, productPath),
      matched: rules.rulesFor(a.token).matched,
    };
  });
}

const CHALLENGE_TITLES = [
  /just a moment/i,
  /attention required/i,
  /access denied/i,
  /^403 forbidden/i,
  /request rejected/i,
  /security check/i,
  /are you a robot/i,
  /bot verification/i,
  /ddos-guard/i,
  /sgcaptcha/i,
  /pardon our interruption/i,
];
const CHALLENGE_BODY = [
  /cf-chl-(?:bypass|captcha|widget)|id="challenge-form"/i,
  /\.well-known\/sgcaptcha/i,
  /_Incapsula_Resource/i,
  /Your access to this site has been limited/i,
  /px-captcha/i,
  /captcha-delivery\.com/i,
];

/** True when a response is a bot challenge or block page rather than real content. */
export function looksLikeChallenge(r: FetchResult): boolean {
  if (!r.body) return false;
  const title = getTitle(r.body);
  if (CHALLENGE_TITLES.some((re) => re.test(title))) return true;
  return r.body.length < 60_000 && CHALLENGE_BODY.some((re) => re.test(r.body));
}

const usable = (r: FetchResult) => r.ok && !looksLikeChallenge(r);

/** Compares an agent's response with a browser's for the same URL. */
export function classifyProbe(browser: FetchResult, agent: FetchResult, agentName: string): Probe {
  if (agent.skipped) return { agent: agentName, status: 0, verdict: "not-tested", note: agent.error };
  if (!usable(browser)) {
    return {
      agent: agentName,
      status: agent.status,
      verdict: "inconclusive",
      note: `A browser was refused too (HTTP ${browser.status || browser.error}), so we can't tell agents apart.`,
    };
  }
  if (usable(agent)) return { agent: agentName, status: agent.status, verdict: "ok" };
  const why = agent.status === 0 ? agent.error ?? "no response" : looksLikeChallenge(agent) ? "a bot challenge page" : `HTTP ${agent.status}`;
  return { agent: agentName, status: agent.status, verdict: "blocked", note: `Got ${why} while a browser got HTTP ${browser.status}.` };
}

export function buildProbeSet(url: string, browser: FetchResult, agents: FetchResult[]): ProbeSet {
  return {
    url,
    browserStatus: browser.status,
    browserOk: usable(browser),
    agents: agents.map((a, i) => classifyProbe(browser, a, AGENT_PROBES[i]?.name ?? `agent-${i}`)),
  };
}

/** Password pages (Shopify), coming-soon / maintenance modes (WooCommerce, WordPress, others). */
export function detectPasswordPage(r: FetchResult): { protected: boolean; reason?: string } {
  let path = "";
  try {
    path = new URL(r.finalUrl).pathname;
  } catch {
    /* ignore */
  }
  if (r.status === 401) return { protected: true, reason: "The homepage asks for a login (HTTP 401)." };
  if (/\/password\/?$/.test(path)) return { protected: true, reason: "The homepage redirects to a password page." };
  const b = r.body;
  if (/template-password|password-page|id="password-login"|form[^>]+action="\/password"/i.test(b) && /shopify/i.test(b))
    return { protected: true, reason: "The store shows a password page." };
  if (/woocommerce-coming-soon|wp-block-woocommerce-coming-soon|class="[^"]*coming-soon-page/i.test(b))
    return { protected: true, reason: "The store is in coming-soon mode." };
  const title = getTitle(b);
  if (/\b(coming soon|opening soon|under construction|maintenance mode|site is under maintenance)\b/i.test(title))
    return { protected: true, reason: `The homepage title says "${title.slice(0, 80)}".` };
  if (r.status === 503 && /maintenance/i.test(b)) return { protected: true, reason: "The site is in maintenance mode (HTTP 503)." };
  return { protected: false };
}

function probeItem(id: string, label: string, set: ProbeSet | undefined, max: number, what: string): ScoreItem {
  if (!set) return { id, label, points: Math.round(max / 2), max, detail: `No ${what} to test.`, fixId: "unblock-agents" };
  const tested = set.agents.filter((a) => a.verdict !== "not-tested");
  if (!tested.length) return { id, label, points: Math.round(max / 2), max, detail: `Not tested (${set.agents[0]?.note ?? "skipped"}).`, fixId: "unblock-agents" };
  const blocked = tested.filter((a) => a.verdict === "blocked");
  const inconclusive = tested.filter((a) => a.verdict === "inconclusive");
  const share = (tested.length - blocked.length - inconclusive.length * 0.5) / tested.length;
  let detail: string;
  if (blocked.length) detail = `Turned away: ${blocked.map((a) => `${a.agent} (${a.note})`).join("; ")}`;
  else if (inconclusive.length) detail = inconclusive[0].note ?? "Inconclusive.";
  else detail = `${tested.map((a) => a.agent).join(", ")} got the same page as a browser.`;
  return { id, label, points: Math.round(max * share), max, detail, fixId: "unblock-agents" };
}

export function scoreAccess(d: AccessDetails): CategoryResult {
  const items: ScoreItem[] = [];
  items.push({
    id: "open-store",
    label: "Store is open (no password or coming-soon page)",
    points: d.passwordProtected ? 0 : 10,
    max: 10,
    detail: d.passwordProtected ? d.passwordReason ?? "Password protected." : "The storefront is public.",
    fixId: "remove-password",
  });
  const counted = d.robots.filter((r) => r.counted);
  const allowed = counted.filter((r) => r.homepageAllowed && r.productAllowed);
  const blockedNames = counted.filter((r) => !(r.homepageAllowed && r.productAllowed)).map((r) => r.token);
  items.push({
    id: "robots",
    label: "robots.txt lets shopping and search agents in",
    points: Math.round((30 * allowed.length) / counted.length),
    max: 30,
    detail: !d.robotsFound
      ? "No robots.txt (everything allowed)."
      : blockedNames.length
        ? `Blocked in robots.txt: ${blockedNames.join(", ")}.`
        : `All ${counted.length} shopping and search agents are allowed.`,
    fixId: "robots-allow-agents",
  });
  items.push(probeItem("homepage-agents", "Homepage opens for AI agents like for a browser", d.homepage, 30, "homepage"));
  const productTested = d.product?.agents.some((a) => a.verdict !== "not-tested");
  if (productTested) {
    items.push(probeItem("product-agents", "Product page opens for AI agents like for a browser", d.product, 30, "product page"));
  } else {
    const home = items[items.length - 1];
    items.push({ ...home, id: "product-agents", label: "Product page opens for AI agents like for a browser", detail: "No product page to test; counted the same as the homepage." });
  }
  if (d.passwordProtected) for (const it of items) it.points = 0;
  return finish("access", "Access", 30, items);
}

export function finish(id: CategoryResult["id"], name: string, weight: number, items: ScoreItem[]): CategoryResult {
  const max = items.reduce((s, i) => s + i.max, 0);
  const pts = items.reduce((s, i) => s + i.points, 0);
  return { id, name, weight, score: max ? Math.round((100 * pts) / max) : 0, items };
}
