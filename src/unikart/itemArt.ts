/** Crisp campus marketplace SVG illustrations (data URIs, zero external fetches) */

function scene(body: string, bgA = '#f5f1ff', bgB = '#e8dffb'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgA}"/>
        <stop offset="100%" stop-color="${bgB}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="220" fill="url(#g)"/>
    <ellipse cx="160" cy="186" rx="88" ry="14" fill="rgba(26,16,56,0.14)"/>
    ${body}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const campusArt: Record<string, string> = {
  calculator: scene(`
    <rect x="108" y="28" width="104" height="158" rx="14" fill="#1e1b4b"/>
    <rect x="118" y="42" width="84" height="36" rx="6" fill="#d9f0dc" stroke="#94a3b8" stroke-width="2"/>
    <text x="194" y="66" text-anchor="end" font-family="monospace" font-size="16" font-weight="700" fill="#14532d">sin(π/2)</text>
    <circle cx="160" cy="96" r="14" fill="#4f46e5"/>
    <g fill="#f8fafc">
      <rect x="120" y="118" width="17" height="12" rx="3"/><rect x="142" y="118" width="17" height="12" rx="3"/><rect x="164" y="118" width="17" height="12" rx="3"/><rect x="186" y="118" width="17" height="12" rx="3" fill="#c19de7"/>
      <rect x="120" y="136" width="17" height="12" rx="3"/><rect x="142" y="136" width="17" height="12" rx="3"/><rect x="164" y="136" width="17" height="12" rx="3"/><rect x="186" y="136" width="17" height="12" rx="3" fill="#c19de7"/>
      <rect x="120" y="154" width="17" height="12" rx="3"/><rect x="142" y="154" width="17" height="12" rx="3"/><rect x="164" y="154" width="17" height="12" rx="3"/><rect x="186" y="154" width="17" height="12" rx="3" fill="#0056ff"/>
    </g>
  `, '#eef2ff', '#ddd6fe'),

  deskSetup: scene(`
    <rect x="76" y="66" width="168" height="104" rx="14" fill="#312e81"/>
    <rect x="88" y="78" width="144" height="80" rx="8" fill="#c19de7"/>
    <text x="160" y="122" text-anchor="middle" font-family="Roboto,sans-serif" font-size="16" font-weight="800" fill="#1a1038">SOLAR + BOX</text>
  `, '#f3e8ff', '#e0e7ff'),

  textbook: scene(`
    <g transform="rotate(-6 160 112)">
      <rect x="92" y="34" width="136" height="154" rx="8" fill="#0d0d2b"/>
      <rect x="104" y="34" width="124" height="154" rx="6" fill="#6650a4"/>
      <rect x="116" y="52" width="100" height="44" rx="6" fill="#ffffff"/>
      <text x="166" y="73" text-anchor="middle" font-family="Roboto,sans-serif" font-size="11" font-weight="900" fill="#0d0d2b">ALGORITHMS</text>
      <text x="166" y="88" text-anchor="middle" font-family="Roboto,sans-serif" font-size="9" font-weight="700" fill="#6650a4">4TH EDITION</text>
      <line x1="120" y1="120" x2="206" y2="120" stroke="#e9d5ff" stroke-width="4" stroke-linecap="round"/>
      <line x1="120" y1="136" x2="188" y2="136" stroke="#c19de7" stroke-width="4" stroke-linecap="round"/>
      <rect x="104" y="170" width="124" height="18" rx="4" fill="#f8fafc"/>
    </g>
  `, '#f5f0ff', '#dbeafe'),

  notes: scene(`
    <rect x="92" y="32" width="136" height="156" rx="10" fill="#fffdf7" stroke="#6650a4" stroke-width="3"/>
    <g fill="#0d0d2b">
      <circle cx="92" cy="52" r="5"/><circle cx="92" cy="76" r="5"/><circle cx="92" cy="100" r="5"/><circle cx="92" cy="124" r="5"/><circle cx="92" cy="148" r="5"/><circle cx="92" cy="172" r="5"/>
    </g>
    <rect x="112" y="52" width="96" height="16" rx="4" fill="#ede9fe"/>
    <text x="160" y="64" text-anchor="middle" font-family="Roboto,sans-serif" font-size="10" font-weight="800" fill="#6650a4">DBMS + OS PYQ</text>
    <g stroke="#94a3b8" stroke-width="3" stroke-linecap="round">
      <line x1="112" y1="86" x2="206" y2="86"/>
      <line x1="112" y1="104" x2="196" y2="104"/>
      <line x1="112" y1="122" x2="208" y2="122"/>
      <line x1="112" y1="140" x2="180" y2="140"/>
      <line x1="112" y1="158" x2="200" y2="158"/>
    </g>
    <rect x="112" y="132" width="44" height="16" rx="4" fill="#fde68a" opacity="0.7"/>
  `, '#fffdf4', '#ede9fe'),

  drafter: scene(`
    <line x1="72" y1="156" x2="162" y2="54" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
    <line x1="162" y1="54" x2="246" y2="144" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
    <circle cx="162" cy="54" r="14" fill="#6650a4"/>
    <circle cx="72" cy="156" r="10" fill="#0d0d2b"/>
    <rect x="176" y="132" width="84" height="18" rx="4" fill="#c19de7" stroke="#0d0d2b" stroke-width="2"/>
    <rect x="218" y="96" width="18" height="84" rx="4" fill="#ffffff" stroke="#0d0d2b" stroke-width="2"/>
  `, '#f4f5ff', '#e0e7ff'),

  racket: scene(`
    <g transform="rotate(-28 160 112)">
      <ellipse cx="160" cy="78" rx="42" ry="54" fill="none" stroke="#0056ff" stroke-width="9"/>
      <g stroke="#cbd5e1" stroke-width="1.6">
        <line x1="132" y1="44" x2="132" y2="112"/><line x1="146" y1="30" x2="146" y2="126"/><line x1="160" y1="26" x2="160" y2="130"/><line x1="174" y1="30" x2="174" y2="126"/><line x1="188" y1="44" x2="188" y2="112"/>
        <line x1="122" y1="58" x2="198" y2="58"/><line x1="120" y1="78" x2="200" y2="78"/><line x1="122" y1="98" x2="198" y2="98"/>
      </g>
      <rect x="155" y="128" width="10" height="44" rx="4" fill="#1e1b4b"/>
      <rect x="151" y="168" width="18" height="42" rx="6" fill="#6650a4"/>
    </g>
    <circle cx="222" cy="144" r="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
    <path d="M226 136 L244 120 L248 134 L232 146 Z" fill="#ffffff"/>
  `, '#eff6ff', '#e9d5ff'),

  table: scene(`
    <polygon points="74,98 246,98 266,126 54,126" fill="#c49a6c" stroke="#78350f" stroke-width="3"/>
    <rect x="54" y="124" width="212" height="10" rx="4" fill="#92400e"/>
    <line x1="78" y1="134" x2="66" y2="184" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
    <line x1="242" y1="134" x2="254" y2="184" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
    <rect x="116" y="106" width="88" height="8" rx="4" fill="#1e293b"/>
    <circle cx="226" cy="112" r="9" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>
  `, '#fffbeb', '#fde68a'),

  labCoat: scene(`
    <path d="M120 34 L200 34 L236 70 L214 106 L196 92 L196 186 L124 186 L124 92 L106 106 L84 70 Z" fill="#ffffff" stroke="#6650a4" stroke-width="3"/>
    <path d="M128 34 L160 88 L192 34" fill="#ede9fe" stroke="#6650a4" stroke-width="2.5"/>
    <line x1="160" y1="88" x2="160" y2="186" stroke="#cbd5e1" stroke-width="2"/>
    <circle cx="160" cy="112" r="3.5" fill="#6650a4"/>
    <circle cx="160" cy="136" r="3.5" fill="#6650a4"/>
    <rect x="170" y="114" width="18" height="18" rx="3" fill="#f1f5f9" stroke="#cbd5e1"/>
  `, '#f5f3ff', '#e0e7ff'),

  kettle: scene(`
    <path d="M196 86 C230 86 230 144 196 144" fill="none" stroke="#1e1b4b" stroke-width="11" stroke-linecap="round"/>
    <path d="M114 66 L194 66 L202 174 L108 174 Z" fill="#e2e8f0" stroke="#64748b" stroke-width="2.5"/>
    <path d="M110 74 L84 86 L112 108 Z" fill="#cbd5e1"/>
    <rect x="128" y="48" width="54" height="18" rx="6" fill="#0d0d2b"/>
    <rect x="148" y="98" width="14" height="54" rx="7" fill="#c19de7"/>
  `, '#f8fafc', '#e9d5ff'),
};
