import { describe, expect, it } from "vitest";
import { classifyProbe, detectPasswordPage, looksLikeChallenge, scoreAccess, buildProbeSet } from "../src/checks/access.js";
import { robotsRows } from "../src/checks/access.js";
import { RobotsRules } from "../src/robots.js";
import { fixture, res } from "./helpers.js";

describe("access", () => {
  const page = res({ body: "<html><title>Shop</title><body>Products</body></html>" });

  it("detects challenge pages but not normal pages", () => {
    expect(looksLikeChallenge(res({ status: 403, ok: false, body: fixture("challenge.html") }))).toBe(true);
    expect(looksLikeChallenge(page)).toBe(false);
    // Normal pages often load the challenge-platform script; that alone is not a block.
    expect(looksLikeChallenge(res({ body: '<html><title>Shop</title><script src="/cdn-cgi/challenge-platform/scripts/jsd/main.js"></script></html>' }))).toBe(false);
  });

  it("classifies agent responses against the browser baseline", () => {
    expect(classifyProbe(page, page, "ChatGPT-User").verdict).toBe("ok");
    expect(classifyProbe(page, res({ status: 403, ok: false }), "ChatGPT-User").verdict).toBe("blocked");
    expect(classifyProbe(page, res({ body: fixture("challenge.html") }), "X").verdict).toBe("blocked");
    expect(classifyProbe(res({ status: 403, ok: false }), res({ status: 403, ok: false }), "X").verdict).toBe("inconclusive");
    expect(classifyProbe(page, res({ status: 0, ok: false, skipped: "budget" }), "X").verdict).toBe("not-tested");
  });

  it("detects password and coming-soon pages", () => {
    expect(detectPasswordPage(res({ body: fixture("password.html") })).protected).toBe(true);
    expect(detectPasswordPage(res({ finalUrl: "https://x.example/password", body: "" })).protected).toBe(true);
    expect(detectPasswordPage(res({ body: '<body class="woocommerce-coming-soon">' })).protected).toBe(true);
    expect(detectPasswordPage(res({ body: "<title>Coming Soon</title>" })).protected).toBe(true);
    expect(detectPasswordPage(page).protected).toBe(false);
  });

  it("scores access and zeroes it behind a password", () => {
    const rows = robotsRows(new RobotsRules(fixture("robots.txt")), "/products/a");
    const blocked = res({ status: 403, ok: false });
    const d = {
      robotsStatus: 200,
      robotsFound: true,
      robots: rows,
      passwordProtected: false,
      homepage: buildProbeSet("https://x.example/", page, [page, blocked, page]),
      product: buildProbeSet("https://x.example/products/a", page, [page, page, page]),
    };
    const cat = scoreAccess(d);
    const robots = cat.items.find((i) => i.id === "robots")!;
    expect(robots.points).toBe(27); // PerplexityBot blocked on products: 10 of 11 counted agents allowed
    expect(robots.detail).toContain("PerplexityBot");
    expect(cat.items.find((i) => i.id === "homepage-agents")!.points).toBe(20);
    expect(cat.items.find((i) => i.id === "product-agents")!.points).toBe(30);
    expect(cat.score).toBe(87);
    expect(scoreAccess({ ...d, passwordProtected: true }).score).toBe(0);
  });
});
