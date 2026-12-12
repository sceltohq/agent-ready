import { describe, expect, it } from "vitest";
import { detectPlatform } from "../src/platform.js";
import { fixture } from "./helpers.js";

describe("platform detection", () => {
  it.each([
    ["shopify-home.html", "shopify"],
    ["woo-home.html", "woocommerce"],
    ["wix-home.html", "wix"],
    ["tiendanube-home.html", "tiendanube"],
    ["saas-home.html", "other"],
  ])("%s -> %s", (file, platform) => {
    expect(detectPlatform(fixture(file))).toBe(platform);
  });

  it("uses headers", () => {
    expect(detectPlatform("<html></html>", { "x-shopid": "123" })).toBe("shopify");
    expect(detectPlatform("<html></html>", { "x-wix-request-id": "abc" })).toBe("wix");
  });
});
