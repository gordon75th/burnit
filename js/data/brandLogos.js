/**
 * Crisp inline SVG logos for all 34 companies, 4 corners, minigames & Breaking News.
 * Zero external dependencies — renders razor-sharp on PC & iPad Retina, online & offline.
 */

export const BRAND_LOGOS = {
  // === CORNERS ===
  corner_go: `<svg viewBox="0 0 64 64" class="tile-svg corner-svg">
    <rect x="6" y="10" width="52" height="44" rx="8" fill="#16a34a" stroke="#14532d" stroke-width="2.5"/>
    <path d="M16 40 L44 20 M44 20 L34 19 M44 20 L42 30" stroke="#fef08a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <text x="32" y="47" text-anchor="middle" font-size="15" font-weight="900" fill="#ffffff" font-family="system-ui,sans-serif">GO</text>
  </svg>`,

  corner_jail: `<svg viewBox="0 0 64 64" class="tile-svg corner-svg">
    <rect x="8" y="8" width="48" height="48" rx="6" fill="#fef3c7" stroke="#78350f" stroke-width="2.5"/>
    <line x1="18" y1="8" x2="18" y2="56" stroke="#475569" stroke-width="3.5"/>
    <line x1="28" y1="8" x2="28" y2="56" stroke="#475569" stroke-width="3.5"/>
    <line x1="38" y1="8" x2="38" y2="56" stroke="#475569" stroke-width="3.5"/>
    <line x1="48" y1="8" x2="48" y2="56" stroke="#475569" stroke-width="3.5"/>
    <circle cx="44" cy="22" r="10" fill="#f59e0b" stroke="#78350f" stroke-width="1.5"/>
    <circle cx="44" cy="22" r="8" fill="#f472b6"/>
    <circle cx="44" cy="22" r="3" fill="#fef3c7"/>
    <circle cx="41" cy="18" r="1" fill="#fff"/>
    <circle cx="47" cy="20" r="1" fill="#fef08a"/>
    <circle cx="43" cy="26" r="1" fill="#38bdf8"/>
    <circle cx="20" cy="42" r="6" fill="none" stroke="#1e293b" stroke-width="2.5"/>
    <circle cx="31" cy="45" r="6" fill="none" stroke="#1e293b" stroke-width="2.5"/>
  </svg>`,

  corner_casino: `<svg viewBox="0 0 64 64" class="tile-svg corner-svg">
    <rect x="10" y="14" width="40" height="40" rx="6" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
    <rect x="15" y="21" width="30" height="16" rx="3" fill="#fef9c3" stroke="#92400e" stroke-width="1.5"/>
    <line x1="25" y1="21" x2="25" y2="37" stroke="#cbd5e1" stroke-width="1.5"/>
    <line x1="35" y1="21" x2="35" y2="37" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="20" y="33" text-anchor="middle" font-size="11" font-weight="900" fill="#dc2626">7</text>
    <text x="30" y="33" text-anchor="middle" font-size="11" font-weight="900" fill="#dc2626">7</text>
    <text x="40" y="33" text-anchor="middle" font-size="11" font-weight="900" fill="#dc2626">7</text>
    <path d="M50 32 L56 32 L56 18" stroke="#475569" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="56" cy="16" r="4.5" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.5"/>
    <rect x="17" y="42" width="26" height="7" rx="2" fill="#f59e0b"/>
  </svg>`,

  corner_go_jail: `<svg viewBox="0 0 64 64" class="tile-svg corner-svg">
    <circle cx="28" cy="24" r="11" fill="#fde68a" stroke="#1e293b" stroke-width="2"/>
    <path d="M16 18 L40 18 L36 10 L20 10 Z" fill="#1d4ed8" stroke="#1e293b" stroke-width="2"/>
    <rect x="25" y="12" width="6" height="4" rx="1" fill="#fbbf24"/>
    <path d="M14 54 C14 40 42 40 42 54 Z" fill="#1d4ed8" stroke="#1e293b" stroke-width="2"/>
    <path d="M40 38 L56 32" stroke="#fde68a" stroke-width="6" stroke-linecap="round"/>
    <circle cx="24" cy="23" r="1.7" fill="#1e293b"/>
    <circle cx="32" cy="23" r="1.7" fill="#1e293b"/>
    <path d="M24 29 Q28 27 32 29" stroke="#1e293b" stroke-width="2" fill="none"/>
  </svg>`,

  // === SPECIAL TILES ===
  news: `<svg viewBox="0 0 64 64" class="tile-svg">
    <text x="32" y="48" text-anchor="middle" font-size="46" font-weight="900" fill="#2563eb" font-family="Georgia,serif">?</text>
  </svg>`,

  minigame_tax: `<svg viewBox="0 0 64 64" class="tile-svg">
    <rect x="14" y="10" width="36" height="44" rx="4" fill="#fff1f2" stroke="#be123c" stroke-width="2.5"/>
    <line x1="21" y1="22" x2="43" y2="22" stroke="#be123c" stroke-width="2.5"/>
    <line x1="21" y1="30" x2="39" y2="30" stroke="#fb7185" stroke-width="2.5"/>
    <text x="32" y="47" text-anchor="middle" font-size="14" font-weight="900" fill="#be123c" font-family="system-ui,sans-serif">TAX</text>
  </svg>`,

  minigame_briefcase: `<svg viewBox="0 0 64 64" class="tile-svg">
    <path d="M24 18 V12 H40 V18" fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/>
    <rect x="10" y="18" width="44" height="34" rx="5" fill="#d97706" stroke="#78350f" stroke-width="2.5"/>
    <rect x="10" y="30" width="44" height="4" fill="#92400e"/>
    <rect x="28" y="27" width="8" height="10" rx="2" fill="#fef08a" stroke="#78350f" stroke-width="1.5"/>
    <text x="32" y="47" text-anchor="middle" font-size="11" font-weight="900" fill="#fef3c7">MYSTERY</text>
  </svg>`,

  minigame_memecoin: `<svg viewBox="0 0 64 64" class="tile-svg">
    <circle cx="32" cy="32" r="22" fill="#facc15" stroke="#a16207" stroke-width="3"/>
    <circle cx="32" cy="32" r="17" fill="#fef08a" stroke="#ca8a04" stroke-width="1.5"/>
    <text x="32" y="39" text-anchor="middle" font-size="22" font-weight="900" fill="#854d0e" font-family="system-ui,sans-serif">Ð</text>
  </svg>`,

  minigame_hacker: `<svg viewBox="0 0 64 64" class="tile-svg">
    <rect x="10" y="14" width="44" height="32" rx="4" fill="#0f172a" stroke="#22c55e" stroke-width="2.5"/>
    <text x="32" y="34" text-anchor="middle" font-size="14" font-weight="900" fill="#4ade80" font-family="monospace">&gt;_HACK</text>
    <path d="M22 52 H42" stroke="#334155" stroke-width="4" stroke-linecap="round"/>
  </svg>`,

  // === COMPANIES ===
  lidl: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="14" y="6" width="52" height="36" rx="4" fill="#0050aa"/>
    <circle cx="40" cy="24" r="14" fill="#fff000" stroke="#e60a14" stroke-width="2.5"/>
    <text x="40" y="29" text-anchor="middle" font-size="14" font-weight="900" fill="#0050aa" font-family="system-ui,sans-serif">LIDL</text>
  </svg>`,

  walmart: `<svg viewBox="0 0 80 48" class="tile-svg">
    <g transform="translate(40,16)" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round">
      <line x1="0" y1="-9" x2="0" y2="-4"/><line x1="0" y1="4" x2="0" y2="9"/>
      <line x1="-8" y1="-4.5" x2="-3.5" y2="-2"/><line x1="3.5" y1="2" x2="8" y2="4.5"/>
      <line x1="-8" y1="4.5" x2="-3.5" y2="2"/><line x1="3.5" y1="-2" x2="8" y2="-4.5"/>
    </g>
    <text x="40" y="40" text-anchor="middle" font-size="12.5" font-weight="800" fill="#0071ce" font-family="system-ui,sans-serif">Walmart</text>
  </svg>`,

  visa: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="31" text-anchor="middle" font-size="22" font-weight="900" font-style="italic" fill="#1a1f71" font-family="system-ui,sans-serif" letter-spacing="1">VISA</text>
    <rect x="14" y="34" width="52" height="3.5" rx="1.5" fill="#f59e0b"/>
  </svg>`,

  nike: `<svg viewBox="0 0 80 48" class="tile-svg">
    <path d="M16 20 C14 31 24 36 38 31 L67 16 L34 25 C26 27 21 25 22 18 Z" fill="#111827"/>
    <text x="40" y="43" text-anchor="middle" font-size="9" font-weight="800" fill="#111827" letter-spacing="2">NIKE</text>
  </svg>`,

  zara: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="32" text-anchor="middle" font-size="22" font-weight="900" fill="#111827" font-family="Georgia,serif" letter-spacing="-1">ZARA</text>
  </svg>`,

  adidas: `<svg viewBox="0 0 80 48" class="tile-svg">
    <g fill="#111827">
      <polygon points="22,30 28,26 33,30 27,30"/>
      <polygon points="31,30 40,18 46,21 37,30"/>
      <polygon points="41,30 52,11 58,14 47,30"/>
    </g>
    <text x="40" y="42" text-anchor="middle" font-size="11" font-weight="800" fill="#111827" font-family="system-ui,sans-serif">adidas</text>
  </svg>`,

  nintendo: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="8" y="13" width="64" height="22" rx="11" fill="#e60012"/>
    <rect x="11.5" y="16.5" width="57" height="15" rx="7.5" fill="#ffffff"/>
    <text x="40" y="27.5" text-anchor="middle" font-size="10.5" font-weight="900" fill="#e60012" font-family="system-ui,sans-serif">Nintendo</text>
  </svg>`,

  playstation: `<svg viewBox="0 0 80 48" class="tile-svg">
    <path d="M35 10 V34 M35 10 L46 14 C50 16 49 24 41 22" stroke="#003791" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M22 31 L34 27 M43 29 L58 33" stroke="#0070cc" stroke-width="3.5" stroke-linecap="round"/>
    <text x="40" y="44" text-anchor="middle" font-size="9.5" font-weight="800" fill="#003791" font-family="system-ui,sans-serif">PlayStation</text>
  </svg>`,

  steam: `<svg viewBox="0 0 80 48" class="tile-svg">
    <circle cx="40" cy="20" r="14" fill="#1b2838"/>
    <circle cx="45" cy="17" r="5" fill="none" stroke="#ffffff" stroke-width="2.5"/>
    <circle cx="34" cy="25" r="3.5" fill="#ffffff"/>
    <line x1="36" y1="24" x2="42" y2="19" stroke="#ffffff" stroke-width="3"/>
    <text x="40" y="44" text-anchor="middle" font-size="10" font-weight="800" fill="#1b2838" font-family="system-ui,sans-serif">STEAM</text>
  </svg>`,

  mcdonalds: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="16" y="4" width="48" height="40" rx="8" fill="#da291c"/>
    <path d="M26 36 C26 14 36 14 40 31 C44 14 54 14 54 36" fill="none" stroke="#ffc72c" stroke-width="5" stroke-linecap="round"/>
  </svg>`,

  dhl: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="8" y="10" width="64" height="28" rx="4" fill="#ffcc00"/>
    <text x="40" y="30" text-anchor="middle" font-size="19" font-weight="900" font-style="italic" fill="#d40511" font-family="system-ui,sans-serif">DHL</text>
  </svg>`,

  starbucks: `<svg viewBox="0 0 80 48" class="tile-svg">
    <circle cx="40" cy="21" r="15" fill="#00704a"/>
    <circle cx="40" cy="21" r="11" fill="none" stroke="#ffffff" stroke-width="1.5"/>
    <path d="M35 16 L40 12 L45 16 L44 26 L36 26 Z" fill="#ffffff"/>
    <text x="40" y="45" text-anchor="middle" font-size="8.5" font-weight="800" fill="#00704a">STARBUCKS</text>
  </svg>`,

  kfc: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="18" y="6" width="44" height="36" rx="6" fill="#a3080c"/>
    <circle cx="40" cy="20" r="9" fill="#ffffff"/>
    <path d="M35 19 Q40 25 45 19" stroke="#111827" stroke-width="2" fill="none"/>
    <text x="40" y="38" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff" font-family="system-ui,sans-serif">KFC</text>
  </svg>`,

  mastercard: `<svg viewBox="0 0 80 48" class="tile-svg">
    <circle cx="32" cy="21" r="12" fill="#eb001b"/>
    <circle cx="48" cy="21" r="12" fill="#f79e1b" fill-opacity="0.88"/>
    <text x="40" y="43" text-anchor="middle" font-size="8.5" font-weight="700" fill="#1e293b">mastercard</text>
  </svg>`,

  instagram: `<svg viewBox="0 0 80 48" class="tile-svg">
    <defs><linearGradient id="igG" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#f59e0b"/><stop offset="50%" stop-color="#ec4899"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs>
    <rect x="22" y="6" width="36" height="36" rx="10" fill="url(#igG)"/>
    <rect x="28" y="12" width="24" height="24" rx="6" fill="none" stroke="#fff" stroke-width="2.5"/>
    <circle cx="40" cy="24" r="5.5" fill="none" stroke="#fff" stroke-width="2.5"/>
    <circle cx="47.5" cy="16.5" r="1.8" fill="#fff"/>
  </svg>`,

  tiktok: `<svg viewBox="0 0 80 48" class="tile-svg">
    <path d="M44 10 V27 A7 7 0 1 1 37 20" fill="none" stroke="#25f4ee" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M46 11 V28 A7 7 0 1 1 39 21" fill="none" stroke="#fe2c55" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M45 10.5 V27.5 A7 7 0 1 1 38 20.5 M45 10.5 C47 15 51 17 55 17" fill="none" stroke="#111827" stroke-width="3.2" stroke-linecap="round"/>
    <text x="40" y="44" text-anchor="middle" font-size="9.5" font-weight="800" fill="#111827">TikTok</text>
  </svg>`,

  youtube: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="18" y="8" width="44" height="26" rx="7" fill="#ff0000"/>
    <polygon points="36,15 36,27 48,21" fill="#ffffff"/>
    <text x="40" y="44" text-anchor="middle" font-size="10" font-weight="800" fill="#111827">YouTube</text>
  </svg>`,

  netflix: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="18" y="6" width="44" height="36" rx="6" fill="#141414"/>
    <path d="M32 36 V12 H37 L43 26 V12 H48 V36 H43 L37 22 V36 Z" fill="#e50914"/>
  </svg>`,

  spotify: `<svg viewBox="0 0 80 48" class="tile-svg">
    <circle cx="40" cy="21" r="14" fill="#1db954"/>
    <path d="M31 17 Q40 14 49 18 M32 22 Q40 19.5 47 23 M33.5 26.5 Q40 24.5 45.5 27" stroke="#ffffff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <text x="40" y="44" text-anchor="middle" font-size="9.5" font-weight="800" fill="#15803d">Spotify</text>
  </svg>`,

  qatar: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="25" text-anchor="middle" font-size="13" font-weight="900" fill="#5c0632" font-family="Georgia,serif">QATAR</text>
    <text x="40" y="37" text-anchor="middle" font-size="8.5" font-weight="700" fill="#881337" letter-spacing="1.5">AIRWAYS</text>
  </svg>`,

  ryanair: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="10" y="10" width="60" height="28" rx="5" fill="#073590"/>
    <path d="M18 22 L28 16 L24 28 Z" fill="#f1c933"/>
    <text x="47" y="28" text-anchor="middle" font-size="10.5" font-weight="900" fill="#f1c933">RYANAIR</text>
  </svg>`,

  turkish: `<svg viewBox="0 0 80 48" class="tile-svg">
    <circle cx="40" cy="19" r="12" fill="#c70a0c"/>
    <path d="M33 21 L47 16 L40 22 L42 26 Z" fill="#ffffff"/>
    <text x="40" y="42" text-anchor="middle" font-size="9.5" font-weight="800" fill="#c70a0c">TURKISH</text>
  </svg>`,

  paypal: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="29" text-anchor="middle" font-size="15.5" font-weight="900" font-style="italic" font-family="system-ui,sans-serif">
      <tspan fill="#003087">Pay</tspan><tspan fill="#0079c1">Pal</tspan>
    </text>
  </svg>`,

  amazon: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="26" text-anchor="middle" font-size="14" font-weight="900" fill="#111827" font-family="system-ui,sans-serif">amazon</text>
    <path d="M22 31 Q40 40 57 30" fill="none" stroke="#ff9900" stroke-width="3" stroke-linecap="round"/>
    <path d="M53 28 L58 30 L55 34" fill="none" stroke="#ff9900" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,

  aliexpress: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="8" y="12" width="64" height="24" rx="5" fill="#ff4747"/>
    <text x="40" y="28" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffffff" font-family="system-ui,sans-serif">AliExpress</text>
  </svg>`,

  fedex: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="30" text-anchor="middle" font-size="18" font-weight="900" font-family="system-ui,sans-serif">
      <tspan fill="#4d148c">Fed</tspan><tspan fill="#ff6600">Ex</tspan>
    </text>
  </svg>`,

  ebay: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="30" text-anchor="middle" font-size="19" font-weight="900" font-family="system-ui,sans-serif">
      <tspan fill="#e53238">e</tspan><tspan fill="#0064d2">b</tspan><tspan fill="#f5af02">a</tspan><tspan fill="#86b817">y</tspan>
    </text>
  </svg>`,

  tesla: `<svg viewBox="0 0 80 48" class="tile-svg">
    <path d="M24 12 Q40 8 56 12 L52 15 Q40 12 28 15 Z M37 15 H43 L40 33 Z" fill="#cc0000"/>
    <text x="40" y="44" text-anchor="middle" font-size="9.5" font-weight="800" fill="#111827" letter-spacing="2">TESLA</text>
  </svg>`,

  bmw: `<svg viewBox="0 0 80 48" class="tile-svg">
    <circle cx="40" cy="24" r="16" fill="#111827"/>
    <circle cx="40" cy="24" r="11" fill="#ffffff"/>
    <path d="M40 24 L40 13 A11 11 0 0 0 29 24 Z" fill="#1d4ed8"/>
    <path d="M40 24 L51 24 A11 11 0 0 1 40 35 Z" fill="#1d4ed8"/>
  </svg>`,

  toyota: `<svg viewBox="0 0 80 48" class="tile-svg">
    <ellipse cx="40" cy="21" rx="16" ry="10.5" fill="none" stroke="#eb0a1e" stroke-width="2.5"/>
    <ellipse cx="40" cy="21" rx="6" ry="10" fill="none" stroke="#eb0a1e" stroke-width="2"/>
    <ellipse cx="40" cy="17" rx="11" ry="4" fill="none" stroke="#eb0a1e" stroke-width="2"/>
    <text x="40" y="42" text-anchor="middle" font-size="9.5" font-weight="800" fill="#111827" letter-spacing="1">TOYOTA</text>
  </svg>`,

  revolut: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="30" text-anchor="middle" font-size="14.5" font-weight="900" fill="#0f172a" font-family="system-ui,sans-serif">Revolut</text>
  </svg>`,

  nvidia: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="20" y="8" width="40" height="22" rx="4" fill="#76b900"/>
    <path d="M27 23 C33 13 47 13 51 21 C45 26 35 25 32 20" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
    <text x="40" y="42" text-anchor="middle" font-size="10.5" font-weight="900" fill="#111827" letter-spacing="1">NVIDIA</text>
  </svg>`,

  openai: `<svg viewBox="0 0 80 48" class="tile-svg">
    <g transform="translate(40,19)" fill="none" stroke="#0f172a" stroke-width="2.2">
      <circle cx="0" cy="-6" r="6"/><circle cx="5.5" cy="-2" r="6"/><circle cx="3.5" cy="5" r="6"/>
      <circle cx="-3.5" cy="5" r="6"/><circle cx="-5.5" cy="-2" r="6"/>
    </g>
    <text x="40" y="43" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0f172a">OpenAI</text>
  </svg>`,

  apple: `<svg viewBox="0 0 80 48" class="tile-svg">
    <path d="M40 16 C35 15 30 19 30 26 C30 33 34 38 38 38 C39.5 38 40.5 37 42 37 C43.5 37 44.5 38 46 38 C49.5 38 52 33 52 29 C48 27 48 21 52 19 C50 16 46 15 44 16 C42.5 16.6 41.2 16.6 40 16 Z" fill="#111827"/>
    <path d="M41 14 C41 10 44 7 47 7 C47 11 44 14 41 14 Z" fill="#111827"/>
  </svg>`,

  google: `<svg viewBox="0 0 80 48" class="tile-svg">
    <text x="40" y="30" text-anchor="middle" font-size="15.5" font-weight="800" font-family="system-ui,sans-serif">
      <tspan fill="#4285f4">G</tspan><tspan fill="#ea4335">o</tspan><tspan fill="#fbbc05">o</tspan><tspan fill="#4285f4">g</tspan><tspan fill="#34a853">l</tspan><tspan fill="#ea4335">e</tspan>
    </text>
  </svg>`,

  microsoft: `<svg viewBox="0 0 80 48" class="tile-svg">
    <rect x="28" y="8" width="10" height="10" fill="#f25022"/>
    <rect x="40" y="8" width="10" height="10" fill="#7fba00"/>
    <rect x="28" y="20" width="10" height="10" fill="#00a4ef"/>
    <rect x="40" y="20" width="10" height="10" fill="#ffb900"/>
    <text x="40" y="43" text-anchor="middle" font-size="9.5" font-weight="800" fill="#334155">Microsoft</text>
  </svg>`,
};

export function getFallbackLogoSvg(logoId) {
  return BRAND_LOGOS[logoId] || '';
}

export function getSpaceSvg(space) {
  if (space.logoId) {
    const safeName = String(space.name || space.logoId).replaceAll('"', '&quot;');
    return `<img class="brand-logo-img" src="assets/logos/${space.logoId}.svg" alt="${safeName}" data-fallback-logo="${space.logoId}" loading="eager" draggable="false">`;
  }
  switch (space.type) {
    case 'CORNER_GO': return BRAND_LOGOS.corner_go;
    case 'CORNER_JAIL': return BRAND_LOGOS.corner_jail;
    case 'CORNER_CASINO': return BRAND_LOGOS.corner_casino;
    case 'CORNER_GO_JAIL': return BRAND_LOGOS.corner_go_jail;
    case 'NEWS': return BRAND_LOGOS.news;
    case 'MINIGAME_TAX': return BRAND_LOGOS.minigame_tax;
    case 'MINIGAME_BRIEFCASE': return BRAND_LOGOS.minigame_briefcase;
    case 'MINIGAME_MEMECOIN': return BRAND_LOGOS.minigame_memecoin;
    case 'MINIGAME_HACKER': return BRAND_LOGOS.minigame_hacker;
    default: return '';
  }
}
