import { buildProbeSet, detectPasswordPage, looksLikeChallenge, robotsRows, scoreAccess } from "./checks/access.js";
import { AGENT_FILES, analyzeAgentFile, scoreAgentFiles } from "./checks/agentFiles.js";
import { analyzePolicyPage, policyCandidates, scorePolicies, type PolicyKind } from "./checks/policies.js";
import { discoverProducts, scoreProducts } from "./checks/products.js";
import {
  AGENT_PROBES,
  BASE_REQUEST_BUDGET,
  BROWSER_UA,
  DEFAULT_MAX_PRODUCTS,
  MAX_PRODUCTS_LIMIT,
  REPO_URL,
  USER_AGENT,
  VERSION,
} from "./config.js";
import { buildFixes } from "./fixes.js";
import { extractLinks } from "./html.js";
import { type FetchLike, Fetcher, type FetchResult, isHtml } from "./http.js";
import { emptyFacts, productFactsFromHtml } from "./jsonld.js";
import { detectPlatform, PLATFORM_NAMES } from "./platform.js";
import { RobotsRules } from "./robots.js";
import type { AccessDetails, CategoryResult, CheckResult, PolicyPage, ProductSample, ProbeSet } from "./types.js";

export interface CheckOptions {
  maxProducts?: number;
  timeoutMs?: number;
  /** Inject a fetch implementation (tests). */
  fetchImpl?: FetchLike;
  /** Called with short progress messages. */
  onProgress?: (msg: string) => void;
}

export function normalizeUrl(input: string): URL {
  let s = input.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) && !/^https?:\/\//i.test(s)) throw new Error(`Unsupported URL: ${input}`);
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  const u = new URL(s);
  if (!/^https?:$/.test(u.protocol)) throw new Error(`Unsupported URL: ${input}`);
  u.hash = "";
  return u;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

const usable = (r: FetchResult) => r.ok && !looksLikeChallenge(r);

export function overallScore(categories: CategoryResult[]): number {
  return Math.round(categories.reduce((s, c) => s + (c.score * c.weight) / 100, 0));
}

