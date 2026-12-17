/**
 * Crisp flat/monoline SVG icon, classic metallic pewter token, slot symbol,
 * card suit, house/hotel, and Monopoly banknote stack library.
 * Zero Unicode emojis.
 */

export const TOKEN_IDS = [
  'tophat',
  'racecar',
  'battleship',
  'thimble',
  'terrier',
  'boot',
  'wheelbarrow',
  'iron',
  'briefcase',
  'rocket',
];

export const TOKEN_LABELS = {
  tophat: 'Top Hat',
  racecar: 'Race Car',
  battleship: 'Battleship',
  thimble: 'Thimble',
  terrier: 'Scottie Dog',
  boot: 'Boot',
  wheelbarrow: 'Wheelbarrow',
  iron: 'Iron',
  briefcase: 'Briefcase',
  rocket: 'Rocket',
};

const LEGACY_TOKEN_MAP = {
  '🎩': 'tophat',
  '🚀': 'racecar',
  '🦊': 'terrier',
  '💎': 'battleship',
  '🦈': 'boot',
  '👑': 'thimble',
  '🤖': 'iron',
  '🐉': 'wheelbarrow',
  '🍕': 'briefcase',
  '🦄': 'rocket',
  '🏆': 'tophat',
};

export function normalizeTokenId(avatarOrLegacy) {
  if (!avatarOrLegacy) return 'tophat';
  if (TOKEN_LABELS[avatarOrLegacy]) return avatarOrLegacy;
  return LEGACY_TOKEN_MAP[avatarOrLegacy] || 'tophat';
}

