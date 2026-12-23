// 更新 SOXL 知识库历史月线与统计：SOXX/USD/SOXL/TLT（+ TQQQ/UPRO/QQQ/SPY 仅用于对比统计）。
// 口径：Yahoo Finance 日线聚合月末收盘，拆股调整、未含分红/分配。
// 用法：npm run update-prices-soxl          抓取并写入 src/data/prices-soxl.json 与 soxl-stats.json
//       node scripts/update-prices-soxl.mjs --dry-run        抓取并打印摘要，不写文件
//       node scripts/update-prices-soxl.mjs --from-existing  用现有 prices 文件离线复算并打印（日线回撤需在线抓取，离线时保留旧值）
import { writeFile } from "node:fs/promises";
import {
  fetchDaily, buildRows, readJson, stats, correlation, dca, portfolio,
  annualReturn, slice, annVolPct, dailyMaxDD, round, returns, maxDD,
} from "./lib/market-data.mjs";

const SYMBOLS = ["SOXX", "USD", "SOXL", "TLT"];
const EXTRA = ["TQQQ", "UPRO", "QQQ", "SPY"];
const COMMON_START = "2010-03"; // SOXX/USD/SOXL 共同首月（SOXL 2010-03-11 成立）
const mode = process.argv.includes("--from-existing") ? "existing"
  : process.argv.includes("--dry-run") ? "dry" : "write";

let rows, extraRows, firstTradeDate, fetchedAt, daily = {};
if (mode === "existing") {
  const prices = await readJson("../../src/data/prices-soxl.json");
  rows = prices.rows; firstTradeDate = prices.firstTradeDate; fetchedAt = prices.fetchedAt;
  const tqqq = await readJson("../../src/data/prices.json");
  const upro = await readJson("../../src/data/prices-upro.json");
  extraRows = { TQQQ: tqqq.rows, QQQ: tqqq.rows, UPRO: upro.rows, SPY: upro.rows };
} else {
  const series = [];
  for (const sym of [...SYMBOLS, ...EXTRA]) {
    const s = await fetchDaily(sym);
    console.log(sym, s.monthly.size, "months, first", s.firstTradeDate);
    series.push(s); daily[sym] = s.daily;
  }
  rows = buildRows(series.slice(0, SYMBOLS.length), SYMBOLS);
  extraRows = Object.fromEntries(EXTRA.map((sym, i) =>
    [sym, buildRows([series[SYMBOLS.length + i]], [sym])]));
  firstTradeDate = Object.fromEntries(
    SYMBOLS.map((sym, i) => [sym, series[i].firstTradeDate]));
  fetchedAt = new Date().toISOString();
}
const end = rows.at(-1).month;
const slim = (s) => ({
  start: s.startMonth, end: s.endMonth, months: s.months, multiple: round(s.multiple, 2),
  cagr: s.cagrPct, vol: s.annVolPct, maxDD: s.maxDrawdownPct,
  peakMonth: s.ddPeakMonth, troughMonth: s.ddTroughMonth,
});
const episode = (sym, start, e) => slim(stats(rows, sym, start, e));
const prevStats = await readJson("../../src/data/soxl-stats.json").catch(() => ({}));

// 趋势过滤：上月末 SOXL 收盘 > 10 月均线则持有，否则现金（月线近似）
function trendFilter() {
  const pts = slice(rows, "SOXL", COMMON_START, end);
  let nav = 1, switches = 0, prevHold = null;
  const navPts = [{ month: pts[0].month, price: 1 }];
  for (let i = 1; i < pts.length; i++) {
    // 前 10 个月均线样本不足，默认持有（与现有 soxl-stats 口径一致）
    const hold = i < 10 || pts[i - 1].price >
      pts.slice(i - 10, i).reduce((s, p) => s + p.price, 0) / 10;
    if (prevHold !== null && hold !== prevHold) switches++;
    prevHold = hold;
    if (hold) nav *= pts[i].price / pts[i - 1].price;
    navPts.push({ month: pts[i].month, price: nav });
  }
  const months = pts.length - 1, dd = maxDD(navPts);
  return {
    start: COMMON_START, end, months, multiple: round(nav, 2),
    cagr: round((nav ** (12 / months) - 1) * 100, 2),
    vol: annVolPct(navPts), maxDD: round(dd.dd * 100, 2),
    peakMonth: dd.peakMonth, troughMonth: dd.troughMonth, switches,
  };
}
const satellite = (w) => {
  const { nav: _n, ...s } = portfolio(rows, { SOXX: 1 - w, SOXL: w }, COMMON_START, end, 1);
  return slim(s);
};
const dcaSlim = (sym) => {
  const d = dca(rows, sym, COMMON_START, end);
  return { invested: d.totalContributed, final: d.finalValue,
    multiple: round(d.multipleOnContributed, 2), accountMaxDD: d.accountBalanceMaxDrawdownPct };
};

