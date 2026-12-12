import type { ProductFacts } from "./jsonld.js";
import type { Platform } from "./platform.js";

export type CategoryId = "access" | "productData" | "policies" | "agentFiles";

export interface ScoreItem {
  id: string;
  label: string;
  /** Points earned. */
  points: number;
  max: number;
  detail: string;
  /** Fix that recovers the missing points. */
  fixId: string;
}

export interface CategoryResult {
  id: CategoryId;
  name: string;
  /** Share of the overall score (all weights add up to 100). */
  weight: number;
  /** 0-100 */
  score: number;
  items: ScoreItem[];
}

export interface Fix {
  id: string;
  category: CategoryId;
  title: string;
  /** What we saw on this store. */
  finding: string;
  /** How to fix it, tailored to the detected platform. */
  howTo: string;
  /** Overall points this fix can recover. */
  impact: number;
  priority: "high" | "medium" | "low";
}

export type ProbeVerdict = "ok" | "blocked" | "inconclusive" | "not-tested";

export interface Probe {
  agent: string;
  status: number;
  verdict: ProbeVerdict;
  note?: string;
}

export interface ProbeSet {
  url: string;
  browserStatus: number;
  browserOk: boolean;
  agents: Probe[];
}

export interface RobotsAgentRow {
  token: string;
  counted: boolean;
  note: string;
  homepageAllowed: boolean;
  productAllowed: boolean;
  matched: "specific" | "wildcard" | "none";
}

export interface AccessDetails {
  robotsStatus: number;
  robotsFound: boolean;
  robots: RobotsAgentRow[];
  passwordProtected: boolean;
  passwordReason?: string;
  homepage: ProbeSet;
  product?: ProbeSet;
}

export interface ProductSample {
  url: string;
  status: number;
  facts: ProductFacts;
}

export interface ProductDetails {
  discoveredVia: string;
  found: number;
  samples: ProductSample[];
}

export interface PolicyPage {
  kind: "returns" | "shipping";
  url?: string;
  status: number;
  found: boolean;
  readable: boolean;
  textLength: number;
  windowDays?: number;
  tried: string[];
}

export interface AgentFile {
  id: "llms-txt" | "agents-md" | "ucp" | "poppy" | "agent-card";
  path: string;
  label: string;
  status: number;
  present: boolean;
  platformGenerated: boolean;
  note?: string;
}

export interface CheckResult {
  tool: { name: string; version: string; url: string };
  input: string;
  url: string;
  origin: string;
  checkedAt: string;
  platform: Platform;
  platformName: string;
  /** 0-100: how ready the store is for AI shopping agents to read. */
  score: number;
  categories: Record<CategoryId, CategoryResult>;
  fixes: Fix[];
  details: {
    access: AccessDetails;
    products: ProductDetails;
    policies: { returns: PolicyPage; shipping: PolicyPage };
    agentFiles: AgentFile[];
  };
  requests: number;
  notes: string[];
}
