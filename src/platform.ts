export type Platform = "shopify" | "woocommerce" | "wix" | "tiendanube" | "other";

export const PLATFORM_NAMES: Record<Platform, string> = {
  shopify: "Shopify",
  woocommerce: "WooCommerce",
  wix: "Wix",
  tiendanube: "Tiendanube / Nuvemshop",
  other: "Other / custom",
};

/** Detects the store platform from homepage HTML and response headers. */
export function detectPlatform(html: string, headers: Record<string, string> = {}): Platform {
  const h = (k: string) => headers[k.toLowerCase()] ?? "";
  if (h("x-shopid") || h("x-shopify-stage") || /shopify/i.test(h("powered-by")) || /cdn\.shopify\.com|Shopify\.theme|window\.Shopify\b|shopify-section/i.test(html))
    return "shopify";
  if (/\b[\w-]*cdn[\w-]*\.mitiendanube\.com|\.mitiendanube\.com\/stores\/|LS\.store\s*=|cdn\.nuvemshop\.com/i.test(html)) return "tiendanube";
  if (h("x-wix-request-id") || /static\.wixstatic\.com|wix-bolt|<meta[^>]+generator[^>]+Wix\.com/i.test(html)) return "wix";
  if (/\/wp-content\/plugins\/woocommerce|\bwoocommerce-(?:page|js|no-js)\b|wc_add_to_cart_params|wc-block-components|\/wp-json\/wc\//i.test(html)) return "woocommerce";
  return "other";
}
