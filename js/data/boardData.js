/**
 * MegaCorp Monopoly — 48-Space Board, Stock Sectors, Breaking News & Power-Ups
 * Clockwise starting at Top-Left (0 = GO, 12 = JAIL, 24 = CASINO, 36 = GO TO JAIL)
 */

export const BOARD_SIZE = 48;

export const TIMER_PRESETS = {
  off: { id: 'off', name: 'Off', multiplier: 0 },
  fast: { id: 'fast', name: 'Fast', multiplier: 0.65 },
  normal: { id: 'normal', name: 'Normal', multiplier: 1.0 },
  relaxed: { id: 'relaxed', name: 'Relaxed', multiplier: 1.5 },
};

export const ACTION_TIMER_BASE_MS = {
  PRE_ROLL: 20000,
  BUY_OR_PASS: 25000,
  AUCTION: 15000,
  PAY_RENT: 25000,
  OWN_UPGRADE_PROMPT: 25000,
  NEWS_CARD: 25000,
  MINIGAME: 30000,
  CASINO_SIDE_BET: 10000,
  POST_ROLL: 20000,
  DEBT_RESOLUTION: 30000,
  TRADE: 25000,
  AFK_GRACE: 3000,
};

export const MAX_LOAN_DEBT = 5000;
export const LOAN_INCREMENT = 1000;
export const LOAN_GO_INTEREST_RATE = 0.10;

export const LOBBY_PRESETS = {
  party20: {
    id: 'party20',
    name: 'Quick Party · 20 Rounds',
    description: 'Fast-paced 20 rounds. Highest Net Worth (Cash + Companies + Stocks) wins!',
    winMode: 'ROUNDS',
    maxRounds: 20,
    targetNetWorth: 35000,
    startingCash: 15000,
    quickBuild: true,
    auctionsEnabled: true,
  },
  race35k: {
    id: 'race35k',
    name: 'Net Worth Race · $35k',
    description: 'First tycoon to reach $35,000 total Net Worth takes the crown!',
    winMode: 'NET_WORTH',
    maxRounds: 99,
    targetNetWorth: 35000,
    startingCash: 12000,
    quickBuild: false,
    auctionsEnabled: true,
  },
  classic: {
    id: 'classic',
    name: 'Classic Tycoon · Bankruptcy',
    description: 'Last player standing wins. Strict sector monopoly required to build.',
    winMode: 'BANKRUPTCY',
    maxRounds: 999,
    targetNetWorth: 999999,
    startingCash: 15000,
    quickBuild: false,
    auctionsEnabled: true,
  },
};

export const PLAYER_COLORS = [
  { id: 'red', hex: '#d62828', name: 'Red' },
  { id: 'blue', hex: '#1d4ed8', name: 'Blue' },
  { id: 'green', hex: '#15803d', name: 'Green' },
  { id: 'orange', hex: '#ea580c', name: 'Orange' },
  { id: 'purple', hex: '#7e22ce', name: 'Purple' },
  { id: 'magenta', hex: '#be185d', name: 'Magenta' },
];

