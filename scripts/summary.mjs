#!/usr/bin/env node
// Writes a Markdown job summary from agent-ready --json output. No dependencies.
import { readFileSync } from "node:fs";

const [file, min = "0"] = process.argv.slice(2);
let r;
try {
  r = JSON.parse(readFileSync(file, "utf8"));
} catch {
  console.log("## agent-ready\n\nThe check did not produce a result. See the step log.");
  process.exit(0);
}
const pass = Number(min) <= 0 || r.score >= Number(min);
const lines = [
  `## agent-ready: ${r.score}/100 ${pass ? "" : `(below the minimum of ${min})`}`.trim(),
  "",
  `Store: ${r.origin} · Platform: ${r.platformName} · ${r.requests} requests`,
  "",
  "| Category | Score | Weight |",
  "| --- | ---: | ---: |",
  ...Object.values(r.categories).map((c) => `| ${c.name} | ${c.score}/100 | ${c.weight}% |`),
  `| **Overall** | **${r.score}/100** | |`,
  "",
];
if (r.fixes?.length) {
  lines.push("### Top fixes", "", "| # | Fix | Points | What we found |", "| ---: | --- | ---: | --- |");
  r.fixes.slice(0, 7).forEach((f, i) => lines.push(`| ${i + 1} | ${f.title} (\`${f.id}\`) | +${f.impact} | ${String(f.finding).replace(/\|/g, "\\|")} |`));
  lines.push("");
}
for (const n of r.notes ?? []) lines.push(`> ${n}`, "");
lines.push("_The score shows what AI shopping agents can read, not how they rank stores. Free hosted check: https://getscelto.com/check_");
console.log(lines.join("\n"));
