/**
 * Studio-lit crisp vector product illustrations (data URIs) so SnapShop's
 * offline catalog renders cleanly at any resolution across all 7 categories
 * without external hotlinks or blurry screenshot crops.
 */

function encodeSvg(body: string, bgA = '#ffffff', bgB = '#f3f5fc'): string {
  const doc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <defs>
      <radialGradient id="bg" cx="50%" cy="38%" r="72%">
        <stop offset="0%" stop-color="${bgA}"/>
        <stop offset="100%" stop-color="${bgB}"/>
      </radialGradient>
      <radialGradient id="sh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(30,27,75,0.22)"/>
        <stop offset="100%" stop-color="rgba(30,27,75,0)"/>
      </radialGradient>
    </defs>
    <rect width="240" height="240" rx="28" fill="url(#bg)"/>
    <ellipse cx="120" cy="196" rx="64" ry="12" fill="url(#sh)"/>
    ${body}
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(doc)}`;
}

export const productArt: Record<string, string> = {
  smartSpeaker: encodeSvg(`
    <defs>
      <radialGradient id="orb" cx="35%" cy="30%" r="75%">
        <stop offset="0%" stop-color="#626d91"/>
        <stop offset="55%" stop-color="#282f4a"/>
        <stop offset="100%" stop-color="#111527"/>
      </radialGradient>
      <linearGradient id="ring" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#06b6d4"/>
        <stop offset="50%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#0ea5e9"/>
      </linearGradient>
    </defs>
    <ellipse cx="120" cy="176" rx="58" ry="14" fill="url(#ring)" opacity="0.85"/>
    <circle cx="120" cy="116" r="68" fill="url(#orb)"/>
    <path d="M59 148 Q120 198 181 148 L175 162 Q120 194 65 162 Z" fill="#0f172a"/>
    <path d="M68 158 Q120 189 172 158" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/>
    <circle cx="105" cy="54" r="3.5" fill="#94a3b8"/>
    <circle cx="120" cy="51" r="3.5" fill="#94a3b8"/>
    <circle cx="135" cy="54" r="3.5" fill="#94a3b8"/>
    <circle cx="96" cy="96" r="24" fill="rgba(255,255,255,0.08)"/>
  `, '#f9fbff', '#e8eefc'),

  smartWatch: encodeSvg(`
    <defs>
      <linearGradient id="strap" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#1e293b"/>
        <stop offset="45%" stop-color="#475569"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
      <linearGradient id="dial" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#334155"/>
        <stop offset="55%" stop-color="#0b1020"/>
        <stop offset="100%" stop-color="#1e1b4b"/>
      </linearGradient>
    </defs>
    <rect x="96" y="28" width="48" height="58" rx="10" fill="url(#strap)"/>
    <rect x="96" y="152" width="48" height="58" rx="10" fill="url(#strap)"/>
    <rect x="166" y="108" width="12" height="22" rx="4" fill="#334155"/>
    <circle cx="120" cy="118" r="54" fill="#1e293b"/>
    <circle cx="120" cy="118" r="46" fill="url(#dial)" stroke="#94a3b8" stroke-width="2"/>
    <path d="M84 140 Q120 100 156 96" fill="none" stroke="#f59e0b" stroke-width="2" opacity="0.5"/>
    <line x1="120" y1="118" x2="120" y2="86" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="120" y1="118" x2="146" y2="128" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
    <circle cx="120" cy="118" r="4.5" fill="#f8fafc"/>
    <text x="120" y="148" text-anchor="middle" font-family="Roboto,sans-serif" font-size="11" font-weight="700" fill="#a5b4fc">10:09</text>
  `, '#fcfdff', '#ebeffa'),

  headphones: encodeSvg(`
    <defs>
      <linearGradient id="hp" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#3b82f6"/>
        <stop offset="50%" stop-color="#4f46e5"/>
        <stop offset="100%" stop-color="#1e1b4b"/>
      </linearGradient>
    </defs>
    <path d="M62 128 C62 62 178 62 178 128" fill="none" stroke="#1e293b" stroke-width="18" stroke-linecap="round"/>
    <path d="M72 110 C78 72 162 72 168 110" fill="none" stroke="url(#hp)" stroke-width="6" stroke-linecap="round"/>
    <rect x="46" y="114" width="32" height="58" rx="16" fill="#1e293b"/>
    <rect x="64" y="120" width="16" height="46" rx="8" fill="#06b6d4"/>
    <rect x="162" y="114" width="32" height="58" rx="16" fill="#1e293b"/>
    <rect x="160" y="120" width="16" height="46" rx="8" fill="#ec4899"/>
    <path d="M60 162 Q68 184 96 182" fill="none" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
    <circle cx="98" cy="182" r="5" fill="#4f46e5"/>
  `, '#fafbff', '#e7ecfc'),

  earbuds: encodeSvg(`
    <defs>
      <linearGradient id="case" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#dce2f5"/>
      </linearGradient>
    </defs>
    <rect x="64" y="116" width="112" height="68" rx="30" fill="url(#case)" stroke="#cbd5e1" stroke-width="2"/>
    <path d="M64 134 H176" stroke="#cbd5e1" stroke-width="2"/>
    <circle cx="120" cy="154" r="4" fill="#10b981"/>
    <g transform="translate(88,68)">
      <ellipse cx="12" cy="16" rx="18" ry="15" fill="#f8fafc" stroke="#cbd5e1"/>
      <rect x="10" y="24" width="12" height="32" rx="6" fill="#f1f5f9" stroke="#cbd5e1"/>
      <circle cx="4" cy="16" r="5" fill="#1e293b"/>
    </g>
    <g transform="translate(152,68) scale(-1,1)">
      <ellipse cx="12" cy="16" rx="18" ry="15" fill="#f8fafc" stroke="#cbd5e1"/>
      <rect x="10" y="24" width="12" height="32" rx="6" fill="#f1f5f9" stroke="#cbd5e1"/>
      <circle cx="4" cy="16" r="5" fill="#1e293b"/>
    </g>
  `, '#fdfeff', '#e9eefb'),

  tablet: encodeSvg(`
    <defs>
      <linearGradient id="scr" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6366f1"/>
        <stop offset="50%" stop-color="#a855f7"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <rect x="44" y="54" width="152" height="122" rx="16" fill="#0f172a"/>
    <rect x="54" y="64" width="132" height="102" rx="8" fill="url(#scr)"/>
    <circle cx="92" cy="100" r="24" fill="rgba(255,255,255,0.22)"/>
    <circle cx="148" cy="130" r="30" fill="rgba(255,255,255,0.16)"/>
    <text x="120" y="114" text-anchor="middle" font-family="Roboto,sans-serif" font-size="14" font-weight="800" fill="#fff">10.4" HD+</text>
    <text x="120" y="132" text-anchor="middle" font-family="Roboto,sans-serif" font-size="10" font-weight="600" fill="#fde68a">6 GB • 128 GB</text>
  `, '#fbfcff', '#ebeefc'),

  smartphone: encodeSvg(`
    <defs>
      <linearGradient id="phscr" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0ea5e9"/>
        <stop offset="55%" stop-color="#4f46e5"/>
        <stop offset="100%" stop-color="#1e1b4b"/>
      </linearGradient>
    </defs>
    <rect x="78" y="34" width="84" height="162" rx="18" fill="#0f172a"/>
    <rect x="84" y="40" width="72" height="150" rx="13" fill="url(#phscr)"/>
    <rect x="108" y="46" width="24" height="7" rx="3.5" fill="#0f172a"/>
    <circle cx="120" cy="112" r="28" fill="rgba(255,255,255,0.16)"/>
    <text x="120" y="96" text-anchor="middle" font-family="Roboto,sans-serif" font-size="19" font-weight="800" fill="#fff">5G</text>
    <rect x="96" y="156" width="48" height="20" rx="8" fill="rgba(255,255,255,0.2)"/>
  `, '#fafcff', '#e7edfc'),

  hoodie: encodeSvg(`
    <defs>
      <linearGradient id="hd" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#334155"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
    </defs>
    <path d="M90 54 C90 36 150 36 150 54 L172 68 L194 128 L168 136 L158 102 L158 182 L82 182 L82 102 L72 136 L46 128 L68 68 Z" fill="url(#hd)"/>
    <path d="M98 54 C106 78 134 78 142 54" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round"/>
    <line x1="112" y1="74" x2="112" y2="108" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
    <line x1="128" y1="74" x2="128" y2="104" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
    <path d="M96 144 H144 L150 168 H90 Z" fill="#1e293b"/>
    <rect x="98" y="108" width="44" height="10" rx="4" fill="#818cf8"/>
  `, '#fcfdff', '#ebedf8'),

  jacket: encodeSvg(`
    <defs>
      <linearGradient id="den" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#60a5fa"/>
        <stop offset="100%" stop-color="#1d4ed8"/>
      </linearGradient>
    </defs>
    <path d="M92 50 L148 50 L176 68 L196 136 L168 144 L156 104 L156 182 L84 182 L84 104 L72 144 L44 136 L64 68 Z" fill="url(#den)"/>
    <path d="M120 50 V182" stroke="#1e3a8a" stroke-width="3"/>
    <path d="M92 50 L120 82 L148 50" fill="none" stroke="#93c5fd" stroke-width="6" stroke-linejoin="round"/>
    <rect x="92" y="100" width="22" height="22" rx="3" fill="#2563eb" stroke="#93c5fd" stroke-width="1.5"/>
    <rect x="126" y="100" width="22" height="22" rx="3" fill="#2563eb" stroke="#93c5fd" stroke-width="1.5"/>
  `, '#fafcff', '#e4effd'),

  tshirt: encodeSvg(`
    <path d="M88 54 L152 54 L190 82 L172 114 L154 104 L154 182 L86 182 L86 104 L68 114 L50 82 Z" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
    <path d="M98 54 C108 72 132 72 142 54" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/>
    <circle cx="120" cy="118" r="20" fill="#fb923c" opacity="0.85"/>
    <path d="M108 118 H132 M120 106 V130" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
  `, '#fffdf7', '#fef2da'),

  sneaker: encodeSvg(`
    <defs>
      <linearGradient id="sn" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#4f46e5"/>
        <stop offset="100%" stop-color="#10b981"/>
      </linearGradient>
    </defs>
    <path d="M40 144 C46 112 72 90 96 86 L122 114 C146 118 176 118 198 138 L200 156 H38 Z" fill="url(#sn)"/>
    <path d="M36 154 H202 C204 166 196 172 184 172 H46 C38 172 34 164 36 154 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
    <path d="M74 134 Q112 150 152 128" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
    <line x1="102" y1="98" x2="112" y2="92" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <line x1="112" y1="108" x2="122" y2="101" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
  `, '#fafcff', '#e6f5f2'),

  runningShoe: encodeSvg(`
    <path d="M42 148 C48 110 74 84 96 88 L124 114 C150 116 184 116 202 142 L202 158 H40 Z" fill="#ef4444"/>
    <path d="M40 154 C96 146 150 162 204 150 L202 170 H44 C38 170 36 162 40 154 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <path d="M74 136 L146 122 L152 132 L78 144 Z" fill="#fef3c7"/>
  `, '#fffbfb', '#fee9e9'),

  analogWatch: encodeSvg(`
    <rect x="102" y="30" width="36" height="58" rx="6" fill="#92400e"/>
    <rect x="102" y="152" width="36" height="58" rx="6" fill="#92400e"/>
    <circle cx="120" cy="120" r="48" fill="#d97706"/>
    <circle cx="120" cy="120" r="42" fill="#fffbeb"/>
    <line x1="120" y1="120" x2="120" y2="92" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="120" y1="120" x2="144" y2="112" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="120" cy="120" r="4" fill="#d97706"/>
    <circle cx="120" cy="86" r="2.5" fill="#475569"/>
    <circle cx="154" cy="120" r="2.5" fill="#475569"/>
    <circle cx="120" cy="154" r="2.5" fill="#475569"/>
    <circle cx="86" cy="120" r="2.5" fill="#475569"/>
  `, '#fffdf8', '#f7edd9'),

  serum: encodeSvg(`
    <defs>
      <linearGradient id="ser" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fde68a"/>
        <stop offset="100%" stop-color="#f97316"/>
      </linearGradient>
    </defs>
    <rect x="110" y="36" width="20" height="24" rx="8" fill="#1e293b"/>
    <rect x="98" y="56" width="44" height="16" rx="5" fill="#f1f5f9" stroke="#cbd5e1"/>
    <rect x="86" y="72" width="68" height="106" rx="18" fill="url(#ser)" opacity="0.92"/>
    <rect x="94" y="100" width="52" height="58" rx="8" fill="#fffdf9"/>
    <text x="120" y="125" text-anchor="middle" font-family="Roboto,sans-serif" font-size="11" font-weight="800" fill="#c2410c">VIT C</text>
    <text x="120" y="140" text-anchor="middle" font-family="Roboto,sans-serif" font-size="8" font-weight="600" fill="#64748b">15% GLOW</text>
  `, '#fffaf5', '#ffedd5'),

  moisturizer: encodeSvg(`
    <rect x="70" y="92" width="100" height="78" rx="22" fill="#fce7f3" stroke="#f9a8d4" stroke-width="2"/>
    <rect x="64" y="74" width="112" height="28" rx="12" fill="#ec4899"/>
    <rect x="88" y="118" width="64" height="34" rx="8" fill="#ffffff"/>
    <text x="120" y="139" text-anchor="middle" font-family="Roboto,sans-serif" font-size="10" font-weight="800" fill="#be185d">HYDRA</text>
  `, '#fff9fc', '#fde7f2'),

  coffeeMug: encodeSvg(`
    <path d="M160 100 C188 100 188 148 158 148" fill="none" stroke="#475569" stroke-width="11" stroke-linecap="round"/>
    <rect x="64" y="80" width="98" height="92" rx="18" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
    <ellipse cx="113" cy="84" rx="46" ry="10" fill="#78350f"/>
    <path d="M98 62 Q92 48 102 38" fill="none" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M124 62 Q130 48 120 38" fill="none" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>
    <rect x="80" y="122" width="66" height="12" rx="6" fill="#e0f2fe"/>
  `, '#fbfdff', '#e5f2fb'),

  deskLamp: encodeSvg(`
    <path d="M84 180 H156 L146 168 H94 Z" fill="#1e293b"/>
    <line x1="120" y1="168" x2="96" y2="112" stroke="#475569" stroke-width="8" stroke-linecap="round"/>
    <line x1="96" y1="112" x2="146" y2="72" stroke="#475569" stroke-width="8" stroke-linecap="round"/>
    <circle cx="96" cy="112" r="8" fill="#4f46e5"/>
    <path d="M126 62 L172 62 L180 94 L120 94 Z" fill="#1e1b4b"/>
    <path d="M124 94 L176 94 L196 154 L106 154 Z" fill="#fef3c7" opacity="0.55"/>
  `, '#fefdf8', '#f0f3fc'),

  kettle: encodeSvg(`
    <path d="M158 92 C188 92 188 148 158 148" fill="none" stroke="#1e293b" stroke-width="10" stroke-linecap="round"/>
    <path d="M72 72 L154 72 L162 174 L68 174 Z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
    <path d="M68 78 L46 90 L70 112 Z" fill="#cbd5e1"/>
    <rect x="84" y="56" width="60" height="18" rx="6" fill="#1e293b"/>
    <rect x="108" y="102" width="12" height="50" rx="6" fill="#38bdf8" opacity="0.6"/>
  `, '#fafcff', '#e6edf6'),

  dumbbell: encodeSvg(`
    <rect x="74" y="114" width="92" height="14" rx="7" fill="#64748b"/>
    <rect x="44" y="84" width="20" height="74" rx="8" fill="#1e293b"/>
    <rect x="64" y="94" width="18" height="54" rx="6" fill="#4f46e5"/>
    <rect x="176" y="84" width="20" height="74" rx="8" fill="#1e293b"/>
    <rect x="158" y="94" width="18" height="54" rx="6" fill="#4f46e5"/>
  `, '#fbfcff', '#e8eaf8'),

  yogaMat: encodeSvg(`
    <g transform="rotate(-14 120 120)">
      <rect x="46" y="92" width="148" height="62" rx="31" fill="#10b981"/>
      <ellipse cx="164" cy="123" rx="28" ry="31" fill="#059669"/>
      <ellipse cx="164" cy="123" rx="18" ry="20" fill="#a7f3d0"/>
      <ellipse cx="164" cy="123" rx="9" ry="10" fill="#047857"/>
      <rect x="88" y="90" width="14" height="66" rx="4" fill="#1e293b"/>
      <rect x="118" y="90" width="14" height="66" rx="4" fill="#1e293b"/>
    </g>
  `, '#f5fdf9', '#d1fae5'),

  controller: encodeSvg(`
    <path d="M52 104 C56 80 86 78 120 84 C154 78 184 80 188 104 L196 154 C198 172 178 178 166 164 L152 146 H88 L74 164 C62 178 42 172 44 154 Z" fill="#1e1b4b"/>
    <path d="M76 112 H96 M86 102 V122" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/>
    <circle cx="154" cy="106" r="5" fill="#10b981"/>
    <circle cx="166" cy="116" r="5" fill="#ef4444"/>
    <circle cx="142" cy="116" r="5" fill="#38bdf8"/>
    <circle cx="154" cy="126" r="5" fill="#f59e0b"/>
    <circle cx="102" cy="134" r="10" fill="#334155" stroke="#818cf8" stroke-width="2"/>
    <circle cx="138" cy="134" r="10" fill="#334155" stroke="#818cf8" stroke-width="2"/>
  `, '#fafaff', '#e9e5ff'),

  keyboard: encodeSvg(`
    <rect x="34" y="88" width="172" height="72" rx="14" fill="#1e293b"/>
    <g fill="#f8fafc">
      <rect x="46" y="100" width="16" height="12" rx="3"/>
      <rect x="66" y="100" width="16" height="12" rx="3"/>
      <rect x="86" y="100" width="16" height="12" rx="3"/>
      <rect x="106" y="100" width="16" height="12" rx="3"/>
      <rect x="126" y="100" width="16" height="12" rx="3"/>
      <rect x="146" y="100" width="16" height="12" rx="3"/>
      <rect x="166" y="100" width="28" height="12" rx="3" fill="#4f46e5"/>
      <rect x="46" y="118" width="24" height="12" rx="3" fill="#a5b4fc"/>
      <rect x="74" y="118" width="16" height="12" rx="3"/>
      <rect x="94" y="118" width="16" height="12" rx="3"/>
      <rect x="114" y="118" width="16" height="12" rx="3"/>
      <rect x="134" y="118" width="16" height="12" rx="3"/>
      <rect x="154" y="118" width="40" height="12" rx="3"/>
      <rect x="46" y="136" width="26" height="12" rx="3"/>
      <rect x="76" y="136" width="82" height="12" rx="3" fill="#10b981"/>
      <rect x="162" y="136" width="32" height="12" rx="3"/>
    </g>
  `, '#f8f9ff', '#e4e7fb'),

  bottle: encodeSvg(`
    <rect x="100" y="34" width="40" height="22" rx="6" fill="#0f172a"/>
    <rect x="92" y="56" width="56" height="122" rx="18" fill="#0ea5e9"/>
    <rect x="92" y="116" width="56" height="44" fill="#0284c7"/>
    <rect x="104" y="72" width="10" height="84" rx="5" fill="rgba(255,255,255,0.28)"/>
  `, '#f4fbff', '#e0f2fe'),

  gamingMouse: encodeSvg(`
    <rect x="82" y="52" width="76" height="128" rx="38" fill="#0f172a"/>
    <line x1="120" y1="56" x2="120" y2="108" stroke="#334155" stroke-width="3"/>
    <rect x="114" y="74" width="12" height="24" rx="6" fill="#4f46e5"/>
    <path d="M90 144 Q120 176 150 144" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round"/>
  `, '#f8fafc', '#e6ebf5'),
};