export const PLAYER_AVATARS = [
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

export const SECTORS = {
  MRKT: { code: 'MRKT', name: 'Supermarkets', color: '#8b5a2b', textColor: '#ffffff', baseStockPrice: 180 },
  FASH: { code: 'FASH', name: 'Fashion', color: '#7cc6e8', textColor: '#111111', baseStockPrice: 240 },
  GAME: { code: 'GAME', name: 'Gaming', color: '#0d9488', textColor: '#ffffff', baseStockPrice: 280 },
  FOOD: { code: 'FOOD', name: 'Fast Food', color: '#d92c82', textColor: '#ffffff', baseStockPrice: 310 },
  SOCL: { code: 'SOCL', name: 'Social Media', color: '#f27d26', textColor: '#111111', baseStockPrice: 360 },
  STRM: { code: 'STRM', name: 'Streaming', color: '#7e22ce', textColor: '#ffffff', baseStockPrice: 400 },
  AERO: { code: 'AERO', name: 'Airlines', color: '#d92323', textColor: '#ffffff', baseStockPrice: 430 },
  ECOM: { code: 'ECOM', name: 'E-Commerce', color: '#f5d82e', textColor: '#111111', baseStockPrice: 480 },
  AUTO: { code: 'AUTO', name: 'Automakers', color: '#1f8a4c', textColor: '#ffffff', baseStockPrice: 540 },
  CHIP: { code: 'CHIP', name: 'AI & Chips', color: '#5b8c2a', textColor: '#ffffff', baseStockPrice: 600 },
  TECH: { code: 'TECH', name: 'Big Tech', color: '#15459e', textColor: '#ffffff', baseStockPrice: 680 },
};

export const POWERUP_CARDS = {
  HOSTILE_TAKEOVER: {
    id: 'HOSTILE_TAKEOVER',
    name: 'Hostile Takeover',
    icon: 'shark',
    color: '#d92323',
    description: 'Force-buy any unmortgaged rival company (with ≤2 upgrades) for 1.4× its price — or 1.2× if you own ≥3 shares in its sector!',
    timing: 'POST_ROLL',
  },
  INSIDER_PUMP: {
    id: 'INSIDER_PUMP',
    name: 'Insider Pump',
    icon: 'chartUp',
    color: '#15803d',
    description: 'Pick any stock sector to surge +28% immediately!',
    timing: 'ANYTIME_OWN_TURN',
  },
  SHORT_ATTACK: {
    id: 'SHORT_ATTACK',
    name: 'Short Attack',
    icon: 'chartDown',
    color: '#7e22ce',
    description: 'Pick any stock sector to crash -25% and collect $1,200 in short-selling profits!',
    timing: 'ANYTIME_OWN_TURN',
  },
  RENT_SHIELD: {
    id: 'RENT_SHIELD',
    name: 'Rent Shield',
    icon: 'shield',
    color: '#1d4ed8',
    description: 'Block any rival rent payment you owe when the Rent Due popup appears!',
    timing: 'PASSIVE_AUTO',
  },
  TAX_HAVEN: {
    id: 'TAX_HAVEN',
    name: 'Tax Haven',
    icon: 'island',
    color: '#0d9488',
    description: 'Get out of Jail free OR skip any Tax Audit fine completely!',
    timing: 'PASSIVE_OR_JAIL',
  },
  PRIVATE_JET: {
    id: 'PRIVATE_JET',
    name: 'Private Jet',
    icon: 'plane',
    color: '#0369a1',
    description: 'Use before rolling (or in Jail) to fly directly to any board space!',
    timing: 'PRE_ROLL',
  },
  SURGE_PRICING: {
    id: 'SURGE_PRICING',
    name: 'Surge Pricing',
    icon: 'bolt',
    color: '#ea580c',
    description: 'Pick one of your unmortgaged companies to charge 2× rent for 3 rounds!',
    timing: 'ANYTIME_OWN_TURN',
  },
  ANTITRUST_SPLIT: {
    id: 'ANTITRUST_SPLIT',
    name: 'Antitrust Split',
    icon: 'gavel',
    color: '#be185d',
    description: 'Downgrade a rival upgraded company by 1 Branch/Mega-HQ and dip its sector -12%!',
    timing: 'ANYTIME_OWN_TURN',
  },
  SPECIAL_DIVIDEND: {
    id: 'SPECIAL_DIVIDEND',
    name: 'Special Dividend',
    icon: 'diamond',
    color: '#15803d',
    description: 'Pick a sector you own shares in to collect $350 per share immediately!',
    timing: 'ANYTIME_OWN_TURN',
  },
};

function makeCompany(id, name, logoId, sector, price, side) {
  const sec = SECTORS[sector];
  const baseRent = Math.round(price * 0.14 / 10) * 10;
  const upgradeCost = Math.max(200, Math.round(price * 0.45 / 50) * 50);
  return {
    id,
    type: 'COMPANY',
    name,
    logoId,
    sector,
    color: sec.color,
    textColor: sec.textColor,
    price,
    side,
    upgradeCost,
    rents: [
      baseRent,
      Math.round(baseRent * 2.6 / 10) * 10,
      Math.round(baseRent * 5.0 / 10) * 10,
      Math.round(baseRent * 8.0 / 10) * 10,
      Math.round(baseRent * 11.5 / 10) * 10,
      Math.round(baseRent * 15.5 / 10) * 10, // Mega-HQ
    ],
  };
}

function makeFintech(id, name, logoId, side) {
  return {
    id,
    type: 'FINTECH',
    name,
    logoId,
    sector: null,
    color: '#64748b',
    textColor: '#ffffff',
    price: 2000,
    side,
    rents: [250, 500, 1000, 2000],
  };
}

function makeLogistics(id, name, logoId, side) {
  return {
    id,
    type: 'LOGISTICS',
    name,
    logoId,
    sector: null,
    color: '#8b5cf6',
    textColor: '#ffffff',
    price: 1500,
    side,
    rents: [], // 1 owned = 60× dice, 2 owned = 160× dice
  };
}

export const BOARD_SPACES = [
  // TOP ROW (0 -> 11)
  { id: 0, type: 'CORNER_GO', name: 'GO', side: 'corner-tl', subtitle: '+$2,000' },
  makeCompany(1, 'Lidl', 'lidl', 'MRKT', 600, 'top'),
  { id: 2, type: 'NEWS', name: 'Breaking News', side: 'top' },
  makeCompany(3, 'Walmart', 'walmart', 'MRKT', 650, 'top'),
  { id: 4, type: 'MINIGAME_TAX', name: 'Tax Audit', side: 'top', subtitle: 'Bribe or Pay' },
  makeFintech(5, 'Visa', 'visa', 'top'),
  makeCompany(6, 'Nike', 'nike', 'FASH', 1000, 'top'),
  makeCompany(7, 'Zara', 'zara', 'FASH', 1000, 'top'),
  makeCompany(8, 'Adidas', 'adidas', 'FASH', 1200, 'top'),
  makeCompany(9, 'Nintendo', 'nintendo', 'GAME', 1250, 'top'),
  makeCompany(10, 'PlayStation', 'playstation', 'GAME', 1300, 'top'),
  makeCompany(11, 'Steam', 'steam', 'GAME', 1350, 'top'),

  // RIGHT COLUMN (12 -> 23)
  { id: 12, type: 'CORNER_JAIL', name: 'Jail', side: 'corner-tr', subtitle: 'Just Visiting' },
  makeCompany(13, "McDonald's", 'mcdonalds', 'FOOD', 1400, 'right'),
  makeLogistics(14, 'DHL', 'dhl', 'right'),
  makeCompany(15, 'Starbucks', 'starbucks', 'FOOD', 1450, 'right'),
  makeCompany(16, 'KFC', 'kfc', 'FOOD', 1600, 'right'),
  makeFintech(17, 'Mastercard', 'mastercard', 'right'),
  makeCompany(18, 'Instagram', 'instagram', 'SOCL', 1800, 'right'),
  { id: 19, type: 'MINIGAME_BRIEFCASE', name: 'Mystery Case', side: 'right', subtitle: 'Pick a Case' },
  makeCompany(20, 'TikTok', 'tiktok', 'SOCL', 1850, 'right'),
  makeCompany(21, 'YouTube', 'youtube', 'SOCL', 2000, 'right'),
  makeCompany(22, 'Netflix', 'netflix', 'STRM', 2100, 'right'),
  makeCompany(23, 'Spotify', 'spotify', 'STRM', 2150, 'right'),

  // BOTTOM ROW (24 -> 35, right to left)
  { id: 24, type: 'CORNER_CASINO', name: 'Casino', side: 'corner-br', subtitle: 'Slots & Crash' },
  makeCompany(25, 'Qatar Airways', 'qatar', 'AERO', 2200, 'bottom'),
  { id: 26, type: 'NEWS', name: 'Breaking News', side: 'bottom' },
  makeCompany(27, 'Ryanair', 'ryanair', 'AERO', 2200, 'bottom'),
  makeCompany(28, 'Turkish Air', 'turkish', 'AERO', 2400, 'bottom'),
  { id: 29, type: 'MINIGAME_MEMECOIN', name: 'Meme Wheel', side: 'bottom', subtitle: 'Rug or Moon' },
  makeFintech(30, 'PayPal', 'paypal', 'bottom'),
  makeCompany(31, 'Amazon', 'amazon', 'ECOM', 2600, 'bottom'),
  makeCompany(32, 'AliExpress', 'aliexpress', 'ECOM', 2600, 'bottom'),
  makeLogistics(33, 'FedEx', 'fedex', 'bottom'),
  makeCompany(34, 'eBay', 'ebay', 'ECOM', 2800, 'bottom'),
  { id: 35, type: 'NEWS', name: 'Breaking News', side: 'bottom' },

  // LEFT COLUMN (36 -> 47, bottom to top)
  { id: 36, type: 'CORNER_GO_JAIL', name: 'Go To Jail', side: 'corner-bl', subtitle: 'Busted!' },
  makeCompany(37, 'Tesla', 'tesla', 'AUTO', 3000, 'left'),
  makeCompany(38, 'BMW', 'bmw', 'AUTO', 3000, 'left'),
  { id: 39, type: 'NEWS', name: 'Breaking News', side: 'left' },
  makeCompany(40, 'Toyota', 'toyota', 'AUTO', 3200, 'left'),
  makeFintech(41, 'Revolut', 'revolut', 'left'),
  makeCompany(42, 'NVIDIA', 'nvidia', 'CHIP', 3400, 'left'),
  makeCompany(43, 'OpenAI', 'openai', 'CHIP', 3500, 'left'),
  { id: 44, type: 'MINIGAME_HACKER', name: 'Hacker Den', side: 'left', subtitle: 'Sabotage' },
  makeCompany(45, 'Apple', 'apple', 'TECH', 3600, 'left'),
  makeCompany(46, 'Google', 'google', 'TECH', 3800, 'left'),
  makeCompany(47, 'Microsoft', 'microsoft', 'TECH', 4000, 'left'),
];

export const BREAKING_NEWS_CARDS = [
  {
    id: 'ai_boom',
    title: 'AI Chip Shortage!',
    text: 'Everyone wants GPUs! AI & Chips +25%, Big Tech +12%, and you collect $800 consulting fee.',
    cashDelta: 800,
    stockEffects: { CHIP: 0.25, TECH: 0.12 },
  },
  {
    id: 'bank_error',
    title: 'Bank Error in Your Favor',
    text: 'An intern misplaced a decimal point. Collect $1,800 quietly!',
    cashDelta: 1800,
  },
  {
    id: 'viral_dance',
    title: 'Viral CEO Dance Video',
    text: 'Your cringe TikTok hit 40M views! Social Media +20%, Streaming +10%, collect $700 ad revenue.',
    cashDelta: 700,
    stockEffects: { SOCL: 0.20, STRM: 0.10 },
  },
  {
    id: 'flight_delay',
    title: 'Global Baggage Glitch',
    text: 'Airlines lost everyone’s suitcases! Airlines -22%. Pay $500 for emergency toothbrush.',
    cashDelta: -500,
    stockEffects: { AERO: -0.22 },
  },
  {
    id: 'black_friday',
    title: 'Black Friday Chaos',
    text: 'Servers melted from checkout traffic! E-Commerce +22%, Supermarkets +15%.',
    cashDelta: 500,
    stockEffects: { ECOM: 0.22, MRKT: 0.15 },
  },
  {
    id: 'ev_recall',
    title: 'Software Update Recall',
    text: 'Autopilot started ordering drive-thru on its own. Automakers -18%.',
    cashDelta: 0,
    stockEffects: { AUTO: -0.18 },
  },
  {
    id: 'sneaker_drop',
    title: 'Limited Sneaker Collab',
    text: 'Resellers camped outside for 4 days. Fashion +24%, Gaming +10%, collect $600.',
    cashDelta: 600,
    stockEffects: { FASH: 0.24, GAME: 0.10 },
  },
  {
    id: 'advance_go',
    title: 'Private Jet to GO!',
    text: 'Fly straight to GO and collect $2,000 salary!',
    moveTo: 0,
    collectGo: true,
  },
  {
    id: 'advance_casino',
    title: 'VIP Casino Invitation',
    text: 'High-roller limo picks you up! Advance to the Casino and play!',
    moveTo: 24,
    collectGo: true,
  },
  {
    id: 'advance_tesla',
    title: 'Test Drive at Tesla',
    text: 'Advance to Tesla (collect $2,000 if you pass GO). Automakers +10%!',
    moveTo: 37,
    collectGo: true,
    stockEffects: { AUTO: 0.10 },
  },
  {
    id: 'advance_apple',
    title: 'Keynote Front Row at Apple',
    text: 'Advance to Apple (collect $2,000 if you pass GO). Big Tech +10%!',
    moveTo: 45,
    collectGo: true,
    stockEffects: { TECH: 0.10 },
  },
  {
    id: 'antitrust_fine',
    title: 'Antitrust Fine!',
    text: 'Regulators read your group chat. Pay $300 per company you own!',
    perCompanyFee: 300,
  },
  {
    id: 'dividend_bonanza',
    title: 'Special Dividend Bonanza',
    text: 'Companies shower shareholders with cash! Receive $150 per stock share you own (min $500).',
    perShareBonus: 150,
    minBonus: 500,
  },
  {
    id: 'powerup_leak',
    title: 'Leaked Boardroom Memo',
    text: 'You intercepted confidential intel! Gain a random Corporate Power-Up Card!',
    grantRandomCard: true,
  },
  {
    id: 'fast_food_craze',
    title: 'Spicy Nugget Craze',
    text: 'Drive-thru lines wrap around the block! Fast Food +22%, collect $500.',
    cashDelta: 500,
    stockEffects: { FOOD: 0.22 },
  },
  {
    id: 'streaming_war',
    title: 'Password Sharing Crackdown',
    text: 'Everyone reluctantly paid for their own subscription. Streaming +20%, pay $250.',
    cashDelta: -250,
    stockEffects: { STRM: 0.20 },
  },
  {
    id: 'console_launch',
    title: 'Next-Gen Console Launch',
    text: 'Sold out in 3 seconds! Gaming +25%, AI & Chips +12%.',
    cashDelta: 400,
    stockEffects: { GAME: 0.25, CHIP: 0.12 },
  },
  {
    id: 'insider_tip',
    title: 'Golf Course Tip',
    text: 'A suspiciously wealthy friend whispers a ticker symbol. Gain an Insider Pump card!',
    grantCard: 'INSIDER_PUMP',
  },
  {
    id: 'rent_shield_gift',
    title: 'Corporate Lawyer Retainer',
    text: 'Your legal team found a loophole! Gain a Rent Shield card!',
    grantCard: 'RENT_SHIELD',
  },
  {
    id: 'tax_haven_card',
    title: 'Bermuda Mailbox',
    text: 'You suddenly own a tiny mailbox in Bermuda. Gain a Tax Haven card!',
    grantCard: 'TAX_HAVEN',
  },
  {
    id: 'crypto_crash',
    title: 'Influencer Coin Implosion',
    text: 'Someone deleted the Discord server. Social Media -15%, Big Tech -10%. Pay $400.',
    cashDelta: -400,
    stockEffects: { SOCL: -0.15, TECH: -0.10 },
  },
  {
    id: 'market_rally',
    title: 'Bull Market Euphoria!',
    text: 'All sectors surge +10% across the board! Collect $600 bonus.',
    cashDelta: 600,
    allSectorsDelta: 0.10,
  },
  {
    id: 'flash_crash',
    title: 'Algorithm Flash Crash!',
    text: 'Trading bots panicked over a typo! All sectors drop -10%.',
    cashDelta: 0,
    allSectorsDelta: -0.10,
  },
  {
    id: 'coffee_spill',
    title: 'Spilled Matcha on Server',
    text: 'Oops. Pay $600 emergency IT cleanup.',
    cashDelta: -600,
  },
  {
    id: 'sec_raid',
    title: 'SEC Surprise Visit!',
    text: 'Someone reported your suspiciously good luck. Go straight to Jail!',
    goToJail: true,
  },
  {
    id: 'hostile_gift',
    title: 'Activist Investor Backer',
    text: 'A hedge fund backs your next move! Gain a Hostile Takeover card!',
    grantCard: 'HOSTILE_TAKEOVER',
  },
  {
    id: 'private_jet_perk',
    title: 'Executive Charter Upgrade',
    text: 'Your company leased a Gulfstream! Gain a Private Jet Power-Up card!',
    grantCard: 'PRIVATE_JET',
  },
  {
    id: 'surge_algo',
    title: 'Dynamic Pricing Patent',
    text: 'Your pricing AI went live! Gain a Surge Pricing Power-Up card!',
    grantCard: 'SURGE_PRICING',
  },
  {
    id: 'antitrust_hearing',
    title: 'Senate Antitrust Subpoena',
    text: 'You received leverage over rival monopolies! Gain an Antitrust Split card!',
    grantCard: 'ANTITRUST_SPLIT',
  },
  {
    id: 'board_dividend',
    title: 'Shareholder Windfall Resolution',
    text: 'Board approved an early payout option! Gain a Special Dividend card!',
    grantCard: 'SPECIAL_DIVIDEND',
  },
];

/**
 * Maps board index (0..47) to 13x13 CSS grid coordinates (1-indexed).
 */
export function getGridPosition(index) {
  if (index === 0) return { row: 1, col: 1 };
  if (index >= 1 && index <= 11) return { row: 1, col: 1 + index };
  if (index === 12) return { row: 1, col: 13 };
  if (index >= 13 && index <= 23) return { row: 1 + (index - 12), col: 13 };
  if (index === 24) return { row: 13, col: 13 };
  if (index >= 25 && index <= 35) return { row: 13, col: 13 - (index - 24) };
  if (index === 36) return { row: 13, col: 1 };
  // 37..47
  return { row: 13 - (index - 36), col: 1 };
}

export function getSectorCompanies(sectorCode) {
  return BOARD_SPACES.filter((s) => s.type === 'COMPANY' && s.sector === sectorCode);
}