export function stripLegacyEmojis(str) {
  if (str == null) return '';
  return String(str)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{23E9}-\u{23FA}\u2B50\u2705\u274C\u2728\u26A0\u26A1\u23F1\u23F3\u23F8\u25B6\u23ED\u2714\u2716\uFE0F]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const UI_ICONS = {
  building: `<path d="M4 21V5l8-2 8 2v16M4 21h16M8 8h2v2H8zm6 0h2v2h-2zm-6 4h2v2H8zm6 0h2v2h-2zm-3 9v-4h2v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0V4zm0 2H4v3a3 3 0 0 0 3 3m10-6h3v3a3 3 0 0 1-3 3m-5 4v4m-4 3h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  help: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.8-2.5 2.2-2.5 4M12 17.5v.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  feltClassic: `<rect x="3" y="5" width="18" height="14" fill="#2c5138" stroke="currentColor" stroke-width="2"/><rect x="7" y="8" width="10" height="8" fill="#cde6d0" stroke="currentColor" stroke-width="1.5"/>`,
  feltDeep: `<rect x="3" y="5" width="18" height="14" fill="#173020" stroke="currentColor" stroke-width="2"/><path d="M15 8a4 4 0 1 0 2 7 3 3 0 0 1-2-7z" fill="#cde6d0"/>`,
  gamepad: `<path d="M5 9h14l2 8-4 2-3-3h-4l-3 3-4-2 2-8zm3 3v3m-1.5-1.5h3M15.5 12h.5m2 2h.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  globe: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  link: `<path d="M10 14l4-4M8.5 15.5a3.5 3.5 0 0 1 0-5l2-2a3.5 3.5 0 0 1 5 5l-1 1M15.5 8.5a3.5 3.5 0 0 1 0 5l-2 2a3.5 3.5 0 0 1-5-5l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  save: `<path d="M4 4h13l3 3v13H4V4zm3 0v5h9V4m-8 10h8v6H8v-6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/>`,
  clipboard: `<rect x="6" y="5" width="12" height="16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 5V3h6v2M9 11h6M9 15h6" fill="none" stroke="currentColor" stroke-width="2"/>`,
  timer: `<circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 13V9m0 4l3 2M9 3h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  rocket: `<path d="M12 3c4 3 5 7 5 11l-5 3-5-3c0-4 1-8 5-11zm-5 11l-3 3v3l3-2m10-4l3 3v3l-3-2m-5 2v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/><circle cx="12" cy="10" r="1.5" fill="currentColor"/>`,
  search: `<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>`,
  volumeHigh: `<path d="M4 9h4l5-4v14l-5-4H4V9zm12-2a7 7 0 0 1 0 10m3-13a11 11 0 0 1 0 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  volumeLow: `<path d="M4 9h4l5-4v14l-5-4H4V9zm12 0a5 5 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  volumeMute: `<path d="M4 9h4l5-4v14l-5-4H4V9zm12 1l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  sleep: `<path d="M5 7h6l-6 6h6m3-9h5l-5 5h5m-3 5h4l-4 4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"/>`,
  hand: `<path d="M7 13V6h2v5m0-7h2v7m0-6h2v6m0-4h2v7l2-2 2 1-3 7a5 5 0 0 1-5 3h-2a5 5 0 0 1-5-5v-4h3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="miter"/>`,
  users: `<circle cx="9" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-12a2.5 2.5 0 0 1 0 5m1 2a3.5 3.5 0 0 1 4 3.5V20" fill="none" stroke="currentColor" stroke-width="2"/>`,
  chartUp: `<path d="M3 17l6-6 4 4 8-8m-5 0h5v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>`,
  chartDown: `<path d="M3 7l6 6 4-4 8 8m-5 0h5v-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>`,
  briefcase: `<rect x="3" y="7" width="18" height="13" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 7V4h8v3M3 12h18" fill="none" stroke="currentColor" stroke-width="2"/>`,
  cash: `<rect x="2" y="6" width="20" height="12" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 9v6M18 9v6" stroke="currentColor" stroke-width="1.8"/>`,
  dice: `<rect x="3" y="3" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/><circle cx="16" cy="8" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="8" cy="16" r="1.4" fill="currentColor"/><circle cx="16" cy="16" r="1.4" fill="currentColor"/>`,
  bot: `<rect x="5" y="7" width="14" height="12" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7V3m-3 0h6M2 12h3m14 0h3M9 12h1.5M13.5 12H15M9 16h6" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  pause: `<rect x="6" y="5" width="4" height="14" fill="currentColor"/><rect x="14" y="5" width="4" height="14" fill="currentColor"/>`,
  play: `<polygon points="6,4 20,12 6,20" fill="currentColor"/>`,
  bolt: `<polygon points="13,2 5,14 11,14 10,22 19,10 13,10" fill="currentColor"/>`,
  handshake: `<path d="M2 12l5-5 5 3 5-3 5 5-4 4-4-2-2 2-3-2-3 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/>`,
  endTurn: `<polygon points="4,5 14,12 4,19" fill="currentColor"/><rect x="16" y="5" width="3.5" height="14" fill="currentColor"/>`,
  crown: `<path d="M3 18h18V8l-4.5 4L12 5l-4.5 7L3 8v10z" fill="currentColor"/>`,
  bank: `<path d="M3 9l9-5 9 5H3zm2 2v7m4-7v7m6-7v7m4-7v7M2 20h20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  unlock: `<rect x="5" y="11" width="14" height="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.5" fill="none" stroke="currentColor" stroke-width="2"/>`,
  shield: `<path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" fill="none" stroke="currentColor" stroke-width="2"/>`,
  island: `<path d="M3 19h18M7 19c1-3 8-3 9 0M12 16V9m0 0c-3-2-5 0-5 0m5 0c3-2 5 0 5 0m-5 0c-2-4-5-2-5-2m5 2c2-4 5-2 5-2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="square"/>`,
  plane: `<path d="M2 16l8-3V5l2-2 2 2v8l8 3v2l-8-1.5V20l3 1.5V23l-5-1-5 1v-1.5l3-1.5v-3.5L2 18z" fill="currentColor"/>`,
  gavel: `<path d="M4 20h10M7 17l7-7m-2-5l5 5-3 3-5-5 3-3zm5 5l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  shark: `<path d="M3 16c4 0 7-4 9-10 2 4 4 6 9 6-3 2-5 4-9 4H3z" fill="currentColor"/>`,
  diamond: `<polygon points="6,4 18,4 22,10 12,21 2,10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/><path d="M2 10h20M12 4l-3 6 3 11 3-11-3-6" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
  snowflake: `<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9 4l3 3 3-3M9 20l3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square"/>`,
  warning: `<polygon points="12,3 22,20 2,20" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10v4m0 3v.5" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  check: `<polyline points="4,13 9,18 20,6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/>`,
  skull: `<path d="M6 10a6 6 0 1 1 12 0c0 2.5-1 4-2 5v4H8v-4c-1-1-2-2.5-2-5z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9.5" cy="10.5" r="1.3" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1.3" fill="currentColor"/><path d="M10 16v3m4-3v3" stroke="currentColor" stroke-width="1.8"/>`,
  sparkle: `<path d="M12 2l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="currentColor"/>`,
  refresh: `<path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2.5-2.5A5.5 5.5 0 1 0 17.5 14h2.5A8 8 0 0 1 4 12z" fill="currentColor"/>`,
  slotMachine: `<rect x="3" y="5" width="14" height="15" fill="none" stroke="currentColor" stroke-width="2"/><rect x="6" y="8" width="8" height="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M17 12h3V7m-3 8h-3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="20" cy="6" r="1.5" fill="currentColor"/>`,
  roulette: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3v5m0 8v5M3 12h5m8 0h5M5.6 5.6l3.5 3.5m5.8 5.8l3.5 3.5M18.4 5.6l-3.5 3.5m-5.8 5.8l-3.5 3.5" stroke="currentColor" stroke-width="1.5"/>`,
  cards: `<rect x="4" y="6" width="11" height="15" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 6V3h11v15h-5" fill="none" stroke="currentColor" stroke-width="2"/>`,
  target: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>`,
  walk: `<circle cx="13" cy="5" r="2" fill="currentColor"/><path d="M12 8l-3 5-3 6m6-11l3 4 3 1m-6 0l3 4 1 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  boom: `<polygon points="12,2 14.5,8 21,6 16.5,11.5 22,15 15.5,16 17,22 12,17.5 7,22 8.5,16 2,15 7.5,11.5 3,6 9.5,8" fill="currentColor"/>`,
  envelope: `<rect x="3" y="5" width="18" height="14" fill="none" stroke="currentColor" stroke-width="2"/><polyline points="3,6 12,13 21,6" fill="none" stroke="currentColor" stroke-width="2"/>`,
  suitcase: `<rect x="4" y="6" width="16" height="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 6V3h6v3M9 6v14M15 6v14" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  box: `<path d="M3 8l9-5 9 5v8l-9 5-9-5V8zm0 0l9 5 9-5m-9 5v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/>`,
  megaphone: `<path d="M3 10v4h4l9 4V6l-9 4H3zm5 4l2 5h2l-1-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/>`,
  coin: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v10m-2.5-8h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  news: `<rect x="3" y="4" width="18" height="16" fill="none" stroke="currentColor" stroke-width="2"/><rect x="6" y="7" width="6" height="5" fill="currentColor"/><path d="M14 8h4M14 11h4M6 15h12M6 18h9" stroke="currentColor" stroke-width="1.8"/>`,
  spy: `<path d="M4 11h16l-2-6H6L4 11zm-2 0h20" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.5" cy="16.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="15.5" cy="16.5" r="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 16.5h2" stroke="currentColor" stroke-width="2"/>`,
  satellite: `<rect x="9" y="9" width="6" height="6" transform="rotate(-45 12 12)" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 7l3-3 4 4-3 3zm10 10l3-3 4 4-3 3zM5 19a6 6 0 0 1 0-6" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  donut: `<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/>`,
  bull: `<path d="M4 5c0 4 2 6 5 6h6c3 0 5-2 5-6m-13 6l-2 8h14l-2-8M9 15h2m2 0h2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  crane: `<path d="M5 20V4h15M5 8h8M17 4v9m-2 0h4v4h-4zM3 20h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  whale: `<path d="M3 14c0-5 5-8 11-8 3 0 5 1 6 3-1 3-3 5-6 6H5l-2 3v-4zm14-7l2-3 2 2-2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/>`,
  card: `<rect x="2" y="5" width="20" height="14" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 10h20M6 15h5" stroke="currentColor" stroke-width="2"/>`,
  bell: `<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4l2-2zm4 2a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/>`,
  parachute: `<path d="M4 11a8 8 0 0 1 16 0H4zm0 0l8 9 8-9m-8-1v10" fill="none" stroke="currentColor" stroke-width="1.9"/>`,
  fuel: `<rect x="5" y="4" width="10" height="16" fill="none" stroke="currentColor" stroke-width="2"/><rect x="7.5" y="6.5" width="5" height="4" fill="currentColor"/><path d="M15 8h3v8a2 2 0 0 0 2 2" fill="none" stroke="currentColor" stroke-width="2"/>`,
  siren: `<path d="M7 17v-5a5 5 0 0 1 10 0v5M5 17h14v3H5v-3zm7-14v3m-6-1l2 2m10-2l-2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/>`,
  star: `<polygon points="12,3 14.8,9 21,9.8 16.4,14.2 17.6,20.5 12,17.4 6.4,20.5 7.6,14.2 3,9.8 9.2,9" fill="currentColor"/>`,
  hotel: `<rect x="4" y="4" width="16" height="17" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8h2v2H8zm6 0h2v2h-2zm-6 4h2v2H8zm6 0h2v2h-2zm-3 9v-4h2v4" fill="currentColor"/>`,
  terminal: `<rect x="3" y="4" width="18" height="16" fill="none" stroke="currentColor" stroke-width="2"/><polyline points="7,9 11,12 7,15" fill="none" stroke="currentColor" stroke-width="2"/><line x1="13" y1="15" x2="17" y2="15" stroke="currentColor" stroke-width="2"/>`,
  fire: `<path d="M12 2c2 4 6 6 6 11a6 6 0 1 1-12 0c0-3 2-5 3-7 0 2 1.5 3 3 3 0-3-1-5 0-7z" fill="currentColor"/>`,
  party: `<polygon points="4,20 9,6 18,15" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 4l1 3m4 2l2-1m-3 5l3 1" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  banana: `<path d="M5 17c5 2 11-2 14-10l-2-2c-2 6-7 10-12 9z" fill="none" stroke="currentColor" stroke-width="2"/>`,
  key: `<circle cx="8" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12h9v4m-4-4v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>`,
  chartBar: `<path d="M4 20h16M6 20v-6h3v6m4 0V8h3v12m4 0v-9h2v9" fill="none" stroke="currentColor" stroke-width="2"/>`,
  document: `<path d="M6 3h8l4 4v14H6V3zm8 0v4h4M9 11h6M9 15h6" fill="none" stroke="currentColor" stroke-width="2"/>`,
  log: `<path d="M5 6h14M5 12h14M5 18h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>`,
};

