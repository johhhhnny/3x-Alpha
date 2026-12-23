// 共享行情工具：Yahoo Finance chart 接口日线 -> 月末收盘聚合 + 统计函数。
// 口径与站内数据文件一致：拆股调整、未含分红/分配（price return）。
// 公开运营前请确认数据源授权与条款；换数据源只需替换 fetchDaily。
import { readFile } from "node:fs/promises";

export const round = (x, d = 4) =>
  x == null || !Number.isFinite(x) ? x : Number(x.toFixed(d));

export async function fetchDaily(symbol) {
  const period1 = Math.floor(Date.UTC(1990, 0, 1) / 1000);
  const period2 = Math.floor(Date.now() / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=${period1}&period2=${period2}&interval=1d`;
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
  });
  if (!res.ok) throw new Error(`${symbol}: HTTP ${res.status}`);
  const data = await res.json();
  const result = data.chart?.result?.[0];
  if (!result) throw new Error(`${symbol}: empty chart result`);
  const daily = [];
  result.timestamp.forEach((ts, i) => {
    const close = result.indicators.quote[0].close[i];
    if (close == null) return;
    daily.push({ date: new Date(ts * 1000).toISOString().slice(0, 10), close });
  });
  // 末日 close 尚未回填时，用 meta 的 regularMarketPrice 补当月末点（与现有数据口径一致）
  const meta = result.meta ?? {};
  if (meta.regularMarketPrice != null && meta.regularMarketTime) {
    const d = new Date(meta.regularMarketTime * 1000).toISOString().slice(0, 10);
    if (!daily.length || daily.at(-1).date < d)
      daily.push({ date: d, close: meta.regularMarketPrice });
  }
  const monthly = new Map();
  for (const { date, close } of daily) monthly.set(date.slice(0, 7), round(close));
  return { symbol, daily, monthly, firstTradeDate: daily[0]?.date ?? null };
}

export function buildRows(seriesList, symbols) {
  const months = new Set();
  for (const s of seriesList) for (const m of s.monthly.keys()) months.add(m);
  return [...months].sort().map((month) => {
    const row = { month };
    symbols.forEach((sym, i) => (row[sym] = seriesList[i].monthly.get(month) ?? null));
    return row;
  });
}

export async function readJson(rel) {
  return JSON.parse(await readFile(new URL(rel, import.meta.url), "utf8"));
}

// ---- 统计（rows: [{month, SYM: price|null}]）----
export const monthDiff = (a, b) =>
  (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 +
  (Number(b.slice(5, 7)) - Number(a.slice(5, 7)));

export function slice(rows, sym, start, end) {
  return rows
    .filter((r) => r.month >= start && r.month <= end && r[sym] != null)
    .map((r) => ({ month: r.month, price: r[sym] }));
}
export const returns = (pts) =>
  pts.slice(1).map((p, i) => ({ month: p.month, r: p.price / pts[i].price - 1 }));
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export const annVolPct = (pts) => {
  const rs = returns(pts).map((x) => x.r);
  const m = mean(rs);
  return round(Math.sqrt(rs.reduce((s, x) => s + (x - m) ** 2, 0) / (rs.length - 1)) * Math.sqrt(12) * 100, 2);
};
export function maxDD(pts) {
  let peak = pts[0], worst = { dd: 0, peakMonth: pts[0].month, troughMonth: pts[0].month };
  for (const p of pts) {
    if (p.price > peak.price) peak = p;
    const dd = p.price / peak.price - 1;
    if (dd < worst.dd) worst = { dd, peakMonth: peak.month, troughMonth: p.month };
  }
  return worst;
}
export function stats(rows, sym, start, end) {
  const pts = slice(rows, sym, start, end);
  const months = monthDiff(pts[0].month, pts.at(-1).month);
  const multiple = pts.at(-1).price / pts[0].price;
  const dd = maxDD(pts);
  return {
    startMonth: pts[0].month, endMonth: pts.at(-1).month, months,
    years: round(months / 12, 2), startPrice: pts[0].price, endPrice: pts.at(-1).price,
    multiple: round(multiple), totalReturnPct: round((multiple - 1) * 100, 2),
    cagrPct: round((multiple ** (12 / months) - 1) * 100, 2),
    annVolPct: annVolPct(pts), maxDrawdownPct: round(dd.dd * 100, 2),
    ddPeakMonth: dd.peakMonth, ddTroughMonth: dd.troughMonth,
  };
}
export function correlation(rowsA, symA, rowsB, symB, start, end) {
  const a = new Map(returns(slice(rowsA, symA, start, end)).map((x) => [x.month, x.r]));
  const pairs = returns(slice(rowsB, symB, start, end))
    .filter((x) => a.has(x.month)).map((x) => [a.get(x.month), x.r]);
  const ma = mean(pairs.map((p) => p[0])), mb = mean(pairs.map((p) => p[1]));
  const cov = pairs.reduce((s, [x, y]) => s + (x - ma) * (y - mb), 0);
  const va = pairs.reduce((s, [x]) => s + (x - ma) ** 2, 0);
  const vb = pairs.reduce((s, [, y]) => s + (y - mb) ** 2, 0);
  return round(cov / Math.sqrt(va * vb));
}
export function dca(rows, sym, start, end, amount = 1000) {
  const pts = slice(rows, sym, start, end);
  let shares = 0; const balances = [];
  for (const p of pts) { shares += amount / p.price; balances.push({ month: p.month, price: shares * p.price }); }
  const dd = maxDD(balances), pdd = maxDD(pts);
  const finalValue = balances.at(-1).price, invested = amount * pts.length;
  return {
    contributions: pts.length, totalContributed: invested,
    finalValue: Math.round(finalValue), multipleOnContributed: round(finalValue / invested),
    gainPct: round((finalValue / invested - 1) * 100, 2),
    accountBalanceMaxDrawdownPct: round(dd.dd * 100, 2),
    balDdPeakMonth: dd.peakMonth, balDdTroughMonth: dd.troughMonth,
    underlyingPriceMaxDrawdownPct: round(pdd.dd * 100, 2),
    priceDdPeakMonth: pdd.peakMonth, priceDdTroughMonth: pdd.troughMonth,
    shares: round(shares, 4), avgCostPerShare: round(invested / shares),
  };
}
// 固定权重组合：rebalanceEveryMonths=1 月度、3 季度；月内权重漂移
export function portfolio(rows, weights, start, end, rebalanceEveryMonths = 1) {
  const syms = Object.keys(weights);
  const pts = rows.filter((r) => r.month >= start && r.month <= end && syms.every((s) => r[s] != null));
  let units = Object.fromEntries(syms.map((s) => [s, weights[s] / pts[0][s]]));
  const nav = [{ month: pts[0].month, price: 1 }];
  pts.slice(1).forEach((r, i) => {
    const value = syms.reduce((sum, s) => sum + units[s] * r[s], 0);
    nav.push({ month: r.month, price: value });
    const isRebalMonth = rebalanceEveryMonths === 1
      ? true
      : ["03", "06", "09", "12"].includes(r.month.slice(5, 7));
    if (isRebalMonth && i < pts.length - 2)
      units = Object.fromEntries(syms.map((s) => [s, (value * weights[s]) / r[s]]));
  });
  const months = monthDiff(nav[0].month, nav.at(-1).month);
  const dd = maxDD(nav);
  return {
    startMonth: nav[0].month, endMonth: nav.at(-1).month, months, years: round(months / 12, 2),
    startPrice: 1, endPrice: round(nav.at(-1).price), multiple: round(nav.at(-1).price),
    totalReturnPct: round((nav.at(-1).price - 1) * 100, 2),
    cagrPct: round((nav.at(-1).price ** (12 / months) - 1) * 100, 2),
    annVolPct: annVolPct(nav), maxDrawdownPct: round(dd.dd * 100, 2),
    ddPeakMonth: dd.peakMonth, ddTroughMonth: dd.troughMonth, nav,
  };
}
export function annualReturn(rows, sym, year) {
  const prev = rows.find((r) => r.month === `${year - 1}-12`)?.[sym];
  const cur = [...rows].reverse().find((r) => r.month.startsWith(`${year}-`) && r[sym] != null)?.[sym];
  return prev && cur ? round((cur / prev - 1) * 100, 2) : null;
}
export function calendarYear(rows, sym, year) {
  const pts = slice(rows, sym, `${year - 1}-12`, `${year}-12`);
  if (pts.length < 2) return null;
  const dd = maxDD(pts), rs = returns(pts).slice(1);
  return {
    year, annualReturnPct: annualReturn(rows, sym, year),
    startPrice: pts[0].price, endPrice: pts.at(-1).price,
    intraYearMaxDrawdownPct: round(dd.dd * 100, 2),
    ddPeakMonth: dd.peakMonth, ddTroughMonth: dd.troughMonth,
    worstMonthPct: round(Math.min(...rs.map((x) => x.r)) * 100, 2),
    bestMonthPct: round(Math.max(...rs.map((x) => x.r)) * 100, 2),
  };
}
export const extremeMonths = (rows, sym, start, end, n = 5) => {
  const rs = returns(slice(rows, sym, start, end))
    .map((x) => ({ month: x.month, returnPct: round(x.r * 100, 2) }));
  return {
    worst: [...rs].sort((a, b) => a.returnPct - b.returnPct).slice(0, n),
    best: [...rs].sort((a, b) => b.returnPct - a.returnPct).slice(0, n),
  };
};
export function dailyMaxDD(daily, from = "0000-01-01", to = "9999-12-31") {
  const pts = daily.filter((d) => d.date >= from && d.date <= to)
    .map((d) => ({ month: d.date, price: d.close }));
  const dd = maxDD(pts);
  return { maxDD: round(dd.dd * 100, 2), peak: dd.peakMonth, trough: dd.troughMonth };
}
