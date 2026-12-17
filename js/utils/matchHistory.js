/**
 * Persists up to 15 completed matches and all-time personal records in localStorage.
 */

export const HISTORY_STORAGE_KEY = 'megacorp_match_history_v1';
const MAX_HISTORY = 15;

function defaultStore() {
  return {
    matches: [],
    records: {
      totalMatches: 0,
      highestNetWorth: null, // { value, playerName, avatar, presetName, date }
      biggestRentCollected: null,
      biggestCasinoHaul: null,
    },
  };
}

export function loadMatchHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return defaultStore();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.matches)) return defaultStore();
    return {
      matches: parsed.matches,
      records: { ...defaultStore().records, ...(parsed.records || {}) },
    };
  } catch {
    return defaultStore();
  }
}

export function clearMatchHistory() {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {}
  return defaultStore();
}

function maybeUpdateRecord(curr, candidate) {
  if (!candidate || candidate.value <= 0) return curr;
  if (!curr || candidate.value > curr.value) return candidate;
  return curr;
}

export function recordMatch(state) {
  if (!state || state.phase !== 'GAME_OVER' || !state.gameId) return null;
  const store = loadMatchHistory();
  if (store.matches.some((m) => m.gameId === state.gameId)) {
    return store;
  }

  const rankings = Array.isArray(state.rankings) ? state.rankings : [];
  const winner = rankings[0] || {};
  const endedAt = Date.now();
  const entry = {
    gameId: state.gameId,
    endedAt,
    presetName: state.settings?.presetName || 'Match',
    winMode: state.settings?.winMode || 'ROUNDS',
    winReason: state.winReason || 'Match Complete',
    rounds:
      state.settings?.winMode === 'ROUNDS'
        ? Math.min(state.round || 1, state.settings.maxRounds || state.round || 1)
        : state.round || 1,
    winnerName: winner.name || 'Winner',
    winnerAvatar: winner.avatar || 'tophat',
    winnerColor: winner.color || '#2563eb',
    winnerNetWorth: winner.netWorth || 0,
    playerCount: rankings.length,
    rankings: rankings.map((r) => ({
      name: r.name,
      avatar: r.avatar,
      color: r.color,
      netWorth: r.netWorth,
      bankrupt: !!r.bankrupt,
      isBot: !!r.isBot,
    })),
  };

  store.matches = [entry, ...store.matches].slice(0, MAX_HISTORY);
  store.records.totalMatches = (store.records.totalMatches || 0) + 1;

  for (const r of rankings) {
    store.records.highestNetWorth = maybeUpdateRecord(store.records.highestNetWorth, {
      value: r.netWorth || 0,
      playerName: r.name,
      avatar: r.avatar,
      presetName: entry.presetName,
      date: endedAt,
    });
    store.records.biggestRentCollected = maybeUpdateRecord(store.records.biggestRentCollected, {
      value: r.stats?.rentCollected || 0,
      playerName: r.name,
      avatar: r.avatar,
      presetName: entry.presetName,
      date: endedAt,
    });
    store.records.biggestCasinoHaul = maybeUpdateRecord(store.records.biggestCasinoHaul, {
      value: r.stats?.casinoNet || 0,
      playerName: r.name,
      avatar: r.avatar,
      presetName: entry.presetName,
      date: endedAt,
    });
  }

  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(store));
  } catch {}
  return store;
}
