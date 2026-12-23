// 更新历史月线数据：QQQ / QLD / TQQQ / TLT 月末收盘价（拆股调整，未含股息）。
// 数据来源：Yahoo Finance chart 接口。公开运营前请确认数据源授权与使用条款，
// 必要时替换为有授权的数据源（只改 fetchMonthly 即可）。
// 用法：npm run update-prices
import { writeFile } from "node:fs/promises";

const SYMBOLS = ["QQQ", "QLD", "TQQQ", "TLT"];
const START = "2010-02";

async function fetchMonthly(symbol) {
  const period1 = Math.floor(Date.UTC(2010, 0, 1) / 1000);
  const period2 = Math.floor(Date.now() / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=${period1}&period2=${period2}&interval=1d`;
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0", accept: "application/json" },
  });
  if (!res.ok) throw new Error(`${symbol}: HTTP ${res.status}`);
  const data = await res.json();
  const result = data.chart.result[0];
  const map = new Map();
  result.timestamp.forEach((ts, i) => {
    const close = result.indicators.quote[0].close[i];
    if (close == null) return;
    // 日线聚合为月末收盘：同一月份后出现的交易日覆盖先前值
    const month = new Date(ts * 1000).toISOString().slice(0, 7);
    map.set(month, Number(close.toFixed(4)));
  });
  return map;
}

const series = {};
for (const symbol of SYMBOLS) {
  series[symbol] = await fetchMonthly(symbol);
  console.log(symbol, series[symbol].size, "months");
}

const months = [...series.TQQQ.keys()]
  .filter((m) => m >= START)
  .sort()
  .filter((m) => SYMBOLS.every((k) => series[k].has(m)));

const rows = months.map((month) => ({
  month,
  QQQ: series.QQQ.get(month),
  QLD: series.QLD.get(month),
  TQQQ: series.TQQQ.get(month),
  TLT: series.TLT.get(month),
}));

const out = {
  source:
    "Yahoo Finance monthly close (split-adjusted, dividends not included)",
  fetchedAt: new Date().toISOString(),
  note: "月线为每月最后一个交易日收盘价；共同起点 2010-02（TQQQ 2010-02-09 成立，共同价格历史自 2010-02-11，首点为 2010 年 2 月月末）。",
  rows,
};

await writeFile(
  new URL("../src/data/prices.json", import.meta.url),
  JSON.stringify(out, null, 1) + "\n",
);
console.log(`wrote ${rows.length} rows, ${rows[0].month} .. ${rows.at(-1).month}`);
