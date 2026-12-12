import { escapeXml } from "./util.js";

export function badgeColor(score: number): string {
  if (score >= 90) return "#2e8b3d";
  if (score >= 75) return "#5a9e1b";
  if (score >= 60) return "#a4a61d";
  if (score >= 40) return "#d9822b";
  return "#c9372c";
}

/** Approximate Verdana 11px text width (shields.io-style). */
function textWidth(s: string): number {
  let w = 0;
  for (const ch of s) w += /[ilj.:|!'1]/.test(ch) ? 3.5 : /[mwMW]/.test(ch) ? 9.5 : /[A-Z0-9]/.test(ch) ? 7.5 : /\//.test(ch) ? 4.5 : 6.5;
  return Math.ceil(w);
}

/** Flat SVG badge: "agent-ready | 82/100". */
export function renderBadge(score: number, label = "agent-ready"): string {
  const value = `${Math.round(score)}/100`;
  const lw = textWidth(label) + 12;
  const vw = textWidth(value) + 12;
  const w = lw + vw;
  const color = badgeColor(score);
  const l = escapeXml(label);
  const v = escapeXml(value);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${l}: ${v}">
<title>${l}: ${v}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
<clipPath id="r"><rect width="${w}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#555"/><rect x="${lw}" width="${vw}" height="20" fill="${color}"/><rect width="${w}" height="20" fill="url(#s)"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="${lw / 2}" y="15" fill="#010101" fill-opacity=".3">${l}</text><text x="${lw / 2}" y="14">${l}</text>
<text x="${lw + vw / 2}" y="15" fill="#010101" fill-opacity=".3">${v}</text><text x="${lw + vw / 2}" y="14">${v}</text>
</g>
</svg>
`;
}