export function iconSvg(name, cls = '') {
  const body = UI_ICONS[name] || UI_ICONS.sparkle;
  return `<svg viewBox="0 0 24 24" class="svg-icon ${cls}" aria-hidden="true">${body}</svg>`;
}

const TOKEN_ART = {
  tophat: `
    <path d="M9 11 L11 21 H25 L27 11 Z" fill="#cfd5dc" stroke="#111" stroke-width="1.6"/>
    <path d="M10 18 H26 V21 H10 Z" fill="#6b7280" stroke="#111" stroke-width="1.2"/>
    <ellipse cx="18" cy="22" rx="13" ry="3.2" fill="#e5e9ee" stroke="#111" stroke-width="1.6"/>
    <ellipse cx="18" cy="11" rx="9" ry="2.2" fill="#f8fafc" stroke="#111" stroke-width="1.4"/>
    <line x1="13" y1="12" x2="14" y2="17" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
  `,
  racecar: `
    <path d="M4 21 H32 L30 15 H24 L19 10 H10 L7 15 H4 Z" fill="#cfd5dc" stroke="#111" stroke-width="1.6" stroke-linejoin="miter"/>
    <polygon points="11,11 18,11 21,15 9,15" fill="#f8fafc" stroke="#111" stroke-width="1.2"/>
    <circle cx="10" cy="23" r="4" fill="#6b7280" stroke="#111" stroke-width="1.6"/>
    <circle cx="10" cy="23" r="1.5" fill="#f8fafc"/>
    <circle cx="26" cy="23" r="4" fill="#6b7280" stroke="#111" stroke-width="1.6"/>
    <circle cx="26" cy="23" r="1.5" fill="#f8fafc"/>
  `,
  battleship: `
    <polygon points="3,21 33,21 29,27 7,27" fill="#9ca3af" stroke="#111" stroke-width="1.6"/>
    <rect x="10" y="15" width="14" height="6" fill="#e5e9ee" stroke="#111" stroke-width="1.5"/>
    <rect x="14" y="9" width="6" height="6" fill="#f8fafc" stroke="#111" stroke-width="1.4"/>
    <line x1="17" y1="5" x2="17" y2="9" stroke="#111" stroke-width="1.6"/>
    <line x1="24" y1="17" x2="31" y2="14" stroke="#111" stroke-width="1.6"/>
  `,
  thimble: `
    <path d="M10 26 L12 10 Q18 6 24 10 L26 26 Z" fill="#cfd5dc" stroke="#111" stroke-width="1.6"/>
    <ellipse cx="18" cy="26" rx="9" ry="2.4" fill="#e5e9ee" stroke="#111" stroke-width="1.5"/>
    <circle cx="15" cy="14" r="1.1" fill="#6b7280"/><circle cx="21" cy="14" r="1.1" fill="#6b7280"/>
    <circle cx="18" cy="17" r="1.1" fill="#6b7280"/><circle cx="14" cy="20" r="1.1" fill="#6b7280"/>
    <circle cx="22" cy="20" r="1.1" fill="#6b7280"/>
  `,
  terrier: `
    <path d="M7 18 L11 10 L14 13 L18 11 L21 15 H27 L29 19 L27 27 H23 V22 H14 V27 H10 V20 Z" fill="#cfd5dc" stroke="#111" stroke-width="1.6" stroke-linejoin="miter"/>
    <polygon points="8,16 11,11 13,15" fill="#9ca3af" stroke="#111" stroke-width="1.2"/>
    <circle cx="11.5" cy="14.5" r="1.1" fill="#111"/>
  `,
  boot: `
    <path d="M10 8 H20 V19 L29 21 V27 H8 V21 L10 19 Z" fill="#cfd5dc" stroke="#111" stroke-width="1.6" stroke-linejoin="miter"/>
    <rect x="8" y="25" width="21" height="3" fill="#6b7280" stroke="#111" stroke-width="1.3"/>
    <line x1="12" y1="12" x2="17" y2="12" stroke="#111" stroke-width="1.3"/>
    <line x1="12" y1="15" x2="17" y2="15" stroke="#111" stroke-width="1.3"/>
  `,
  wheelbarrow: `
    <polygon points="7,12 24,12 21,21 11,21" fill="#e5e9ee" stroke="#111" stroke-width="1.6"/>
    <path d="M4 13 L10 16 M21 21 L25 23 M12 21 L10 26" stroke="#111" stroke-width="1.8" stroke-linecap="square"/>
    <circle cx="26" cy="24" r="4" fill="#9ca3af" stroke="#111" stroke-width="1.6"/>
    <circle cx="26" cy="24" r="1.3" fill="#f8fafc"/>
  `,
  iron: `
    <path d="M5 24 H30 L26 16 H10 Z" fill="#cfd5dc" stroke="#111" stroke-width="1.6"/>
    <path d="M12 16 V11 H23 L25 16" fill="none" stroke="#111" stroke-width="2.4" stroke-linejoin="miter"/>
    <rect x="5" y="24" width="25" height="3" fill="#6b7280" stroke="#111" stroke-width="1.4"/>
  `,
  briefcase: `
    <rect x="6" y="12" width="24" height="15" fill="#cfd5dc" stroke="#111" stroke-width="1.6"/>
    <path d="M13 12 V8 H23 V12" fill="none" stroke="#111" stroke-width="2"/>
    <line x1="6" y1="18" x2="30" y2="18" stroke="#111" stroke-width="1.4"/>
    <rect x="16" y="16" width="4" height="4" fill="#f8fafc" stroke="#111" stroke-width="1.2"/>
  `,
  rocket: `
    <path d="M18 4 C23 8 24 15 24 22 L18 26 L12 22 C12 15 13 8 18 4 Z" fill="#e5e9ee" stroke="#111" stroke-width="1.6"/>
    <polygon points="12,18 7,25 12,24" fill="#9ca3af" stroke="#111" stroke-width="1.4"/>
    <polygon points="24,18 29,25 24,24" fill="#9ca3af" stroke="#111" stroke-width="1.4"/>
    <circle cx="18" cy="14" r="3" fill="#f8fafc" stroke="#111" stroke-width="1.4"/>
  `,
};