/** Runs every check against a store and returns scores, details and ranked fixes. */
export async function checkStore(input: string, opts: CheckOptions = {}): Promise<CheckResult> {
  const progress = opts.onProgress ?? (() => {});
  const maxProducts = Math.min(Math.max(1, Math.floor(opts.maxProducts ?? DEFAULT_MAX_PRODUCTS)), MAX_PRODUCTS_LIMIT);
  const f = new Fetcher({
    fetchImpl: opts.fetchImpl,
    timeoutMs: opts.timeoutMs,
    budget: BASE_REQUEST_BUDGET + Math.max(0, maxProducts - DEFAULT_MAX_PRODUCTS),
  });
  const notes: string[] = [];
  const start = normalizeUrl(input);

  // 1. Homepage (our own user agent) and robots.txt.
  progress("Reading robots.txt and the homepage");
  let robotsRes = await f.get(`${start.origin}/robots.txt`, { accept: "text/plain,*/*" });
  if ([403, 429, 503].includes(robotsRes.status) || robotsRes.status === 0) {
    const retry = await f.get(`${start.origin}/robots.txt`, { ua: BROWSER_UA, accept: "text/plain,*/*" });
    if (retry.ok) robotsRes = retry;
  }
  const robotsFound = robotsRes.ok && !isHtml(robotsRes) && robotsRes.body.trim().length > 0;
  const robots = robotsFound ? new RobotsRules(robotsRes.body) : undefined;
  f.robots = robots;

  let home = await f.get(start.toString());
  let origin = start.origin;
  try {
    origin = new URL(home.finalUrl).origin;
  } catch {
    /* keep */
  }
  const homeBrowser = await f.get(start.toString(), { ua: BROWSER_UA });
  // If our own user agent is refused but a browser gets in, read content as a browser so the
  // rest of the report is still useful (and say so).
  let contentUa = USER_AGENT;
  if (!usable(home) && usable(homeBrowser)) {
    contentUa = BROWSER_UA;
    notes.push(
      `The store refused agent-ready's own user agent (${home.status ? `HTTP ${home.status}` : home.error}); content was read with a browser user agent. Unknown agents are likely refused too.`,
    );
    home = homeBrowser;
    try {
      origin = new URL(home.finalUrl).origin;
    } catch {
      /* keep */
    }
  }
  if (!usable(home) && !usable(homeBrowser)) {
    notes.push(`The homepage didn't load for us (${home.status ? `HTTP ${home.status}` : home.error}). Results are partial.`);
  }
  const platform = detectPlatform(home.body, home.headers);
  const password = detectPasswordPage(home);

  // 2. Same homepage as AI agents.
  progress("Testing the homepage with AI agent user agents");
  const homeAgents: FetchResult[] = [];
  for (const a of AGENT_PROBES) homeAgents.push(await f.get(start.toString(), { ua: a.ua }));
  const homepageProbe = buildProbeSet(start.toString(), homeBrowser, homeAgents);

  // 3. Agent files (cheap, fixed number of requests).
  progress("Looking for agent files");
  const agentFiles = await mapLimit(AGENT_FILES, 2, async (def) =>
    analyzeAgentFile(def.id, await f.get(origin + def.path, { ua: contentUa, accept: def.kind === "json" ? "application/json,*/*" : "text/plain,text/markdown,*/*" }), platform),
  );

  // 4. Products.
  progress("Finding product pages");
  const discovery = password.protected
    ? { urls: [] as string[], via: "store is password protected" }
    : await discoverProducts(f, origin, platform, home.body, robots?.sitemaps ?? [], maxProducts, contentUa);
  progress(`Reading ${discovery.urls.length} product page(s)`);
  const samples: ProductSample[] = await mapLimit(discovery.urls, 2, async (url) => {
    const r = await f.get(url, { ua: contentUa });
    return { url, status: r.status, facts: r.ok && isHtml(r) ? productFactsFromHtml(r.body) : emptyFacts() };
  });
  if (!discovery.urls.length && !password.protected)
    notes.push(
      platform === "other"
        ? "No store platform detected and no product pages found: this site may not be an online store, so product data and policies could not be checked."
        : "No product pages found; product data could not be checked.",
    );
  const skippedByRobots = f.log.filter((l) => l.skipped === "robots").length;

  let productProbe: ProbeSet | undefined;
  const firstProduct = samples.find((s) => s.status >= 200 && s.status < 300)?.url ?? discovery.urls[0];
  if (firstProduct) {
    progress("Testing a product page with AI agent user agents");
    const pb = await f.get(firstProduct, { ua: BROWSER_UA });
    const pa: FetchResult[] = [];
    for (const a of AGENT_PROBES) pa.push(await f.get(firstProduct, { ua: a.ua }));
    productProbe = buildProbeSet(firstProduct, pb, pa);
  }

  // 5. Policies.
  progress("Reading returns and shipping policies");
  const links = extractLinks(home.body, origin);
  const policy = async (kind: PolicyKind): Promise<PolicyPage> => {
    const tried: string[] = [];
    let best: Omit<PolicyPage, "tried"> = { kind, status: 0, found: false, readable: false, textLength: 0 };
    for (const url of policyCandidates(kind, links, platform, origin).slice(0, 3)) {
      const r = await f.get(url, { ua: contentUa });
      if (r.skipped) break;
      tried.push(url);
      const a = analyzePolicyPage(kind, r);
      if (a.readable) {
        best = a;
        break;
      }
      if (a.found && !best.found) best = a;
    }
    return { ...best, tried };
  };
  const returns = await policy("returns");
  const shipping = await policy("shipping");

  // 6. Score.
  let productPath = "/products/example";
  try {
    if (firstProduct) productPath = new URL(firstProduct).pathname;
  } catch {
    /* keep */
  }
  const access: AccessDetails = {
    robotsStatus: robotsRes.status,
    robotsFound,
    robots: robotsRows(robots, productPath),
    passwordProtected: password.protected,
    passwordReason: password.reason,
    homepage: homepageProbe,
    product: productProbe,
  };
  const products = { discoveredVia: discovery.via, found: discovery.urls.length, samples };
  const categories = {
    access: scoreAccess(access),
    productData: scoreProducts(products),
    policies: scorePolicies(returns, shipping),
    agentFiles: scoreAgentFiles(agentFiles),
  };
  const list = Object.values(categories);
  if (skippedByRobots) notes.push(`${skippedByRobots} URL(s) skipped because robots.txt disallows them for agent-ready.`);
  const overBudget = f.log.filter((l) => l.skipped === "budget").length;
  if (overBudget) notes.push(`${overBudget} request(s) skipped to stay within the request budget.`);

  return {
    tool: { name: "agent-ready", version: VERSION, url: REPO_URL },
    input,
    url: start.toString(),
    origin,
    checkedAt: new Date().toISOString(),
    platform,
    platformName: PLATFORM_NAMES[platform],
    score: overallScore(list),
    categories,
    fixes: buildFixes(list, platform),
    details: { access, products, policies: { returns, shipping }, agentFiles },
    requests: f.requests,
    notes,
  };
}