const statsOut = {
  generatedAt: fetchedAt,
  methodology: `Yahoo 月末收盘（日线聚合），拆股调整未含分红；末点 ${end} 若为未完月取抓取时最新收盘。CAGR=(倍数)^(12/月数)-1；波动=月收益样本标准差×√12；最大回撤=月末序列峰谷（日线另列）。定投 ${COMMON_START} 至 ${end} 每月末1000美元。卫星组合月度再平衡。趋势过滤：上月末SOXL收盘>10月均线则持有否则现金，月线近似。由 scripts/update-prices-soxl.mjs 生成。`,
  commonStart: COMMON_START, commonEnd: end,
  stats: Object.fromEntries(SYMBOLS.map((s) => [s, slim(stats(rows, s, COMMON_START, end))])),
  years: Object.fromEntries([2018, 2020, 2022, 2023, 2024, 2025].map((y) => [y,
    Object.fromEntries(SYMBOLS.map((s) => [s, annualReturn(rows, s, y)]))])),
  episodes: {
    soxl2022: episode("SOXL", "2021-12", "2022-12"),
    soxx2022: episode("SOXX", "2021-12", "2022-12"),
    soxl2018q4: episode("SOXL", "2018-09", "2018-12"),
    soxl2020: episode("SOXL", "2020-01", "2020-03"),
    soxx2020: episode("SOXX", "2020-01", "2020-03"),
    soxl2022full: episode("SOXL", "2021-11", "2022-10"),
  },
  dailyDD: daily.SOXL ? {
    SOXL: dailyMaxDD(daily.SOXL), SOXL2022: dailyMaxDD(daily.SOXL, "2021-01-01", "2022-12-31"),
    SOXX: dailyMaxDD(daily.SOXX),
  } : prevStats.dailyDD, // 离线复算无法重建日线回撤，保留旧值
  compare: {
    SOXL: slim(stats(rows, "SOXL", COMMON_START, end)),
    TQQQ: slim(stats(extraRows.TQQQ, "TQQQ", COMMON_START, end)),
    UPRO: slim(stats(extraRows.UPRO, "UPRO", COMMON_START, end)),
    corrSOXL_TQQQ: round(correlation(rows, "SOXL", extraRows.TQQQ, "TQQQ", COMMON_START, end), 3),
    corrSOXL_UPRO: round(correlation(rows, "SOXL", extraRows.UPRO, "UPRO", COMMON_START, end), 3),
  },
  dca: { SOXL: dcaSlim("SOXL"), SOXX: dcaSlim("SOXX"), USD: dcaSlim("USD") },
  satellite: {
    "90/10": satellite(0.1), "80/20": satellite(0.2),
    pureSOXX: slim(stats(rows, "SOXX", COMMON_START, end)),
  },
  trend: { filter: trendFilter(), buyHold: slim(stats(rows, "SOXL", COMMON_START, end)) },
  vols: {
    SOXX: annVolPct(slice(rows, "SOXX", COMMON_START, end)),
    QQQ: annVolPct(slice(extraRows.QQQ, "QQQ", COMMON_START, end)),
    SPY: annVolPct(slice(extraRows.SPY, "SPY", COMMON_START, end)),
    SOXL: annVolPct(slice(rows, "SOXL", COMMON_START, end)),
    TQQQ: annVolPct(slice(extraRows.TQQQ, "TQQQ", COMMON_START, end)),
    UPRO: annVolPct(slice(extraRows.UPRO, "UPRO", COMMON_START, end)),
  },
};
console.log(`rows ${rows.length} ${rows[0].month}..${end}; SOXL ${statsOut.stats.SOXL.multiple}x ` +
  `USD ${statsOut.stats.USD.multiple}x trend ${statsOut.trend.filter.multiple}x`);
if (mode !== "write") { console.log(`(${mode}: 未写文件)`); process.exit(0); }

await writeFile(new URL("../src/data/prices-soxl.json", import.meta.url),
  JSON.stringify({
    source: "Yahoo Finance monthly close (split-adjusted, dividends not included)",
    fetchedAt,
    note: "月线为每月最后一个交易日收盘价（日线聚合）；SOXX/USD/SOXL/TLT 各自最早可用月起，上市前为 null。SOXL 成立于 2010-03-11（Direxion 官方），三者（SOXX/USD/SOXL）共同首月为 2010-03。末点若为未完月，取抓取时最新收盘。价格未含分红/分配。由 scripts/update-prices-soxl.mjs 生成。",
    firstTradeDate, rows,
  }, null, 1) + "\n");
await writeFile(new URL("../src/data/soxl-stats.json", import.meta.url),
  JSON.stringify(statsOut, null, 1) + "\n");
console.log("wrote prices-soxl.json + soxl-stats.json");
