# agent-ready

[![npm](https://img.shields.io/npm/v/agent-ready.svg)](https://www.npmjs.com/package/agent-ready)
[![CI](https://github.com/sceltohq/agent-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/sceltohq/agent-ready/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Can AI shopping agents get into your store and read it?**

`agent-ready` checks an online store the way shoppers' AI agents (ChatGPT, Gemini, Muse, Grok Bot, Dot by OpenAI, Claude Duet, Perplexity) meet it: can they get in, read the product facts and policies, and find the agent files? You get a 0-100 score, four subscores and a ranked list of fixes in plain language, tailored to Shopify, WooCommerce, Wix or Tiendanube/Nuvemshop.

```bash
npx agent-ready https://your-store.com
```

It runs locally, uses public pages only, and needs no account or API key.

> The score shows **how ready** a store is and **what agents can read**. It does not predict how any assistant ranks or recommends stores.

Don't want to install anything? Use the free hosted check at **[getscelto.com/check](https://getscelto.com/check)**.

## Why it matters

Shoppers now ask AI assistants what to buy. Before an assistant can suggest a product, it has to get into the store and read its facts: price, stock, brand, barcode, sizes, the returns window. Most stores are missing some of that. From the Scelto store readiness census of 891 Shopify and WooCommerce stores (November 2026):

- **4.3%** of stores have every product fact Muse filters on (n = 891 stores).
- **19.8%** of WooCommerce stores turn away an AI assistant that a normal browser gets through, usually through firewall or bot rules (n = 258 WooCommerce stores).
- **86.5%** of stores don't put product ratings in the page data that agents read (n = 891 stores).

Source: [Scelto, AI shopping assistant statistics](https://getscelto.com/ai-shopping-statistics) (Scelto store readiness census, November 2026).

## What it checks

| Category | Weight | What we check |
| --- | ---: | --- |
| **Access** | 30% | robots.txt rules for 14 AI and search agents; whether the homepage and a product page open for AI agent user agents (ChatGPT-User, Meta-ExternalAgent, Claude-User) the same as for a browser (a firewall/CDN block is a big fix); password, coming-soon and maintenance pages. |
| **Product data** | 40% | Finds product pages (Shopify products sitemap or `/products.json`, WooCommerce Store API, `sitemap.xml`, homepage links) and reads JSON-LD `Product`/`ProductGroup` on up to 5 of them: name, price + currency, availability, GTIN/MPN, brand, aggregateRating, image, description length, color/size/material/additionalProperty, hasMerchantReturnPolicy/shippingDetails. Flags JSON-LD that only JavaScript adds. |
| **Policies** | 15% | Finds the returns/refund and shipping pages (platform paths, footer links, common paths), checks their text is in the HTML (readable without JavaScript) and whether the returns policy states a window in days. |
| **Agent files** | 15% | `/llms.txt`, `/.well-known/ucp` (UCP profile), `/agents.md`, `/.well-known/poppy.json` (Poppy), `/.well-known/agent-card.json` (A2A). Notes files the platform generates (Shopify adds UCP, agents.md and Poppy). |

It also detects the platform (Shopify, WooCommerce, Wix, Tiendanube/Nuvemshop, other) to tailor every fix.

## Install and use

Requires Node.js 20 or newer.

```bash
npx agent-ready <store-url> [options]

# or install globally
npm install -g agent-ready
agent-ready your-store.com
```

| Option | What it does |
| --- | --- |
| `--json` | Print the full result as JSON |
| `--badge <file.svg>` | Write an SVG badge (`agent-ready \| 82/100`) |
| `--max-products <n>` | Product pages to sample (default 5, max 20) |
| `--min-score <n>` | Exit with code 1 when the score is below `n` (for CI) |
| `--timeout <ms>` | Per-request timeout (default 12000) |
| `--all` | Show every fix, not just the top 7 |
| `--verbose` | Show every scored item |
| `--no-color` | Plain output |

Other commands:

```bash
npx agent-ready explain            # list fix ids
npx agent-ready explain add-gtin   # why it matters and how, for every platform
npx agent-ready mcp                # MCP server (stdio); add --http 8787 for Streamable HTTP
```

Exit codes: `0` ok, `1` score below `--min-score`, `2` usage or network error.

### Sample output

An example WooCommerce store (illustrative):

```text
agent-ready 0.1.0  https://example-store.com
Platform: WooCommerce · 21 requests

  Score  60/100  (partly ready: how much of this store AI shopping agents can get into and read)

  Access         90/100  ##################..  weight 30%
  Product data   55/100  ###########.........  weight 40%
  Policies       40/100  ########............  weight 15%
  Agent files    35/100  #######.............  weight 15%

Top fixes  (ranked by points they can add)
  1. Publish a shipping policy readable without JavaScript [high, +6]
     Found: Shipping policy readable without JavaScript: No shipping page found (tried 3 URLs).
     Fix:   Create a Shipping page with plain text and link it in the footer.
     More:  npx agent-ready explain shipping-page
  2. Add the brand to every product [medium, +4]
     Found: Brand: 0% of 1 sampled product.
     Fix:   Use WooCommerce Brands (Products > Brands) or your SEO plugin's brand setting.
     More:  npx agent-ready explain add-brand
  3. Add barcodes (GTIN) to products [medium, +4]
     Found: Barcode (GTIN) or MPN: 0% of 1 sampled product (MPN alone counts half).
     Fix:   Use the 'GTIN, UPC, EAN or ISBN' field in Product data > Inventory (WooCommerce 9.2+); it goes into the structured data.
     More:  npx agent-ready explain add-gtin
  ...
  7. Stop your firewall or CDN from turning AI agents away [medium, +3]
     Found: Product page opens for AI agents like for a browser: Turned away: Meta-ExternalAgent
            (Got a bot challenge page while a browser got HTTP 200.)
     Fix:   Security plugins (Wordfence, host-level bot protection such as SiteGround's, Cloudflare Bot Fight Mode)
            are the usual cause. Allow ChatGPT-User, OAI-SearchBot, Claude-User, Perplexity-User,
            Meta-ExternalAgent and Meta-ExternalFetcher, or ask your host to.

The score shows what agents can read, not how they rank or recommend stores.
Free hosted check: https://getscelto.com/check · Powered by Scelto (https://getscelto.com)
```

## Scoring

The overall score is the weighted sum of four category scores (each 0-100). Every point maps to one fix, and fixes are ranked by the overall points they can add.

**Access (30%)**

| Item | Points |
| --- | ---: |
| Store is open (no password / coming-soon page). If closed, the whole category scores 0. | 10 |
| robots.txt allows the 11 shopping and search agents (share allowed on both `/` and a product path) | 30 |
| Homepage: AI agent user agents get what a browser gets (share of 3 agents; "inconclusive" counts half) | 30 |
| Product page: same test | 30 |

Tracked in robots.txt: OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-User, Claude-SearchBot, Google-Extended, Meta-ExternalAgent, Meta-ExternalFetcher, Bingbot, Googlebot (scored), plus GPTBot, ClaudeBot and Applebot-Extended (reported, not scored: they are model-training opt-outs and blocking them is a business choice).

**Product data (40%)**: each item scores by the share of sampled products that have it.

| Item | Points |
| --- | ---: |
| Product JSON-LD in the HTML | 20 |
| Price and currency | 15 |
| Availability | 10 |
| Brand | 10 |
| GTIN (MPN alone counts half) | 10 |
| aggregateRating | 10 |
| Color, size, material or additionalProperty | 10 |
| Description of 150+ characters | 5 |
| Image | 5 |
| hasMerchantReturnPolicy and shippingDetails (half each) | 5 |

**Policies (15%)**: returns policy readable without JavaScript 40, return window in days 20, shipping policy readable without JavaScript 40.

**Agent files (15%)**: llms.txt 35, UCP profile 25, agents.md 20, Poppy manifest 10, A2A agent card 10.

Labels: 85+ ready, 70-84 mostly ready, 50-69 partly ready, below 50 not ready.

## How it behaves

- **Polite.** About 30 requests per check (one more per product above 5), a 12 s timeout per request, at most 2 at a time, cached per URL. Every request that reads content identifies itself as `agent-ready/<version> (+https://github.com/sceltohq/agent-ready)`.
- **Respects robots.txt** for its own requests: paths disallowed for `agent-ready` (or `*`) are skipped and reported.
- **Agent comparison.** To test firewall and CDN rules, it requests the homepage and one product page with a browser user agent and with three AI agent user agents, and compares the answers. That is the only time it sends another user agent. If the store refuses agent-ready's own user agent but lets a browser in, it says so and reads content with the browser user agent so the report is still useful.
- **Deterministic.** No AI model, no headless browser: it reads what the server sends, as most agents do.

## Badge

```bash
npx agent-ready https://your-store.com --badge agent-ready.svg
```

Commit the SVG (or publish it with your site) and embed it:

```markdown
[![agent-ready](./agent-ready.svg)](https://github.com/sceltohq/agent-ready)
```

```html
<a href="https://github.com/sceltohq/agent-ready"><img src="/agent-ready.svg" alt="agent-ready score"></a>
<a href="https://getscelto.com/check">Check your store for free</a>
```

Colors: 90+ green, 75+ light green, 60+ yellow-green, 40+ orange, below 40 red.

## GitHub Action

Check your store on a schedule or after theme deploys. The action writes a summary table to the job page and fails when the score drops below `min-score`.

```yaml
# .github/workflows/agent-ready.yml
name: agent-ready
on:
  schedule:
    - cron: "0 7 * * 1"   # Mondays
  workflow_dispatch:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: sceltohq/agent-ready@v0
        id: agent
        with:
          url: https://your-store.com
          min-score: 70
          # max-products: 5
          # badge: agent-ready.svg
      - run: echo "Score ${{ steps.agent.outputs.score }}"
```

Inputs: `url` (required), `min-score` (default 0 = never fail), `max-products` (default 5), `badge`, `version` (default `latest`). Outputs: `score`, `json` (path to the full result).

## MCP server

`agent-ready mcp` runs a Model Context Protocol server with two tools:

- `check_store(url, max_products?)`: runs the check; returns a Markdown summary, the full JSON and `structuredContent`.
- `explain_fix(fix_id)`: why a fix matters and how to do it on each platform.

**Claude Desktop** (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "agent-ready": {
      "command": "npx",
      "args": ["-y", "agent-ready", "mcp"]
    }
  }
}
```

**Claude Code**:

```bash
claude mcp add agent-ready -- npx -y agent-ready mcp
```

**ChatGPT (developer mode)**: ChatGPT connects to remote MCP servers over HTTPS. Run the server in HTTP mode and expose it with a tunnel of your choice:

```bash
npx -y agent-ready mcp --http 8787      # serves http://127.0.0.1:8787/mcp
# then expose it, e.g.: cloudflared tunnel --url http://localhost:8787
```

In ChatGPT, turn on developer mode (Settings > Apps > Advanced settings), create an app/connector with the tunnel URL ending in `/mcp`, no authentication.

The server is also described in [`server.json`](server.json) for the official MCP Registry as `io.github.sceltohq/agent-ready`.

## Use it in Claude Code

The repo includes a Claude Code skill, [`skills/agent-ready/SKILL.md`](skills/agent-ready/SKILL.md). Ask "check my store for AI agents" or "is my Shopify store agent ready?" and Claude runs the check, explains the score and walks you through the top fixes for your platform, offering to draft the llms.txt, robots.txt rules or JSON-LD for you.

**Option A: plugin marketplace** (skill + MCP server):

```text
/plugin marketplace add sceltohq/agent-ready
/plugin install agent-ready@sceltohq
```

**Option B: copy the skill**:

```bash
git clone https://github.com/sceltohq/agent-ready
mkdir -p ~/.claude/skills
cp -r agent-ready/skills/agent-ready ~/.claude/skills/
```

Then restart Claude Code and ask it to check your store.

## Library

```ts
import { checkStore, renderBadge } from "agent-ready";

const result = await checkStore("https://your-store.com", { maxProducts: 5 });
console.log(result.score, result.fixes[0]);
```

## FAQ

**Does a high score mean AI assistants will recommend my store?**
No. The score shows how much of your store agents can get into and read. How each assistant chooses products is up to that assistant. Readable facts help them answer shoppers' questions about your products; they don't guarantee anything.

**Why does it send ChatGPT-User or Meta-ExternalAgent user agents?**
To find firewall and CDN rules that turn assistants away while letting browsers in, it compares answers for the homepage and one product page. All other requests identify as agent-ready.

**Why aren't GPTBot and ClaudeBot scored?**
They are model-training crawlers. Blocking them is a legitimate business choice and doesn't stop assistants from opening your pages for a shopper. They are listed in the JSON for reference.

**What does "inconclusive" mean?**
A normal browser was refused too (often bot protection that challenges every script), so we can't tell whether agents are treated differently. It counts half.

**My Shopify store already has agent files. Did I add them?**
Shopify generates `/.well-known/ucp`, `/agents.md` and `/.well-known/poppy.json` for stores. The report marks them as platform-generated.

**Is anything sent to Scelto?**
No. The CLI, Action and MCP server talk only to the store you check. The hosted check at getscelto.com/check is a separate, optional service.

**Can I check a store I don't own?**
Yes, the checks use public pages and a small, polite number of requests. Please don't run it in loops against other people's stores.

**Why is my score different from the hosted check?**
The hosted check may sample more pages or newer checks. The scoring here is documented above and in the code.

## Contributing

Issues and PRs welcome: new platform tips, better detection, more fixtures. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Powered by Scelto

Powered by **[Scelto](https://getscelto.com)**: store assistants for shoppers' AI agents. Run the free hosted check at **[getscelto.com/check](https://getscelto.com/check)**.

MIT License © Vesuvio Labs LLC (Scelto)