export function renderTokenSvg(avatarOrLegacy, cls = '') {
  const id = normalizeTokenId(avatarOrLegacy);
  const art = TOKEN_ART[id] || TOKEN_ART.tophat;
  return `<svg viewBox="0 0 36 36" class="token-svg ${cls}" aria-label="${TOKEN_LABELS[id] || 'Token'}">${art}</svg>`;
}

const SLOT_ART = {
  CHERRY: `
    <path d="M20 7 L14 21 M20 7 L27 22" stroke="#15803d" stroke-width="2.5" fill="none"/>
    <path d="M20 7 Q26 6 28 10 Q23 11 20 7 Z" fill="#16a34a" stroke="#111" stroke-width="1.2"/>
    <circle cx="13" cy="25" r="6" fill="#d92323" stroke="#111" stroke-width="1.6"/>
    <circle cx="27" cy="26" r="6" fill="#d92323" stroke="#111" stroke-width="1.6"/>
    <circle cx="11" cy="23" r="1.5" fill="#fff"/>
    <circle cx="25" cy="24" r="1.5" fill="#fff"/>
  `,
  LEMON: `
    <ellipse cx="20" cy="21" rx="13" ry="9" fill="#facc15" stroke="#111" stroke-width="1.8" transform="rotate(-18 20 21)"/>
    <path d="M27 11 Q32 8 33 13 Q29 14 27 11 Z" fill="#16a34a" stroke="#111" stroke-width="1.2"/>
  `,
  BELL: `
    <path d="M10 27 V18 A10 10 0 0 1 30 18 V27 L33 30 H7 Z" fill="#eab308" stroke="#111" stroke-width="1.8"/>
    <circle cx="20" cy="32" r="3" fill="#ca8a04" stroke="#111" stroke-width="1.5"/>
  `,
  DIAMOND: `
    <polygon points="11,9 29,9 35,17 20,33 5,17" fill="#38bdf8" stroke="#111" stroke-width="1.8"/>
    <polyline points="5,17 35,17" stroke="#111" stroke-width="1.4"/>
    <polyline points="11,9 15,17 20,33 25,17 29,9" fill="none" stroke="#ffffff" stroke-width="1.4"/>
  `,
  ROCKET: `
    <path d="M20 5 C26 10 27 18 27 25 L20 29 L13 25 C13 18 14 10 20 5 Z" fill="#e2e8f0" stroke="#111" stroke-width="1.7"/>
    <polygon points="13,21 7,28 13,27" fill="#d92323" stroke="#111" stroke-width="1.4"/>
    <polygon points="27,21 33,28 27,27" fill="#d92323" stroke="#111" stroke-width="1.4"/>
    <circle cx="20" cy="16" r="3.4" fill="#2563eb" stroke="#111" stroke-width="1.3"/>
  `,
  SEVEN: `
    <rect x="5" y="5" width="30" height="30" fill="#fef3c7" stroke="#111" stroke-width="1.8"/>
    <text x="20" y="29" text-anchor="middle" font-family="Oswald, sans-serif" font-size="26" font-weight="700" fill="#d92323" stroke="#111" stroke-width="0.9">7</text>
  `,
};

