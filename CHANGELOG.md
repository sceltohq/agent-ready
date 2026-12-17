# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [0.1.1] - 2026-12-17

- MCP Registry listing: title "Scelto: AI shopping agent readiness" and a description that names Scelto's free agent check. No code change.

## [0.1.0] - 2026-12-12

### Added

- CLI: `npx agent-ready <store-url>` with `--json`, `--badge`, `--max-products`, `--min-score`, `--timeout`, `--all`, `--verbose`.
- Checks: access (robots.txt for 14 agents, AI agent vs browser comparison on the homepage and a product page, password/coming-soon pages), product data (JSON-LD Product facts on up to 20 sampled products, JS-only JSON-LD detection), policies (returns and shipping readable without JavaScript, return window in days), agent files (llms.txt, UCP, agents.md, Poppy, A2A agent card).
- Platform detection and tailored fixes for Shopify, WooCommerce, Wix and Tiendanube/Nuvemshop.
- Scoring with documented weights and ranked fixes; `agent-ready explain <fix-id>`.
- SVG badge.
- GitHub Action (composite) with a job summary table.
- MCP server (`agent-ready mcp`, stdio or `--http`) with `check_store` and `explain_fix`; `server.json` for the MCP Registry.
- Claude Code skill and plugin marketplace entry.
