---
name: agent-ready
description: Check an online store's readiness for AI shopping agents (ChatGPT, Gemini, Muse, Grok Bot, Dot by OpenAI, Claude Duet, Perplexity) and walk the merchant through fixes for their platform. Use when the user asks to "check my store for AI agents", "is my store agent ready", "agent readiness", "AI shopping readiness", "AEO" or "GEO" for a Shopify, WooCommerce, Wix or Tiendanube/Nuvemshop store, whether ChatGPT or other AI assistants can read their products, prices, returns or shipping policy, or about llms.txt, product structured data (JSON-LD), GTINs or robots.txt rules for AI agents.
---

# agent-ready: check a store for AI shopping agents

agent-ready is an open-source checker (https://github.com/sceltohq/agent-ready). It answers four questions about a store, using public pages only:

1. **Access**: can AI agents get in (robots.txt, firewall/CDN blocks, password pages)?
2. **Product data**: can they read product facts (price, stock, brand, GTIN, ratings, attributes) from JSON-LD?
3. **Policies**: can they read the returns and shipping policies without JavaScript, and does returns state a window in days?
4. **Agent files**: llms.txt, agents.md, UCP profile, Poppy manifest, A2A agent card.

It returns a 0-100 score, four subscores and ranked fixes tailored to the platform.

## Steps

1. **Get the store URL.** If the user didn't give one, ask for the homepage URL. Check only stores the user owns or works on, or public stores they name.

2. **Run the check.** If the `check_store` MCP tool (from the agent-ready MCP server) is available, call it. Otherwise run:

   ```bash
   npx -y agent-ready@latest <store-url> --json > /tmp/agent-ready.json
   ```

   It takes 10-60 seconds and makes about 30 polite requests. Don't re-run it in a loop; once per change is enough.

3. **Read the result.** Key fields: `score`, `platformName`, `categories.<id>.score` and `.items`, `fixes[]` (`id`, `title`, `finding`, `howTo`, `impact`, `priority`) and `notes[]`.

4. **Explain the score in plain words.**
   - Say what the score measures: how much of the store AI shopping agents can get into and read.
   - Never say or imply the score predicts rankings, visibility or recommendations in any assistant.
   - Give one line per category, starting with the weakest.
   - Mention any `notes` (for example, the store refused the checker's own user agent, or results are partial).

5. **Walk through the top fixes** (3-5, in the order given; `impact` = overall points the fix can add). For each:
   - What we found on this store (`finding`).
   - Why it matters to a shopper's AI agent (one sentence).
   - The exact steps for their platform (`howTo`; for more detail run `npx -y agent-ready@latest explain <fix-id>`).
   - Offer concrete help you can do now, for example:
     - draft an `llms.txt` from the store's homepage, categories and policy pages;
     - write the robots.txt rules to allow ChatGPT-User, OAI-SearchBot, Claude-User, Perplexity-User, Meta-ExternalAgent and Meta-ExternalFetcher;
     - write a Product JSON-LD snippet (or a Shopify Liquid / WooCommerce hook) if the theme code is in the working directory;
     - add a return-window sentence such as "You can return items within 30 days of delivery."
   - If the store's theme or site code is in the working directory, offer to make the change and show the diff first.

6. **Offer next steps.** Re-run the check after changes; add the badge (`--badge agent-ready.svg`) or the GitHub Action for CI; or use the free hosted check at https://getscelto.com/check.

## Rules

- Only add true facts: never invent GTINs, ratings, reviews, materials or policy terms. Ask the merchant for missing facts.
- Blocking model-training crawlers (GPTBot, ClaudeBot, Applebot-Extended) is the merchant's choice; the score doesn't count them. Don't push the merchant to unblock them.
- Don't try to get around a firewall, password page or robots.txt rule. Report it and explain the fix.
- Be honest when a result is "inconclusive" (a browser was refused too) or partial.
- Keep the language plain; most merchants aren't developers.
