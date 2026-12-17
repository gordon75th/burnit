/**
 * Minigame definitions and deterministic/authoritative resolution helpers.
 */

export const SLOT_SYMBOLS = ['CHERRY', 'LEMON', 'BELL', 'DIAMOND', 'ROCKET', 'SEVEN'];

export const MEMECOIN_SLICES = [
  { id: 'TO_THE_MOON', label: 'To The Moon', shortLabel: 'MOON', icon: 'rocket', color: '#15803d', desc: 'Collect +$2,200!' },
  { id: 'AIRDROP', label: 'Airdrop', shortLabel: 'DROP', icon: 'parachute', color: '#1d4ed8', desc: 'Receive 2 random stock shares!' },
  { id: 'WHALE_PUMP', label: 'Whale Pump', shortLabel: 'WHALE', icon: 'whale', color: '#0d9488', desc: 'Top sector surges +25%!' },
  { id: 'RUG_PULLED', label: 'Rug Pulled!', shortLabel: 'RUG', icon: 'chartDown', color: '#d92323', desc: 'Ouch! Lose $900.' },
  { id: 'VIRAL_TWEET', label: 'Viral Tweet', shortLabel: 'VIRAL', icon: 'megaphone', color: '#ea580c', desc: 'Pick any sector to surge +22%!' },
  { id: 'DIAMOND_HANDS', label: 'Diamond Hands', shortLabel: 'CARD', icon: 'diamond', color: '#7e22ce', desc: 'Gain a Power-Up Card!' },
  { id: 'GAS_FEES', label: 'Gas Fees', shortLabel: 'GAS', icon: 'fuel', color: '#475569', desc: 'Pay $350 network fee.' },
  { id: 'CASINO_TP', label: 'Casino Limo', shortLabel: 'CASINO', icon: 'slotMachine', color: '#ca8a04', desc: 'Teleport straight to Casino!' },
];

export const ROULETTE_REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export function rollSlotReels() {
  // Weighted slightly toward exciting near-misses and wins
  const weights = [0.24, 0.22, 0.20, 0.15, 0.11, 0.08];
  const pick = () => {
    let r = Math.random();
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return SLOT_SYMBOLS[i];
    }
    return SLOT_SYMBOLS[0];
  };
  return [pick(), pick(), pick()];
}

export function evaluateSlots(reels, bet) {
  const [a, b, c] = reels;
  if (a === 'SEVEN' && b === 'SEVEN' && c === 'SEVEN') {
    return { payout: bet * 12, label: 'MEGA 777 JACKPOT! (12×)', win: true, bonusCard: true };
  }
  if (a === 'ROCKET' && b === 'ROCKET' && c === 'ROCKET') {
    return { payout: bet * 8, label: 'ROCKET TRIPLE! (8×)', win: true, bonusCard: false };
  }
  if (a === 'DIAMOND' && b === 'DIAMOND' && c === 'DIAMOND') {
    return { payout: bet * 6, label: 'DIAMOND TRIPLE! (6×)', win: true, bonusCard: false };
  }
  if (a === b && b === c) {
    return { payout: Math.round(bet * 4.5), label: `TRIPLE ${a}! (4.5×)`, win: true, bonusCard: false };
  }
  if ((a === b && (a === 'SEVEN' || a === 'DIAMOND')) || (b === c && (b === 'SEVEN' || b === 'DIAMOND')) || (a === c && (a === 'SEVEN' || a === 'DIAMOND'))) {
    return { payout: Math.round(bet * 2.4), label: 'HIGH PAIR! (2.4×)', win: true, bonusCard: false };
  }
  if (a === b || b === c || a === c) {
    return { payout: Math.round(bet * 1.5), label: 'LUCKY PAIR! (1.5×)', win: true, bonusCard: false };
  }
  return { payout: 0, label: 'No match — house keeps the chips!', win: false, bonusCard: false };
}

export function generateRocketCrashPoint() {
  const r = Math.random();
  if (r < 0.08) return 1.0; // instant boom!
  const raw = 0.96 / (1 - r * 0.88);
  return Math.min(10.0, Math.max(1.1, Math.round(raw * 100) / 100));
}

export function spinRouletteNumber() {
  const num = Math.floor(Math.random() * 37); // 0..36
  const color = num === 0 ? 'ZERO' : ROULETTE_REDS.has(num) ? 'RED' : 'BLACK';
  return { num, color };
}

export function evaluateRoulette(spin, pick, bet) {
  if (pick === 'ZERO') {
    if (spin.num === 0) return { payout: bet * 35, win: true, label: 'LUCKY ZERO! (35×)' };
    return { payout: 0, win: false, label: `Landed on ${spin.num} ${spin.color}.` };
  }
  if (spin.num === 0) {
    return { payout: 0, win: false, label: 'Landed on 0 GREEN! House takes all.' };
  }
  const isEven = spin.num % 2 === 0;
  const won =
    (pick === 'RED' && spin.color === 'RED') ||
    (pick === 'BLACK' && spin.color === 'BLACK') ||
    (pick === 'EVEN' && isEven) ||
    (pick === 'ODD' && !isEven);
  return won
    ? { payout: bet * 2, win: true, label: `${spin.num} ${spin.color} — You win 2×!` }
    : { payout: 0, win: false, label: `${spin.num} ${spin.color} — Better luck next spin!` };
}

