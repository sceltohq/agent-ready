/**
 * Project-wide constants.
 *
 * ORG is the GitHub org. It also appears in package.json, server.json, action.yml and docs; to move
 * the project, replace it everywhere with one command:
 *   grep -rl sceltohq --exclude-dir=node_modules --exclude-dir=.git . | xargs perl -pi -e 's/sceltohq/new-org/g'
 */
export const ORG = "sceltohq";
export const VERSION = "0.1.1";
export const REPO_URL = `https://github.com/${ORG}/agent-ready`;
export const USER_AGENT = `agent-ready/${VERSION} (+${REPO_URL})`;
/** Token this crawler matches in robots.txt groups. */
export const ROBOTS_TOKEN = "agent-ready";
export const HOSTED_CHECK_URL = "https://getscelto.com/check";
export const SCELTO_URL = "https://getscelto.com";

/** A desktop browser user agent, used only as the baseline for block detection. */
export const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * User agents of assistants that fetch pages for shoppers. Used to test whether a
 * firewall or CDN treats them differently from a browser.
 */
export const AGENT_PROBES: { name: string; ua: string }[] = [
  {
    name: "ChatGPT-User",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  },
  {
    name: "Meta-ExternalAgent",
    ua: "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
  },
  {
    name: "Claude-User",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  },
];

/** robots.txt tokens we report on. `counted: false` = model-training opt-outs (reported, not scored). */
export const ROBOTS_AGENTS: { token: string; counted: boolean; note: string }[] = [
  { token: "OAI-SearchBot", counted: true, note: "ChatGPT search results" },
  { token: "ChatGPT-User", counted: true, note: "ChatGPT opening a page for a user" },
  { token: "GPTBot", counted: false, note: "OpenAI model training" },
  { token: "PerplexityBot", counted: true, note: "Perplexity search index" },
  { token: "Perplexity-User", counted: true, note: "Perplexity opening a page for a user" },
  { token: "ClaudeBot", counted: false, note: "Anthropic model training" },
  { token: "Claude-User", counted: true, note: "Claude opening a page for a user" },
  { token: "Claude-SearchBot", counted: true, note: "Claude search results" },
  { token: "Google-Extended", counted: true, note: "Gemini apps and grounding" },
  { token: "Applebot-Extended", counted: false, note: "Apple model training" },
  { token: "Meta-ExternalAgent", counted: true, note: "Meta AI crawler" },
  { token: "Meta-ExternalFetcher", counted: true, note: "Meta AI opening a page for a user" },
  { token: "Bingbot", counted: true, note: "Bing search" },
  { token: "Googlebot", counted: true, note: "Google Search and AI Overviews" },
];

export const DEFAULT_MAX_PRODUCTS = 5;
export const MAX_PRODUCTS_LIMIT = 20;
export const DEFAULT_TIMEOUT_MS = 12000;
/** Base request budget per check; grows by one per product above the default. */
export const BASE_REQUEST_BUDGET = 30;