const LEGACY_SLOT_MAP = {
  '🍒': 'CHERRY',
  '🍋': 'LEMON',
  '🔔': 'BELL',
  '💎': 'DIAMOND',
  '🚀': 'ROCKET',
  '7️⃣': 'SEVEN',
};

export function renderSlotSymbolSvg(sym) {
  const key = SLOT_ART[sym] ? sym : (LEGACY_SLOT_MAP[sym] || 'SEVEN');
  return `<svg viewBox="0 0 40 40" class="slot-sym-svg" aria-label="${key}">${SLOT_ART[key]}</svg>`;
}

const SUIT_ART = {
  spade: `<path d="M12 2C7 8 3 11 3 15a4.5 4.5 0 0 0 7.5 3.3L9 22h6l-1.5-3.7A4.5 4.5 0 0 0 21 15c0-4-4-7-9-13z" fill="currentColor"/>`,
  heart: `<path d="M12 21s-9-5.8-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.2-9 12-9 12z" fill="currentColor"/>`,
  diamond: `<polygon points="12,2 21,12 12,22 3,12" fill="currentColor"/>`,
  club: `<circle cx="12" cy="7" r="4" fill="currentColor"/><circle cx="7" cy="14" r="4" fill="currentColor"/><circle cx="17" cy="14" r="4" fill="currentColor"/><path d="M10.5 14L9 22h6l-1.5-8z" fill="currentColor"/>`,
};

