import type { Platform } from "./platform.js";
import type { CategoryId, CategoryResult, Fix } from "./types.js";

export interface FixDef {
  id: string;
  category: CategoryId;
  title: string;
  why: string;
  how: Partial<Record<Platform | "default", string>> & { default: string };
}

export const FIX_CATALOG: FixDef[] = [
  {
    id: "remove-password",
    category: "access",
    title: "Open the store to the public",
    why: "A password or coming-soon page hides every product and policy. AI agents see only the lock screen.",
    how: {
      default: "Turn off the password, maintenance or coming-soon mode when the store is ready to sell.",
      shopify: "Online Store > Preferences > Password protection: turn it off (needs a paid plan).",
      woocommerce: "WooCommerce > Settings > Site visibility: choose Live. Also check maintenance-mode plugins.",
      wix: "Publish the site and make sure no pages are password protected or members-only.",
      tiendanube: "Make the store public in the admin (remove the store password / maintenance mode).",
    },
  },
  {
    id: "unblock-agents",
    category: "access",
    title: "Stop your firewall or CDN from turning AI agents away",
    why: "When a shopper asks an assistant about your product, the assistant opens your page with its own user agent. If a firewall, CDN or security plugin refuses it while a browser gets in, the assistant can't read your prices, stock or policies.",
    how: {
      default:
        "In your CDN/firewall (for example Cloudflare bot rules or 'Block AI bots' settings) allow the assistants that fetch pages for shoppers: ChatGPT-User, OAI-SearchBot, Claude-User, Perplexity-User, Meta-ExternalAgent, Meta-ExternalFetcher. Re-run this check to confirm.",
      shopify:
        "Shopify itself doesn't block AI agents. Check any bot-protection app or a CDN in front of the store, and allow ChatGPT-User, OAI-SearchBot, Claude-User, Perplexity-User, Meta-ExternalAgent and Meta-ExternalFetcher.",
      woocommerce:
        "Security plugins (Wordfence, host-level bot protection such as SiteGround's, Cloudflare Bot Fight Mode) are the usual cause. Allow ChatGPT-User, OAI-SearchBot, Claude-User, Perplexity-User, Meta-ExternalAgent and Meta-ExternalFetcher, or ask your host to.",
    },
  },
  {
    id: "robots-allow-agents",
    category: "access",
    title: "Let shopping and search agents in through robots.txt",
    why: "robots.txt rules tell assistants' crawlers and fetchers what they may read. A Disallow for them keeps your pages out of what they can read. Training crawlers (GPTBot, ClaudeBot, Applebot-Extended) are reported but not scored: blocking those is a business choice.",
    how: {
      default: "Remove Disallow rules for the agents listed, or add an explicit 'User-agent: <name>' group with 'Allow: /'.",
      shopify: "Online Store > Themes > Edit code > add the robots.txt.liquid template, then remove the rules that block these agents.",
      woocommerce: "Edit robots.txt in your SEO plugin (Yoast: Tools > File editor; Rank Math: General Settings > Edit robots.txt) or in the site root.",
      wix: "Marketing & SEO > SEO Tools > Robots.txt editor.",
    },
  },
  {
    id: "product-urls",
    category: "productData",
    title: "Make product pages easy to find",
    why: "We couldn't find product pages to read. Agents find products through sitemaps and links, so if we couldn't, they may struggle too.",
    how: {
      default: "Publish a sitemap.xml that lists product URLs, reference it in robots.txt ('Sitemap: https://…/sitemap.xml'), and link products from the homepage.",
      woocommerce: "Enable the XML sitemap in your SEO plugin and make sure products are included and not set to noindex.",
    },
  },
  {
    id: "add-product-jsonld",
    category: "productData",
    title: "Add Product structured data (JSON-LD) to product pages",
    why: "JSON-LD is the machine-readable summary of a product: name, price, stock, brand, barcode. Agents read it without guessing from the page layout. It must be in the HTML the server sends: many agents don't run scripts, so JSON-LD added by JavaScript is often missed.",
    how: {
      default: "Add a <script type=\"application/ld+json\"> block with a schema.org Product (name, image, description, brand, gtin, offers with price, priceCurrency and availability).",
      shopify: "Most themes output it. If yours doesn't, add {{ product | structured_data }} inside a JSON-LD script tag in the main product section, or update to a current theme.",
      woocommerce: "WooCommerce outputs Product JSON-LD by default; check that your theme, page builder or SEO plugin isn't removing it.",
      wix: "Wix Stores adds it automatically; check Marketing & SEO > SEO Settings > Product pages > structured data markup.",
      tiendanube: "Tiendanube themes include it; if it's missing, switch to an official theme or ask support.",
    },
  },
  {
    id: "add-price",
    category: "productData",
    title: "Include price and currency in product data",
    why: "Shoppers ask about budget first. Without price and currency in the page data, agents must guess from text.",
    how: {
      default: "In the Product JSON-LD, add offers with price and priceCurrency (ISO code like USD).",
      shopify: "Use a theme that outputs offers (the structured_data filter does).",
      woocommerce: "Make sure products have a regular price set; WooCommerce adds offers automatically.",
    },
  },
  {
    id: "add-availability",
    category: "productData",
    title: "Include stock availability",
    why: "Assistants avoid suggesting items they can't confirm are in stock.",
    how: {
      default: "Add offers.availability (https://schema.org/InStock, OutOfStock, PreOrder) to the Product JSON-LD.",
      woocommerce: "Set stock status on each product; WooCommerce maps it to availability.",
    },
  },
  {
    id: "add-brand",
    category: "productData",
    title: "Add the brand to every product",
    why: "Brand is one of the first filters shoppers and agents use ('running shoes from X').",
    how: {
      default: "Add brand: { \"@type\": \"Brand\", \"name\": \"…\" } to the Product JSON-LD.",
      shopify: "Fill the Vendor field on each product; themes using structured_data output it as brand.",
      woocommerce: "Use WooCommerce Brands (Products > Brands) or your SEO plugin's brand setting.",
      wix: "Set the brand in the product's info and in the SEO structured data markup.",
    },
  },
  {
    id: "add-gtin",
    category: "productData",
    title: "Add barcodes (GTIN) to products",
    why: "A GTIN (UPC/EAN/ISBN) lets an agent match your product with certainty across sources. 66.6% of stores have none (Scelto census, n = 891).",
    how: {
      default: "Add gtin (or gtin13/gtin12) to the Product JSON-LD; use mpn if a product has no barcode.",
      shopify: "Fill the Barcode field on each variant (Products > variant > Inventory), then check that your theme's product data includes it.",
      woocommerce: "Use the 'GTIN, UPC, EAN or ISBN' field in Product data > Inventory (WooCommerce 9.2+); it goes into the structured data.",
      wix: "Add the barcode to the product and to the product page structured data markup in SEO settings.",
    },
  },
  {
    id: "add-ratings",
    category: "productData",
    title: "Put product ratings in the page data",
    why: "Many shoppers ask for well-reviewed products. Ratings shown only by a script widget aren't in the HTML agents read. 86.5% of stores don't expose them (Scelto census, n = 891).",
    how: {
      default: "Add aggregateRating (ratingValue, reviewCount) to the Product JSON-LD, from genuine customer reviews only.",
      shopify: "Use a reviews app that writes aggregateRating into the product JSON-LD server-side (most major review apps have this setting).",
      woocommerce: "Enable product reviews (Settings > Products); WooCommerce adds aggregateRating once a product has reviews.",
    },
  },
  {
    id: "add-attributes",
    category: "productData",
    title: "Add color, size, material and other attributes as data",
    why: "Agents filter on attributes ('black, size 10, leather'). Facts buried in prose or images are easy to miss.",
    how: {
      default: "Add color, size, material (or additionalProperty name/value pairs) to the Product JSON-LD or to each variant.",
      shopify: "Use variant options named Color and Size and fill the category metafields (Shopify product taxonomy); use a theme or app that outputs them in product data.",
      woocommerce: "Use global attributes (Products > Attributes) for Color, Size and Material, and an SEO plugin that maps them into the schema.",
    },
  },
  {
    id: "longer-descriptions",
    category: "productData",
    title: "Write fuller product descriptions",
    why: "Short descriptions leave agents little to answer questions with (fit, use, care, what's included).",
    how: { default: "Aim for 150+ characters of factual text per product: what it is, who it's for, materials, dimensions, care." },
  },
  {
    id: "add-images",
    category: "productData",
    title: "Include product images in product data",
    why: "Assistants show product cards with images.",
    how: { default: "Add image (one or more absolute URLs) to the Product JSON-LD." },
  },
  {
    id: "add-offer-policies",
    category: "productData",
    title: "Add return policy and shipping details to product data",
    why: "Shoppers ask 'can I return it?' and 'when will it arrive?'. Structured answers sit next to the price where agents read them.",
    how: {
      default: "Add hasMerchantReturnPolicy (window in days, fees) and shippingDetails (rates, delivery times) to offers, or a store-wide return policy on your Organization.",
      shopify: "Set return rules in Settings > Policies, and use a theme or app that outputs hasMerchantReturnPolicy and shippingDetails.",
    },
  },
  {
    id: "returns-page",
    category: "policies",
    title: "Publish a returns policy readable without JavaScript",
    why: "An agent can only answer from a policy it can read. Text loaded by scripts or shown in pop-ups often isn't read.",
    how: {
      default: "Publish a plain returns/refund page with the text in the HTML, and link it in the footer.",
      shopify: "Settings > Policies > Return and refund policy. Shopify serves it at /policies/refund-policy; link it in the footer menu.",
      woocommerce: "Publish the 'Refund and Returns Policy' page (/refund_returns/) as normal page text (not a JS widget) and link it in the footer.",
      wix: "Add a Returns page with a text element (not an embedded widget) and link it in the footer.",
    },
  },
  {
    id: "returns-window",
    category: "policies",
    title: "State the return window in days",
    why: "'Can I return this?' needs a number. 'Within 30 days of delivery' is clear to people and agents.",
    how: { default: "Add one sentence such as 'You can return items within 30 days of delivery.' to the returns policy." },
  },
  {
    id: "shipping-page",
    category: "policies",
    title: "Publish a shipping policy readable without JavaScript",
    why: "Delivery time and cost often decide the order. Agents answer from the policy text they can read.",
    how: {
      default: "Publish a shipping page with rates, delivery times and regions as plain HTML text, linked in the footer.",
      shopify: "Settings > Policies > Shipping policy (served at /policies/shipping-policy); link it in the footer menu.",
      woocommerce: "Create a Shipping page with plain text and link it in the footer.",
    },
  },
  {
    id: "add-llms-txt",
    category: "agentFiles",
    title: "Add an llms.txt",
    why: "llms.txt is a short Markdown guide for AI tools: who you are, what you sell, key links and policies.",
    how: {
      default: "Serve a Markdown file at /llms.txt: store name, one-paragraph summary, main categories with links, shipping/returns links, contact.",
      shopify: "Shopify doesn't let you upload files to the root. Upload the file (Content > Files) and add a URL redirect from /llms.txt to it (Online Store > Navigation > URL Redirects), or use an app.",
      woocommerce: "Recent versions of the main SEO plugins can generate llms.txt; or upload the file to the site root.",
      wix: "If you can't add root files, redirect /llms.txt (Marketing & SEO > URL Redirect Manager) to a hosted text file.",
    },
  },
  {
    id: "add-ucp",
    category: "agentFiles",
    title: "Publish a UCP profile",
    why: "The Universal Commerce Protocol profile at /.well-known/ucp tells agents which commerce capabilities (catalog, checkout) your store offers.",
    how: {
      default: "Publish a UCP profile at /.well-known/ucp (see ucp.dev). Platforms are adding this; check for a platform update or plugin first.",
      shopify: "Shopify adds it automatically; if it's missing, check that the store is on a current plan and not password protected.",
    },
  },
  {
    id: "add-agents-md",
    category: "agentFiles",
    title: "Add an agents.md",
    why: "agents.md tells AI agents how to use your store: where the catalog is, how to search, how to buy.",
    how: {
      default: "Serve a Markdown file at /agents.md describing your catalog, search, policies and contact.",
      shopify: "Shopify adds it automatically; if missing, check plan and password protection.",
    },
  },
  {
    id: "add-poppy",
    category: "agentFiles",
    title: "Add a Poppy manifest (optional, emerging)",
    why: "Poppy is a new open protocol for shopper agents talking to store agents. Early, so it counts little.",
    how: {
      default: "If you run a store agent, publish /.well-known/poppy.json per the Poppy spec.",
      shopify: "Shopify manages /.well-known/poppy.json itself, so you can't add or edit it on Shopify.",
    },
  },
  {
    id: "add-agent-card",
    category: "agentFiles",
    title: "Add an A2A agent card (optional, emerging)",
    why: "If your store runs its own AI agent, an A2A agent card at /.well-known/agent-card.json lets other agents discover it.",
    how: {
      default: "Only if you run a store agent: publish /.well-known/agent-card.json per the A2A spec.",
      shopify: "Shopify controls /.well-known paths, so this can't be added on Shopify today.",
    },
  },
];

