interface Rule {
  allow: boolean;
  pattern: string;
}
interface Group {
  agents: string[];
  rules: Rule[];
}

/** Minimal RFC 9309 robots.txt evaluator (longest match wins, Allow wins ties). */
export class RobotsRules {
  readonly groups: Group[];
  readonly sitemaps: string[];

  constructor(text: string) {
    const { groups, sitemaps } = parseRobots(text);
    this.groups = groups;
    this.sitemaps = sitemaps;
  }

  /** Groups that apply to a token: exact (case-insensitive) matches, else `*`. */
  rulesFor(token: string): { rules: Rule[]; matched: "specific" | "wildcard" | "none" } {
    const t = token.toLowerCase();
    const specific = this.groups.filter((g) => g.agents.some((a) => a === t));
    if (specific.length) return { rules: specific.flatMap((g) => g.rules), matched: "specific" };
    const star = this.groups.filter((g) => g.agents.includes("*"));
    if (star.length) return { rules: star.flatMap((g) => g.rules), matched: "wildcard" };
    return { rules: [], matched: "none" };
  }

  isAllowed(token: string, path: string): boolean {
    const { rules } = this.rulesFor(token);
    let best: Rule | undefined;
    let bestLen = -1;
    for (const r of rules) {
      if (r.pattern === "") continue; // "Disallow:" with no value allows everything
      if (!matches(r.pattern, path)) continue;
      const len = r.pattern.length;
      if (len > bestLen || (len === bestLen && r.allow && best && !best.allow)) {
        best = r;
        bestLen = len;
      }
    }
    return best ? best.allow : true;
  }
}

export function parseRobots(text: string): { groups: Group[]; sitemaps: string[] } {
  const groups: Group[] = [];
  const sitemaps: string[] = [];
  let current: Group | undefined;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (key === "allow" || key === "disallow") {
      if (current) current.rules.push({ allow: key === "allow", pattern: value });
      lastWasAgent = false;
    } else if (key === "sitemap") {
      if (value) sitemaps.push(value);
    } else {
      lastWasAgent = false;
    }
  }
  return { groups, sitemaps };
}

function matches(pattern: string, path: string): boolean {
  let p = pattern;
  const anchored = p.endsWith("$");
  if (anchored) p = p.slice(0, -1);
  const re = new RegExp(
    "^" + p.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (anchored ? "$" : ""),
  );
  let decoded = path;
  try {
    decoded = decodeURI(path);
  } catch {
    /* keep raw */
  }
  return re.test(path) || re.test(decoded);
}