const LEGACY_SUIT_MAP = {
  '♠': 'spade',
  '♥': 'heart',
  '♦': 'diamond',
  '♣': 'club',
};

export function renderSuitSvg(suit) {
  const key = SUIT_ART[suit] ? suit : (LEGACY_SUIT_MAP[suit] || 'spade');
  return `<svg viewBox="0 0 24 24" class="suit-svg" aria-hidden="true">${SUIT_ART[key]}</svg>`;
}

export function renderHouseSvg() {
  return `<svg viewBox="0 0 18 16" class="monopoly-house-svg" aria-label="Branch"><polygon points="9,1 17,7 14.5,7 14.5,15 3.5,15 3.5,7 1,7" fill="#16a34a" stroke="#111" stroke-width="1.5" stroke-linejoin="miter"/></svg>`;
}

export function renderHotelSvg() {
  return `<svg viewBox="0 0 22 18" class="monopoly-hotel-svg" aria-label="Mega-HQ"><polygon points="11,1 21,7 18,7 18,17 4,17 4,7 1,7" fill="#d92323" stroke="#111" stroke-width="1.5" stroke-linejoin="miter"/><rect x="9" y="10" width="4" height="7" fill="#fef3c7" stroke="#111" stroke-width="0.9"/></svg>`;
}

