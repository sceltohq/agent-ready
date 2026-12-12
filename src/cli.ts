#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { renderBadge } from "./badge.js";
import { checkStore } from "./check.js";
import { DEFAULT_MAX_PRODUCTS, HOSTED_CHECK_URL, MAX_PRODUCTS_LIMIT, REPO_URL, VERSION } from "./config.js";
import { explainFix, FIX_CATALOG } from "./fixes.js";
import { formatText } from "./report.js";
import { type Args, parseArgs } from "./args.js";

const HELP = `agent-ready ${VERSION}
Checks how ready an online store is for AI shopping agents: can they get in,
read product facts and policies, and find agent files?

Usage
  npx agent-ready <store-url> [options]
  npx agent-ready explain [fix-id]       Explain a fix (or list fix ids)
  npx agent-ready mcp [--http <port>]    Run the MCP server (stdio by default)

Options
  --json               Print the full result as JSON
  --badge <file.svg>   Write an SVG badge ("agent-ready | 82/100")
  --max-products <n>   Product pages to sample (default ${DEFAULT_MAX_PRODUCTS}, max ${MAX_PRODUCTS_LIMIT})
  --min-score <n>      Exit with code 1 when the score is below n (for CI)
  --timeout <ms>       Per-request timeout (default 12000)
  --all                Show every fix, not just the top 7
  --verbose            Show every scored item
  --no-color           Plain output
  -h, --help           Show help
  -v, --version        Show version

Exit codes: 0 ok, 1 score below --min-score, 2 usage or network error.
Free hosted check: ${HOSTED_CHECK_URL} · ${REPO_URL}
`;

async function main(argv: string[]): Promise<number> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n\n${HELP}`);
    return 2;
  }
  if (args.version) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }
  const [cmd, ...rest] = args.positional;
  if (args.help || !cmd) {
    process.stdout.write(HELP);
    return args.help ? 0 : 2;
  }
  if (cmd === "mcp") {
    const { runStdio, runHttp } = await import("./mcp.js");
    if (args.http) await runHttp(args.http);
    else await runStdio();
    return -1; // keep running
  }
  if (cmd === "explain") {
    if (!rest[0]) {
      process.stdout.write(FIX_CATALOG.map((f) => `${f.id.padEnd(22)} ${f.title}`).join("\n") + "\n");
      return 0;
    }
    const text = explainFix(rest[0]);
    if (!text) {
      process.stderr.write(`Unknown fix id "${rest[0]}". Run "agent-ready explain" for the list.\n`);
      return 2;
    }
    process.stdout.write(text + "\n");
    return 0;
  }

  const color = args.color && !args.json && !!process.stdout.isTTY && !process.env.NO_COLOR;
  const showProgress = !args.json && !!process.stderr.isTTY;
  let result;
  try {
    result = await checkStore(cmd, {
      maxProducts: args.maxProducts,
      timeoutMs: args.timeout,
      onProgress: showProgress ? (m) => process.stderr.write(`\x1b[2K\r${m}…`) : undefined,
    });
  } catch (e) {
    if (showProgress) process.stderr.write("\x1b[2K\r");
    process.stderr.write(`agent-ready: ${(e as Error).message}\n`);
    return 2;
  }
  if (showProgress) process.stderr.write("\x1b[2K\r");
  if (args.badge) await writeFile(args.badge, renderBadge(result.score));
  if (args.json) process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  else process.stdout.write(formatText(result, { color, maxFixes: args.all ? Infinity : 7, verbose: args.verbose }) + "\n");
  if (args.badge && !args.json) process.stdout.write(`Badge written to ${args.badge}\n`);
  if (args.minScore !== undefined && result.score < args.minScore) {
    process.stderr.write(`agent-ready: score ${result.score} is below --min-score ${args.minScore}\n`);
    return 1;
  }
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    if (code >= 0) process.exitCode = code;
  },
  (e) => {
    process.stderr.write(`agent-ready: ${e instanceof Error ? e.stack : String(e)}\n`);
    process.exitCode = 2;
  },
);
