/**
 * Crisp inline SVG logos for all 34 companies, 4 corners, minigames & Breaking News.
 * Zero external dependencies — renders razor-sharp on PC & iPad Retina, online & offline.
 */

export const BRAND_LOGOS = {
  // === CORNERS ===
  corner_go: `<svg viewBox="0 0 80 80" class="tile-svg corner-svg">
    <text x="40" y="16" text-anchor="middle" font-size="6.4" font-weight="800" fill="#111" font-family="Montserrat,sans-serif" letter-spacing="0.3">COLLECT $2,000</text>
    <text x="40" y="24" text-anchor="middle" font-size="6.2" font-weight="800" fill="#111" font-family="Montserrat,sans-serif" letter-spacing="0.2">SALARY AS YOU PASS</text>
    <text x="40" y="51" text-anchor="middle" font-size="28" font-weight="700" fill="#d92323" stroke="#111" stroke-width="1.2" font-family="Oswald,sans-serif" letter-spacing="1">GO</text>
    <polygon points="14,62 54,62 54,57 68,65 54,73 54,68 14,68" fill="#d92323" stroke="#111" stroke-width="1.6" stroke-linejoin="miter"/>
  </svg>`,

  corner_jail: `<svg viewBox="0 0 80 80" class="tile-svg corner-svg">
    <rect x="2" y="2" width="52" height="52" fill="#f27d26" stroke="#111" stroke-width="1.8"/>
    <g transform="rotate(-45 28 28)">
      <rect x="13" y="12" width="30" height="32" fill="#ffffff" stroke="#111" stroke-width="1.6"/>
      <circle cx="28" cy="23" r="6" fill="#111"/>
      <path d="M18 43 C18 33 38 33 38 43 Z" fill="#111"/>
      <line x1="19" y1="12" x2="19" y2="44" stroke="#111" stroke-width="2.2"/>
      <line x1="25" y1="12" x2="25" y2="44" stroke="#111" stroke-width="2.2"/>
      <line x1="31" y1="12" x2="31" y2="44" stroke="#111" stroke-width="2.2"/>
      <line x1="37" y1="12" x2="37" y2="44" stroke="#111" stroke-width="2.2"/>
      <text x="28" y="9" text-anchor="middle" font-size="6.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif">IN</text>
      <text x="28" y="51" text-anchor="middle" font-size="6.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif">JAIL</text>
    </g>
    <text x="67" y="28" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif" transform="rotate(90 67 28)">JUST</text>
    <text x="28" y="71" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif">VISITING</text>
  </svg>`,

  corner_casino: `<svg viewBox="0 0 80 80" class="tile-svg corner-svg">
    <rect x="12" y="14" width="46" height="44" fill="#d92323" stroke="#111" stroke-width="2"/>
    <rect x="18" y="22" width="34" height="17" fill="#faf8f0" stroke="#111" stroke-width="1.6"/>
    <line x1="29" y1="22" x2="29" y2="39" stroke="#111" stroke-width="1.4"/>
    <line x1="41" y1="22" x2="41" y2="39" stroke="#111" stroke-width="1.4"/>
    <text x="23.5" y="34.5" text-anchor="middle" font-size="12" font-weight="700" fill="#d92323" font-family="Oswald,sans-serif">7</text>
    <text x="35" y="34.5" text-anchor="middle" font-size="12" font-weight="700" fill="#111" font-family="Oswald,sans-serif">7</text>
    <text x="46.5" y="34.5" text-anchor="middle" font-size="12" font-weight="700" fill="#d92323" font-family="Oswald,sans-serif">7</text>
    <rect x="20" y="44" width="30" height="8" fill="#f7e24b" stroke="#111" stroke-width="1.4"/>
    <polyline points="58,36 67,36 67,18" fill="none" stroke="#111" stroke-width="2.6" stroke-linecap="square"/>
    <circle cx="67" cy="15" r="4.5" fill="#d92323" stroke="#111" stroke-width="1.6"/>
    <text x="40" y="72" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif">CASINO</text>
  </svg>`,

  corner_go_jail: `<svg viewBox="0 0 80 80" class="tile-svg corner-svg">
    <text x="40" y="13" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif">GO TO</text>
    <polygon points="24,25 56,25 51,16 29,16" fill="#15459e" stroke="#111" stroke-width="1.6"/>
    <rect x="36" y="18" width="8" height="4" fill="#f7e24b" stroke="#111" stroke-width="1"/>
    <circle cx="40" cy="33" r="8.5" fill="#ffffff" stroke="#111" stroke-width="1.8"/>
    <circle cx="37" cy="32" r="1.4" fill="#111"/>
    <circle cx="43" cy="32" r="1.4" fill="#111"/>
    <path d="M36 37 H44" stroke="#111" stroke-width="1.6"/>
    <path d="M23 58 L27 43 H53 L57 58 Z" fill="#15459e" stroke="#111" stroke-width="1.8"/>
    <circle cx="33" cy="54" r="5" fill="none" stroke="#111" stroke-width="2"/>
    <circle cx="47" cy="54" r="5" fill="none" stroke="#111" stroke-width="2"/>
    <line x1="38" y1="54" x2="42" y2="54" stroke="#111" stroke-width="2"/>
    <text x="40" y="72" text-anchor="middle" font-size="8.5" font-weight="700" fill="#d92323" font-family="Oswald,sans-serif">JAIL</text>
  </svg>`,

  // === SPECIAL TILES ===
  news: `<svg viewBox="0 0 64 64" class="tile-svg">
    <path d="M20 22 C20 12 44 12 44 23 C44 30 35 32 35 39 H28 C28 29 36 28 36 22 C36 18 28 18 28 23 Z" fill="currentColor" stroke="#111" stroke-width="1.8" stroke-linejoin="miter"/>
    <rect x="28" y="44" width="7" height="7" fill="currentColor" stroke="#111" stroke-width="1.8"/>
  </svg>`,

  minigame_tax: `<svg viewBox="0 0 64 64" class="tile-svg">
    <rect x="13" y="10" width="38" height="44" fill="#faf8f0" stroke="#111" stroke-width="2"/>
    <line x1="20" y1="20" x2="44" y2="20" stroke="#111" stroke-width="2"/>
    <line x1="20" y1="27" x2="40" y2="27" stroke="#111" stroke-width="1.8"/>
    <rect x="18" y="34" width="28" height="14" fill="#d92323" stroke="#111" stroke-width="1.6"/>
    <text x="32" y="45" text-anchor="middle" font-size="11" font-weight="700" fill="#ffffff" font-family="Oswald,sans-serif" letter-spacing="1">TAX</text>
  </svg>`,

  minigame_briefcase: `<svg viewBox="0 0 64 64" class="tile-svg">
    <path d="M24 20 V13 H40 V20" fill="none" stroke="#111" stroke-width="3" stroke-linecap="square"/>
    <rect x="10" y="20" width="44" height="32" fill="#f27d26" stroke="#111" stroke-width="2"/>
    <line x1="10" y1="32" x2="54" y2="32" stroke="#111" stroke-width="2"/>
    <rect x="27" y="28" width="10" height="9" fill="#f7e24b" stroke="#111" stroke-width="1.6"/>
    <text x="32" y="47" text-anchor="middle" font-size="8.5" font-weight="700" fill="#111" font-family="Oswald,sans-serif">CASE</text>
  </svg>`,

  minigame_memecoin: `<svg viewBox="0 0 64 64" class="tile-svg">
    <circle cx="32" cy="32" r="22" fill="#f7e24b" stroke="#111" stroke-width="2.2"/>
    <circle cx="32" cy="32" r="16" fill="#faf8f0" stroke="#111" stroke-width="1.6"/>
    <line x1="32" y1="10" x2="32" y2="54" stroke="#111" stroke-width="1.2"/>
    <line x1="10" y1="32" x2="54" y2="32" stroke="#111" stroke-width="1.2"/>
    <circle cx="32" cy="32" r="7" fill="#d92323" stroke="#111" stroke-width="1.5"/>
    <polygon points="32,6 28,13 36,13" fill="#d92323" stroke="#111" stroke-width="1.2"/>
  </svg>`,

  minigame_hacker: `<svg viewBox="0 0 64 64" class="tile-svg">
    <rect x="9" y="13" width="46" height="32" fill="#111111" stroke="#111" stroke-width="2"/>
    <rect x="13" y="17" width="38" height="24" fill="#1e3a28" stroke="#4ade80" stroke-width="1.4"/>
    <polyline points="19,25 26,29 19,33" fill="none" stroke="#4ade80" stroke-width="2.4" stroke-linecap="square"/>
    <line x1="29" y1="33" x2="41" y2="33" stroke="#4ade80" stroke-width="2.4"/>
    <rect x="26" y="45" width="12" height="4" fill="#111"/>
    <rect x="18" y="49" width="28" height="3.5" fill="#111"/>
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
    case 'NEWS': {
      const ink = space.id === 2 ? '#1d4ed8' : space.id === 26 ? '#d92323' : space.id === 35 ? '#f27d26' : '#b81d7a';
      return `<span class="news-ink" style="color:${ink};display:contents">${BRAND_LOGOS.news}</span>`;
    }
    case 'MINIGAME_TAX': return BRAND_LOGOS.minigame_tax;
    case 'MINIGAME_BRIEFCASE': return BRAND_LOGOS.minigame_briefcase;
    case 'MINIGAME_MEMECOIN': return BRAND_LOGOS.minigame_memecoin;
    case 'MINIGAME_HACKER': return BRAND_LOGOS.minigame_hacker;
    default: return '';
  }
}