const BILL_TIERS = [
  { val: 1000, bg: '#c88a2e', inner: '#e0a94d', ink: '#3b2104' },
  { val: 500, bg: '#d49a38', inner: '#e6b85c', ink: '#3b2104' },
  { val: 100, bg: '#d8c07a', inner: '#ebda9f', ink: '#2b240b' },
  { val: 50, bg: '#7eaec4', inner: '#a5cce0', ink: '#0b2233' },
  { val: 20, bg: '#8bc39b', inner: '#b1dbb9', ink: '#0c2914' },
  { val: 10, bg: '#e6d86e', inner: '#f3e896', ink: '#2b2606' },
  { val: 5, bg: '#d99cb1', inner: '#ebc0cf', ink: '#360c1b' },
  { val: 1, bg: '#e7e5d8', inner: '#f4f2e8', ink: '#1a1a1a' },
];

export function renderCashStackSvg(cash) {
  const amt = Math.max(0, Math.floor(Number(cash) || 0));
  let rem = amt;
  const held = [];
  for (const tier of BILL_TIERS) {
    const count = Math.floor(rem / tier.val);
    if (count > 0) {
      held.push({ ...tier, count });
      rem -= count * tier.val;
    }
  }
  if (!held.length) {
    held.push({ ...BILL_TIERS[BILL_TIERS.length - 1], count: 0 });
  }
  const visible = held.slice(0, 5);
  const w = 136;
  const billH = 28;
  const stepY = 12;
  const totalH = billH + (visible.length - 1) * stepY + 2;

  const billsSvg = visible
    .map((b, idx) => {
      const y = 1 + idx * stepY;
      const x = 1 + (idx % 2) * 2;
      const bw = w - 4;
      const countBadge = b.count > 1 ? `<text x="${x + bw - 22}" y="${y + 9}" font-size="6.5" font-family="Oswald,sans-serif" font-weight="700" fill="${b.ink}">x${b.count}</text>` : '';
      return `
        <g>
          <rect x="${x}" y="${y}" width="${bw}" height="${billH}" fill="${b.bg}" stroke="#111" stroke-width="1.3"/>
          <rect x="${x + 3}" y="${y + 3}" width="${bw - 6}" height="${billH - 6}" fill="none" stroke="${b.ink}" stroke-width="0.7" stroke-dasharray="2 1"/>
          <ellipse cx="${x + bw / 2}" cy="${y + billH / 2}" rx="20" ry="9" fill="${b.inner}" stroke="${b.ink}" stroke-width="0.9"/>
          <text x="${x + bw / 2}" y="${y + billH / 2 + 4.5}" text-anchor="middle" font-family="Oswald,sans-serif" font-size="13" font-weight="700" fill="${b.ink}">$${b.val}</text>
          <text x="${x + 6}" y="${y + 10}" font-family="Oswald,sans-serif" font-size="7.5" font-weight="700" fill="${b.ink}">${b.val}</text>
          <text x="${x + bw - 6}" y="${y + billH - 5}" text-anchor="end" font-family="Oswald,sans-serif" font-size="7.5" font-weight="700" fill="${b.ink}">${b.val}</text>
          ${countBadge}
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${w} ${totalH}" class="cash-stack-svg" aria-label="$${amt.toLocaleString()} in bills">${billsSvg}</svg>`;
}
