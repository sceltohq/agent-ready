import { DEFAULT_TIMEOUT_MS, ROBOTS_TOKEN, USER_AGENT } from "./config.js";
import type { RobotsRules } from "./robots.js";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface FetchResult {
  url: string;
  finalUrl: string;
  status: number;
  /** 2xx */
  ok: boolean;
  contentType: string;
  headers: Record<string, string>;
  body: string;
  /** Network error or timeout message. */
  error?: string;
  /** Set when the request was not sent. */
  skipped?: "budget" | "robots";
}

export interface FetcherOptions {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  budget?: number;
  maxBodyBytes?: number;
}

/**
 * Polite HTTP client: identifies itself, enforces a per-check request budget,
 * times out, caches by URL + user agent, and (once robots.txt is loaded) skips
 * paths that robots.txt disallows for this crawler.
 */
export class Fetcher {
  readonly fetchImpl: FetchLike;
  readonly timeoutMs: number;
  readonly budget: number;
  readonly maxBodyBytes: number;
  requests = 0;
  robots?: RobotsRules;
  readonly log: { url: string; ua: string; status: number; skipped?: string }[] = [];
  private cache = new Map<string, Promise<FetchResult>>();

  constructor(opts: FetcherOptions = {}) {
    this.fetchImpl = opts.fetchImpl ?? ((i, init) => fetch(i, init));
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.budget = opts.budget ?? 30;
    this.maxBodyBytes = opts.maxBodyBytes ?? 3_000_000;
  }

  get remaining(): number {
    return Math.max(0, this.budget - this.requests);
  }

  get(url: string, opts: { ua?: string; accept?: string } = {}): Promise<FetchResult> {
    const ua = opts.ua ?? USER_AGENT;
    const key = `${ua}\n${url}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const p = this.doGet(url, ua, opts.accept);
    this.cache.set(key, p);
    return p;
  }

  private async doGet(url: string, ua: string, accept?: string): Promise<FetchResult> {
    const empty = (extra: Partial<FetchResult>): FetchResult => ({
      url,
      finalUrl: url,
      status: 0,
      ok: false,
      contentType: "",
      headers: {},
      body: "",
      ...extra,
    });
    if (this.robots) {
      const path = safePath(url);
      if (path && !this.robots.isAllowed(ROBOTS_TOKEN, path)) {
        this.log.push({ url, ua, status: 0, skipped: "robots" });
        return empty({ skipped: "robots", error: "Disallowed by robots.txt for agent-ready" });
      }
    }
    if (this.requests >= this.budget) {
      this.log.push({ url, ua, status: 0, skipped: "budget" });
      return empty({ skipped: "budget", error: "Request budget used up" });
    }
    this.requests++;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchImpl(url, {
        headers: {
          "user-agent": ua,
          accept: accept ?? "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
          "accept-language": "en-US,en;q=0.9",
        },
        redirect: "follow",
        signal: controller.signal,
      });
      let body = await res.text();
      if (body.length > this.maxBodyBytes) body = body.slice(0, this.maxBodyBytes);
      const headers: Record<string, string> = {};
      res.headers.forEach((v, k) => (headers[k.toLowerCase()] = v));
      this.log.push({ url, ua, status: res.status });
      return {
        url,
        finalUrl: res.url || url,
        status: res.status,
        ok: res.status >= 200 && res.status < 300,
        contentType: headers["content-type"] ?? "",
        headers,
        body,
      };
    } catch (err) {
      const msg = controller.signal.aborted ? `Timed out after ${this.timeoutMs} ms` : errMessage(err);
      this.log.push({ url, ua, status: 0 });
      return empty({ error: msg });
    } finally {
      clearTimeout(timer);
    }
  }
}

function safePath(url: string): string | undefined {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return undefined;
  }
}

function errMessage(err: unknown): string {
  if (err instanceof Error) {
    const cause = (err as Error & { cause?: { code?: string; message?: string } }).cause;
    return cause?.code ? `${err.message} (${cause.code})` : err.message;
  }
  return String(err);
}

export function isHtml(r: FetchResult): boolean {
  return /html/i.test(r.contentType) || /^\s*(<!doctype html|<html)/i.test(r.body);
}

export function isJson(r: FetchResult): boolean {
  return /json/i.test(r.contentType) || /^\s*[[{]/.test(r.body);
}
