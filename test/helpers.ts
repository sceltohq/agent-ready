import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FetchLike, FetchResult } from "../src/http.js";

const here = dirname(fileURLToPath(import.meta.url));
export const fixture = (name: string) => readFileSync(join(here, "fixtures", name), "utf8");

export interface Route {
  status?: number;
  body?: string;
  type?: string;
  /** Final URL after redirects. */
  url?: string;
  headers?: Record<string, string>;
}
type Handler = Route | ((ua: string) => Route);

/** Fake fetch: exact URL match, else 404. Records every call. */
export function fakeFetch(routes: Record<string, Handler>): FetchLike & { calls: { url: string; ua: string }[] } {
  const calls: { url: string; ua: string }[] = [];
  const fn = (async (input: string, init?: RequestInit) => {
    const ua = new Headers(init?.headers).get("user-agent") ?? "";
    calls.push({ url: input, ua });
    const h = routes[input];
    const r: Route = h ? (typeof h === "function" ? h(ua) : h) : { status: 404, body: "<html><title>Not found</title></html>", type: "text/html" };
    const res = new Response(r.body ?? "", {
      status: r.status ?? 200,
      headers: { "content-type": r.type ?? guessType(input), ...(r.headers ?? {}) },
    });
    Object.defineProperty(res, "url", { value: r.url ?? input });
    return res;
  }) as FetchLike & { calls: { url: string; ua: string }[] };
  fn.calls = calls;
  return fn;
}

function guessType(url: string): string {
  if (/\.json|\/wp-json\/|\.well-known\/(ucp|poppy|agent-card)/.test(url)) return "application/json";
  if (/\.xml/.test(url)) return "application/xml";
  if (/\.txt$|\.md$/.test(url)) return "text/plain";
  return "text/html; charset=utf-8";
}

export function res(partial: Partial<FetchResult>): FetchResult {
  return {
    url: "https://x.example/",
    finalUrl: partial.url ?? "https://x.example/",
    status: 200,
    ok: true,
    contentType: "text/html",
    headers: {},
    body: "",
    ...partial,
  };
}
