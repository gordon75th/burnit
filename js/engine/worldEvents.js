import { BOARD_SPACES } from '../data/boardData.js?v=7';

export const GLOBAL_EVENTS = {
  BULL_MARKET: {
    id: 'BULL_MARKET',
    icon: 'bull',
    name: 'Bull Market Boom',
    color: '#15803d',
    shortEffect: '2× Stock Dividends & Bullish Drift',
    description: 'Stock dividends are doubled and markets trend bullish!',
  },
  STARTUP_SUBSIDY: {
    id: 'STARTUP_SUBSIDY',
    icon: 'crane',
    name: 'Startup Subsidy',
    color: '#1d4ed8',
    shortEffect: 'Upgrade Costs -30%',
    description: 'All Branch & Mega-HQ upgrades are 30% cheaper!',
  },
  SURGE_PRICING: {
    id: 'SURGE_PRICING',
    icon: 'bolt',
    name: 'Surge Pricing',
    color: '#ea580c',
    shortEffect: 'All Company Rents +35%',
    description: 'High demand! Every company charges +35% rent.',
  },
  GLOBAL_RECESSION: {
    id: 'GLOBAL_RECESSION',
    icon: 'chartDown',
    name: 'Global Recession',
    color: '#d92323',
    shortEffect: 'Company Rents -30%',
    description: 'Belt-tightening! All sectors dip -8% and company rents drop 30%.',
  },
  TAX_HOLIDAY: {
    id: 'TAX_HOLIDAY',
    icon: 'island',
    name: 'Tax Holiday',
    color: '#0d9488',
    shortEffect: '$0 Honest Tax & +$1,000 GO Salary',
    description: 'Honest Tax Audit is $0 and passing/landing on GO pays +$1,000 extra!',
  },
  LIQUIDATION_FRENZY: {
    id: 'LIQUIDATION_FRENZY',
    icon: 'gavel',
    name: 'Liquidation Frenzy',
    color: '#7e22ce',
    shortEffect: '65% Mortgage Yield & -25% Auctions',
    description: 'Mortgaging pays 65% of price and auction starting bids are 25% cheaper!',
  },
  HIGH_ROLLER: {
    id: 'HIGH_ROLLER',
    icon: 'slotMachine',
    name: 'High-Roller Weekend',
    color: '#be185d',
    shortEffect: 'Casino Wins +25% & Free Gold Case',
    description: 'Casino winning payouts get +25% bonus and Gold VIP Briefcases are FREE!',
  },
};

export function pickNextGlobalEvent(lastEventId = null) {
  const all = Object.values(GLOBAL_EVENTS);
  const pool = all.filter((ev) => ev.id !== lastEventId);
  const list = pool.length ? pool : all;
  return list[Math.floor(Math.random() * list.length)];
}

export const TYCOON_MILESTONES = [
  {
    id: 'FIRST_MONOPOLY',
    icon: 'trophy',
    name: 'Sector Mogul',
    reward: 1500,
    desc: 'First to own a full unmortgaged company sector',
  },
  {
    id: 'FIRST_MEGA_HQ',
    icon: 'building',
    name: 'Skyline Architect',
    reward: 2000,
    desc: 'First to build a Level 5 Mega-HQ',
  },
  {
    id: 'STOCK_WHALE',
    icon: 'whale',
    name: 'Wall St. Whale',
    reward: 1200,
    desc: 'First to hold 10+ total stock shares',
  },
  {
    id: 'DIVERSIFIED',
    icon: 'globe',
    name: 'Diversified Empire',
    reward: 1200,
    desc: 'First to own 5+ companies across 3+ sectors',
  },
  {
    id: 'FINTECH_BARON',
    icon: 'card',
    name: 'Fintech Baron',
    reward: 1200,
    desc: 'First to own 2+ unmortgaged Fintech stations',
  },
  {
    id: 'CASINO_WHALE',
    icon: 'slotMachine',
    name: 'Casino High Roller',
    reward: 1000,
    desc: 'First to win $1,500+ in a single Casino game',
  },
];

function checkPlayerMilestone(engine, player, milestoneId, context) {
  const state = engine.state;
  switch (milestoneId) {
    case 'FIRST_MONOPOLY': {
      const sectors = new Set(BOARD_SPACES.filter((s) => s.type === 'COMPANY' && s.sector).map((s) => s.sector));
      for (const sec of sectors) {
        if (engine.ownsFullSector(player.id, sec)) return true;
      }
      return false;
    }
    case 'FIRST_MEGA_HQ':
      return BOARD_SPACES.some((s) => {
        const pr = state.properties[s.id];
        return pr && pr.ownerId === player.id && pr.level >= 5;
      });
    case 'STOCK_WHALE': {
      const shares = Object.values(player.stocks || {}).reduce((acc, n) => acc + (n || 0), 0);
      return shares >= 10;
    }
    case 'DIVERSIFIED': {
      let count = 0;
      const sectors = new Set();
      for (const s of BOARD_SPACES) {
        if (s.type === 'COMPANY' && state.properties[s.id]?.ownerId === player.id) {
          count += 1;
          if (s.sector) sectors.add(s.sector);
        }
      }
      return count >= 5 && sectors.size >= 3;
    }
    case 'FINTECH_BARON': {
      const count = BOARD_SPACES.filter(
        (s) => s.type === 'FINTECH' && state.properties[s.id]?.ownerId === player.id && !state.properties[s.id]?.mortgaged
      ).length;
      return count >= 2;
    }
    case 'CASINO_WHALE':
      return !!(context?.playerId === player.id && (context?.casinoWinAmount || 0) >= 1500);
    default:
      return false;
  }
}

export function evaluateMilestones(engine, context = {}) {
  const state = engine.state;
  if (!state || !state.settings?.worldEventsEnabled || state.phase === 'GAME_OVER') {
    return [];
  }
  if (!state.milestones) state.milestones = {};

  const activePlayers = state.players.filter((p) => !p.bankrupt);
  if (!activePlayers.length) return [];

  const priorityId = context.playerId || state.players[state.currentPlayerIndex]?.id;
  const ordered = [
    ...activePlayers.filter((p) => p.id === priorityId),
    ...activePlayers.filter((p) => p.id !== priorityId),
  ];

  const newlyClaimed = [];
  for (const m of TYCOON_MILESTONES) {
    if (state.milestones[m.id]) continue;
    for (const p of ordered) {
      if (checkPlayerMilestone(engine, p, m.id, context)) {
        state.milestones[m.id] = {
          playerId: p.id,
          playerName: p.name,
          color: p.color,
          avatar: p.avatar,
          round: state.round,
        };
        if (!Array.isArray(p.milestones)) p.milestones = [];
        if (!p.milestones.includes(m.id)) p.milestones.push(m.id);
        p.cash += m.reward;
        state.milestoneEventSeq = (state.milestoneEventSeq || 0) + 1;
        const ev = {
          id: state.milestoneEventSeq,
          milestoneId: m.id,
          playerId: p.id,
          playerName: p.name,
          icon: m.icon,
          name: m.name,
          reward: m.reward,
        };
        state.lastMilestoneEvent = ev;
        newlyClaimed.push(ev);
        engine.addLog(p.id, `MILESTONE! ${p.name} claimed ${m.name} (+$${m.reward.toLocaleString()})!`);
        break;
      }
    }
  }
  return newlyClaimed;
}