export function pickBriefcaseOutcome(caseType) {
  // caseType: 'SILVER' (free), 'GOLD' ($400), 'DUCT' (free chaos)
  const pools = {
    SILVER: [
      { id: 'VC_CASH', title: 'Angel Investor Check', desc: 'A hoodie-wearing VC wrote you a check for +$1,800!', cashDelta: 1800, icon: 'cash' },
      { id: 'HOT_SHARES', title: 'Pre-IPO Allocation', desc: 'You scored 3 free shares in a booming sector!', shares: 3, icon: 'chartUp' },
      { id: 'POWERUP', title: 'Executive Perks', desc: 'Found a hidden Corporate Power-Up Card inside!', grantCard: true, icon: 'cards' },
      { id: 'BANANA', title: 'A Used Banana Peel', desc: 'Literally just a banana peel and $100 in loose change.', cashDelta: 100, icon: 'banana' },
    ],
    GOLD: [
      { id: 'MEGA_VC', title: 'Series B Jackpot!', desc: 'Sovereign wealth fund wires you +$3,200!', cashDelta: 3200, icon: 'trophy' },
      { id: 'FREE_UPGRADE', title: 'Free Mega-Upgrade', desc: 'Instant free Branch/HQ upgrade on one of your companies (or +$1,400)!', freeUpgrade: true, fallbackCash: 1400, icon: 'crane' },
      { id: 'WHALE_SHARES', title: '4 Hot Sector Shares', desc: '4 crisp stock certificates worth big money!', shares: 4, icon: 'chartBar' },
      { id: 'WEWORK', title: 'Expired WeWork Lease', desc: 'Oops — hidden liability! Pay $600.', cashDelta: -600, icon: 'document' },
    ],
    DUCT: [
      { id: 'CRYPTO_USB', title: 'Lost Bitcoin USB!', desc: 'Remembered the password! Collect +$2,600!', cashDelta: 2600, icon: 'key' },
      { id: 'TAKEOVER', title: 'Blackmail Folder', desc: 'Instant Hostile Takeover card!', specificCard: 'HOSTILE_TAKEOVER', icon: 'shark' },
      { id: 'GLITTER_BOMB', title: 'Glitter Bomb!', desc: 'Covered in sparkles. Pay $450 dry-cleaning bill.', cashDelta: -450, icon: 'sparkle' },
      { id: 'DONUT_STASH', title: 'Secret Donut Stash', desc: 'A Tax Haven card taped under a glazed donut!', specificCard: 'TAX_HAVEN', icon: 'donut' },
    ],
  };
  const list = pools[caseType] || pools.SILVER;
  return list[Math.floor(Math.random() * list.length)];
}

// === BLACKJACK ===

const BJ_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const BJ_SUITS = ['spade', 'heart', 'diamond', 'club'];

export function drawBlackjackCard() {
  const rank = BJ_RANKS[Math.floor(Math.random() * BJ_RANKS.length)];
  const suit = BJ_SUITS[Math.floor(Math.random() * BJ_SUITS.length)];
  const color = suit === 'heart' || suit === 'diamond' ? 'red' : 'black';
  return { rank, suit, color };
}

export function scoreBlackjackHand(cards) {
  let total = 0;
  let aces = 0;
  for (const c of cards || []) {
    if (c.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (c.rank === 'K' || c.rank === 'Q' || c.rank === 'J') {
      total += 10;
    } else {
      total += Number(c.rank) || 0;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return {
    total,
    isSoft: aces > 0,
    isBlackjack: (cards?.length || 0) === 2 && total === 21,
    isBust: total > 21,
  };
}

export function playDealerBlackjack(dealerCards) {
  const hand = dealerCards.map((c) => ({ ...c }));
  let score = scoreBlackjackHand(hand);
  while (score.total < 17) {
    hand.push(drawBlackjackCard());
    score = scoreBlackjackHand(hand);
  }
  return { cards: hand, score };
}

// === PLINKO ===

export const PLINKO_BUCKETS = [6, 2.8, 1.5, 0.7, 0.4, 0.7, 1.5, 2.8, 6];

export function simulatePlinkoDrop(bet) {
  const path = Array.from({ length: 8 }, () => (Math.random() < 0.5 ? 0 : 1));
  const bucketIndex = path.reduce((acc, step) => acc + step, 0);
  const multiplier = PLINKO_BUCKETS[bucketIndex] ?? 0.3;
  const payout = Math.round(bet * multiplier);
  const win = multiplier >= 1.0;
  return {
    path,
    bucketIndex,
    multiplier,
    payout,
    win,
    label: win
      ? `Landed in ${multiplier}× bucket! Won $${payout.toLocaleString()}!`
      : `Landed in ${multiplier}× bucket ($${payout.toLocaleString()} returned).`,
  };
}