export function getFixDef(id: string): FixDef | undefined {
  return FIX_CATALOG.find((f) => f.id === id);
}

export function howFor(def: FixDef, platform: Platform): string {
  return def.how[platform] ?? def.how.default;
}

/** Builds ranked fixes from the points each category left on the table. */
export function buildFixes(categories: CategoryResult[], platform: Platform): Fix[] {
  const byId = new Map<string, Fix>();
  for (const cat of categories) {
    const catMax = cat.items.reduce((s, i) => s + i.max, 0) || 100;
    for (const item of cat.items) {
      if (item.points >= item.max) continue;
      const def = getFixDef(item.fixId);
      if (!def) continue;
      const impact = ((item.max - item.points) * cat.weight) / catMax;
      const existing = byId.get(def.id);
      if (existing) {
        existing.impact += impact;
        if (!existing.finding.includes(item.detail)) existing.finding += ` ${item.label}: ${item.detail}`;
        continue;
      }
      byId.set(def.id, {
        id: def.id,
        category: def.category,
        title: def.title,
        finding: `${item.label}: ${item.detail}`,
        howTo: howFor(def, platform),
        impact,
        priority: "low",
      });
    }
  }
  const fixes = [...byId.values()];
  for (const f of fixes) {
    f.impact = Math.round(f.impact * 10) / 10;
    f.priority = f.impact >= 5 ? "high" : f.impact >= 2 ? "medium" : "low";
  }
  return fixes.filter((f) => f.impact > 0).sort((a, b) => b.impact - a.impact);
}

/** Full explanation of a fix for every platform (used by `explain_fix`). */
export function explainFix(id: string): string | undefined {
  const def = getFixDef(id);
  if (!def) return undefined;
  const lines = [`# ${def.title}`, "", `Fix id: ${def.id} (category: ${def.category})`, "", `Why: ${def.why}`, "", "How:"];
  const order: (Platform | "default")[] = ["default", "shopify", "woocommerce", "wix", "tiendanube"];
  const names: Record<string, string> = { default: "Any platform", shopify: "Shopify", woocommerce: "WooCommerce", wix: "Wix", tiendanube: "Tiendanube / Nuvemshop" };
  for (const p of order) if (def.how[p]) lines.push(`- ${names[p]}: ${def.how[p]}`);
  return lines.join("\n");
}
