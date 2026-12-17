import { SECTORS } from '../data/boardData.js?v=7';

export const MIN_STOCK_PRICE = 80;
export const MAX_STOCK_PRICE = 2500;
export const STOCK_SELL_SPREAD = 0.96;
export const STOCK_TRADE_IMPACT_PER_SHARE = 0.02;

export function stepStockPrice(price, pctDelta) {
  return Math.max(MIN_STOCK_PRICE, Math.min(MAX_STOCK_PRICE, Math.round((price * (1 + pctDelta)) / 5) * 5));
}

export function getStockSellUnitPrice(price) {
  return Math.max(MIN_STOCK_PRICE, Math.floor((price * STOCK_SELL_SPREAD) / 5) * 5);
}

export function quoteStockBuy(stock, shares = 1) {
  const count = Math.max(0, Math.floor(Number(shares) || 0));
  if (!stock || count <= 0) return { totalCost: 0, finalPrice: stock?.price || MIN_STOCK_PRICE, avgPrice: stock?.price || MIN_STOCK_PRICE };
  let p = stock.price;
  let totalCost = 0;
  for (let i = 0; i < count; i++) {
    totalCost += p;
    p = stepStockPrice(p, STOCK_TRADE_IMPACT_PER_SHARE);
  }
  return {
    totalCost,
    finalPrice: p,
    avgPrice: Math.round(totalCost / count),
  };
}

export function quoteStockSell(stock, shares = 1) {
  const count = Math.max(0, Math.floor(Number(shares) || 0));
  if (!stock || count <= 0) return { totalProceeds: 0, finalPrice: stock?.price || MIN_STOCK_PRICE, avgPrice: stock?.price || MIN_STOCK_PRICE };
  let p = stock.price;
  let totalProceeds = 0;
  for (let i = 0; i < count; i++) {
    totalProceeds += getStockSellUnitPrice(p);
    p = stepStockPrice(p, -STOCK_TRADE_IMPACT_PER_SHARE);
  }
  return {
    totalProceeds,
    finalPrice: p,
    avgPrice: Math.round(totalProceeds / count),
  };
}

export function createInitialStocks() {
  const stocks = {};
  for (const [code, sec] of Object.entries(SECTORS)) {
    const p = sec.baseStockPrice;
    stocks[code] = {
      code,
      name: sec.name,
      color: sec.color,
      textColor: sec.textColor,
      price: p,
      prevPrice: p,
      history: [p],
      lastDeltaPct: 0,
    };
  }
  return stocks;
}

export function setSectorPrice(stocks, sectorCode, nextPrice) {
  const s = stocks[sectorCode];
  if (!s) return null;
  const prev = s.price;
  const next = Math.max(MIN_STOCK_PRICE, Math.min(MAX_STOCK_PRICE, Math.round(nextPrice / 5) * 5));
  s.prevPrice = prev;
  s.price = next;
  s.lastDeltaPct = prev > 0 ? Math.round(((next - prev) / prev) * 1000) / 10 : 0;
  s.history = [...s.history.slice(-23), next];
  return { code: sectorCode, prev, next, deltaPct: s.lastDeltaPct };
}

export function adjustSectorPrice(stocks, sectorCode, pctDelta) {
  const s = stocks[sectorCode];
  if (!s) return null;
  return setSectorPrice(stocks, sectorCode, stepStockPrice(s.price, pctDelta));
}

export function adjustAllSectors(stocks, pctDelta) {
  const results = [];
  for (const code of Object.keys(stocks)) {
    results.push(adjustSectorPrice(stocks, code, pctDelta));
  }
  return results;
}

export function tickOrganicMarket(stocks, bullishBoost = false) {
  for (const code of Object.keys(stocks)) {
    // Bull Market shifts drift to purely positive [0%, +9%]; normal is [-5%, +6%]
    const drift = bullishBoost ? Math.random() * 0.09 : (Math.random() * 0.11) - 0.05;
    adjustSectorPrice(stocks, code, drift);
  }
}

export function getPlayerStockValue(player, stocks) {
  let total = 0;
  for (const [code, shares] of Object.entries(player.stocks || {})) {
    if (shares > 0 && stocks[code]) {
      total += shares * stocks[code].price;
    }
  }
  return total;
}

export function getTotalSharesOwned(player) {
  return Object.values(player.stocks || {}).reduce((acc, n) => acc + (n || 0), 0);
}
