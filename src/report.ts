import { HOSTED_CHECK_URL, SCELTO_URL } from "./config.js";
import type { CheckResult } from "./types.js";

export interface FormatOptions {
  color?: boolean;
  /** Max fixes to show (default 7). */
  maxFixes?: number;
  verbose?: boolean;
}

export function scoreLabel(score: number): string {
  if (score >= 85) return "ready";
  if (score >= 70) return "mostly ready";
  if (score >= 50) return "partly ready";
  return "not ready";
}

export function formatText(r: CheckResult, o: FormatOptions = {}): string {
  const c = o.color
    ? {
        b: (s: string) => `\x1b[1m${s}\x1b[0m`,
        dim: (s: string) => `\x1b[2m${s}\x1b[0m`,
        score: (n: number, s: string) => `\x1b[${n >= 80 ? 32 : n >= 50 ? 33 : 31}m${s}\x1b[0m`,
      }
    : { b: (s: string) => s, dim: (s: string) => s, score: (_n: number, s: string) => s };
  const bar = (n: number) => "#".repeat(Math.round(n / 5)).padEnd(20, ".");
  const out: string[] = [];
  out.push(c.b(`agent-ready ${r.tool.version}`) + `  ${r.origin}`);
  out.push(c.dim(`Platform: ${r.platformName} · ${r.requests} requests · ${r.checkedAt}`));
  out.push("");
  out.push(`  Score  ${c.score(r.score, c.b(`${r.score}/100`))}  ${c.dim(`(${scoreLabel(r.score)}: how much of this store AI shopping agents can get into and read)`)}`);
  out.push("");
  for (const cat of Object.values(r.categories)) {
    out.push(`  ${cat.name.padEnd(13)} ${c.score(cat.score, `${String(cat.score).padStart(3)}/100`)}  ${c.score(cat.score, bar(cat.score))}  ${c.dim(`weight ${cat.weight}%`)}`);
    if (o.verbose) {
      for (const it of cat.items) {
        const mark = it.points >= it.max ? "ok " : it.points > 0 ? "~  " : "-- ";
        out.push(c.dim(`      ${mark}${it.label} (${it.points}/${it.max}): ${it.detail}`));
      }
    }
  }
  out.push("");
  const fixes = r.fixes.slice(0, o.maxFixes ?? 7);
  if (fixes.length) {
    out.push(c.b("Top fixes") + c.dim("  (ranked by points they can add)"));
    fixes.forEach((f, i) => {
      out.push(`  ${i + 1}. ${c.b(f.title)} ${c.dim(`[${f.priority}, +${f.impact}]`)}`);
      out.push(`     Found: ${f.finding}`);
      out.push(`     Fix:   ${f.howTo}`);
      out.push(c.dim(`     More:  npx agent-ready explain ${f.id}`));
    });
    if (r.fixes.length > fixes.length) out.push(c.dim(`  …and ${r.fixes.length - fixes.length} more (use --all).`));
  } else {
    out.push(c.b("No fixes: agents can read everything we check."));
  }
  if (r.notes.length) {
    out.push("");
    out.push(c.b("Notes"));
    for (const n of r.notes) out.push(`  - ${n}`);
  }
  out.push("");
  out.push(c.dim(`The score shows what agents can read, not how they rank or recommend stores.`));
  out.push(c.dim(`Free hosted check: ${HOSTED_CHECK_URL} · Powered by Scelto (${SCELTO_URL})`));
  return out.join("\n");
}

/** Short Markdown summary (MCP tool text, GitHub job summary). */
export function formatMarkdown(r: CheckResult, maxFixes = 5): string {
  const lines = [
    `## agent-ready: ${r.score}/100 (${scoreLabel(r.score)})`,
    "",
    `Store: ${r.origin} · Platform: ${r.platformName}`,
    "",
    "| Category | Score | Weight |",
    "| --- | ---: | ---: |",
    ...Object.values(r.categories).map((c) => `| ${c.name} | ${c.score}/100 | ${c.weight}% |`),
    "",
  ];
  if (r.fixes.length) {
    lines.push("### Top fixes", "");
    r.fixes.slice(0, maxFixes).forEach((f, i) => lines.push(`${i + 1}. **${f.title}** (+${f.impact}, \`${f.id}\`): ${f.finding} Fix: ${f.howTo}`));
    lines.push("");
  }
  for (const n of r.notes) lines.push(`> ${n}`);
  lines.push("", `_The score shows what agents can read, not how they rank stores. Free hosted check: ${HOSTED_CHECK_URL}_`);
  return lines.join("\n");
}
