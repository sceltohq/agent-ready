# Contributing to agent-ready

Thanks for helping stores get ready for AI shopping agents.

## Setup

```bash
git clone https://github.com/sceltohq/agent-ready
cd agent-ready
npm install
npm run build
npm test
node dist/cli.js https://your-store.com --verbose
```

Node 20+. TypeScript in `src/` compiles to ESM in `dist/`. Tests use [Vitest](https://vitest.dev) with local fixtures in `test/fixtures/`; they never touch the network.

## Layout

| Path | What |
| --- | --- |
| `src/check.ts` | Orchestrates a check (request order, budget) |
| `src/checks/` | One module per category: `access`, `products`, `policies`, `agentFiles`. Pure functions where possible. |
| `src/fixes.ts` | Fix catalog: title, why, how per platform |
| `src/jsonld.ts` | JSON-LD Product parsing |
| `src/robots.ts` | robots.txt evaluation |
| `src/http.ts` | Polite fetcher (budget, timeout, robots, cache) |
| `src/config.ts` | Constants: org, version, user agents, agents tracked |
| `src/mcp.ts` | MCP server |
| `action.yml`, `scripts/summary.mjs` | GitHub Action |
| `skills/agent-ready/SKILL.md`, `.claude-plugin/` | Claude Code skill and plugin |

## Principles

1. **Deterministic and explainable.** Every point maps to one item and one fix. If a weight changes, update the README scoring tables and the CHANGELOG.
2. **Polite.** Stay within about 30 requests per check, identify as agent-ready, respect robots.txt for our own requests. Other user agents are used only for the agent-vs-browser comparison.
3. **Honest wording.** The score shows how ready a store is and what agents can read. Never claim it predicts rankings or recommendations.
4. **Plain language.** Fixes are read by merchants, not just developers. Say what we found, why it matters, and the exact steps on their platform.
5. **Minimal dependencies.** Built-in `fetch`; the MCP SDK (and its zod peer) only for the MCP server.

## Adding or changing a check

1. Add a pure analysis function in `src/checks/` and a fixture in `test/fixtures/`.
2. Add a test (`test/*.test.ts`) that runs the function on the fixture.
3. Score it as a `ScoreItem` with a `fixId`, and add the fix to `src/fixes.ts` with platform-specific `how` text.
4. If it needs requests, keep the total within the budget in `src/config.ts`.
5. Update the README tables and `CHANGELOG.md`.

## Releasing (maintainers)

1. Bump `version` in `package.json`, `src/config.ts`, `server.json` (both places) and `.claude-plugin/*.json`. `npm test` checks the first three match.
2. Update `CHANGELOG.md`, commit, tag `vX.Y.Z` and move the `v0` tag for the Action.
3. `npm publish` (runs build and tests first).
4. Publish `server.json` to the MCP Registry with `mcp-publisher publish`.

## Moving the org

The GitHub org (`sceltohq`) is set in `src/config.ts` and repeated in package.json, server.json, action.yml, plugin files and docs. To change it:

```bash
grep -rl sceltohq --exclude-dir=node_modules --exclude-dir=.git . | xargs perl -pi -e 's/sceltohq/new-org/g'
```

## Code of conduct

Be kind and constructive. Don't use this tool to hammer stores you don't own.
