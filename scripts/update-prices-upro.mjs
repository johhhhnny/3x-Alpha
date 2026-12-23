// 更新 UPRO 知识库历史月线与统计：SPY/SSO/UPRO/TMF（+ TQQQ 仅用于对比统计）。
// 口径：Yahoo Finance 日线聚合月末收盘，拆股调整、未含分红/分配。
// 用法：npm run update-prices-upro          抓取并写入 src/data/prices-upro.json 与 upro-stats.json
//       node scripts/update-prices-upro.mjs --dry-run        抓取并打印摘要，不写文件
//       node scripts/update-prices-upro.mjs --from-existing  用现有 prices 文件离线复算统计并打印（验证口径）
import { writeFile } from "node:fs/promises";
import {
  fetchDaily, buildRows, readJson, stats, correlation, dca, portfolio,
  annualReturn, calendarYear, extremeMonths, slice, annVolPct, round,
} from "./lib/market-data.mjs";

const SYMBOLS = ["SPY", "SSO", "UPRO", "TMF"];
const COMMON_START = "2009-06"; // SPY/SSO/UPRO 共同首月（UPRO 2009-06-23 成立）
const COMPARE_START = "2010-03"; // 与 TQQQ 同期对比起点
const mode = process.argv.includes("--from-existing") ? "existing"
  : process.argv.includes("--dry-run") ? "dry" : "write";

let rows, tqqqRows, firstTradeDate, fetchedAt;
if (mode === "existing") {
  const prices = await readJson("../../src/data/prices-upro.json");
  const tqqq = await readJson("../../src/data/prices.json");
  rows = prices.rows; tqqqRows = tqqq.rows;
  firstTradeDate = prices.firstTradeDate; fetchedAt = prices.fetchedAt;
} else {
  const series = [];
  for (const sym of [...SYMBOLS, "TQQQ"]) {
    const s = await fetchDaily(sym);
    console.log(sym, s.monthly.size, "months, first", s.firstTradeDate);
    series.push(s);
  }
  rows = buildRows(series.slice(0, SYMBOLS.length), SYMBOLS);
  tqqqRows = buildRows([series.at(-1)], ["TQQQ"]);
  firstTradeDate = Object.fromEntries(
    SYMBOLS.map((sym, i) => [sym, series[i].firstTradeDate]));
  fetchedAt = new Date().toISOString();
}
const end = rows.at(-1).month;
const endKey = end.replace("-", "_");

const hfea = portfolio(rows, { UPRO: 0.55, TMF: 0.45 }, COMMON_START, end, 3);
const { nav: _nav, ...hfeaStats } = hfea;
const hfeaYear = (y) => {
  const pts = hfea.nav.filter((p) => p.month >= `${y - 1}-12` && p.month <= `${y}-12`);
  let peak = pts[0], worst = 0, peakM = pts[0].month, troughM = pts[0].month;
  for (const p of pts) {
    if (p.price > peak.price) peak = p;
    const dd = p.price / peak.price - 1;
    if (dd < worst) { worst = dd; peakM = peak.month; troughM = p.month; }
  }
  return {
    HFEA_returnPct: round((pts.at(-1).price / pts[0].price - 1) * 100, 2),
    HFEA_intraYearMaxDrawdownPct: round(worst * 100, 2),
    HFEA_ddPeakMonth: peakM, HFEA_ddTroughMonth: troughM,
    UPRO_returnPct: annualReturn(rows, "UPRO", y),
    TMF_returnPct: annualReturn(rows, "TMF", y),
  };
};
const extremes = extremeMonths(rows, "UPRO", COMMON_START, end);
const prevStats = await readJson("../../src/data/upro-stats.json").catch(() => ({}));

const statsOut = {
  generatedAt: fetchedAt,
  methodology: {
    priceBasis: `Yahoo Finance 日线收盘聚合月末收盘，拆股调整、未含分红/分配（price return，非 total return）；末点 ${end} 若为未完月则取抓取时最新收盘。`,
    cagr: "(终值倍数)^(12/月数)-1，月数为起止月份差。",
    volatility: "月简单收益率样本标准差×√12。",
    correlation: "月简单收益率 Pearson 相关。",
    maxDrawdown: "月末收盘序列峰谷回撤；低估日内/日线真实回撤（如 2020-03）。",
    dca: `${COMPARE_START} 至 ${end} 每月末以当月收盘价买入 1000 美元；accountBalanceMaxDrawdown 为账户市值序列回撤（持续投入会掩盖亏损幅度），underlyingPriceMaxDrawdown 为标的价格本身同期回撤。`,
    hfea: "55% UPRO + 45% TMF，2009-06 月末建仓，每季末（3/6/9/12 月月末）再平衡回 55/45，月内权重漂移；无交易成本/税费；价格口径未含 TMF/UPRO 分配，低估组合总回报。",
    caveats: prevStats.methodology?.caveats ?? [],
    annualReturnsNote: "年度收益为上年12月末至当年12月末；末年为 YTD；TQQQ 2010年无上年12月数据（2010-02成立），记为null。",
  },
  [`commonStart_2009_06_to_${endKey}`]: Object.fromEntries(
    SYMBOLS.map((s) => [s, stats(rows, s, COMMON_START, end)])),
  [`uproVsTqqq_2010_03_to_${endKey}`]: {
    UPRO: stats(rows, "UPRO", COMPARE_START, end),
    TQQQ: stats(tqqqRows, "TQQQ", COMPARE_START, end),
    SPY: stats(rows, "SPY", COMPARE_START, end),
    correlationMonthlyReturns_UPRO_TQQQ: correlation(rows, "UPRO", tqqqRows, "TQQQ", COMPARE_START, end),
    correlationMonthlyReturns_UPRO_SPY: correlation(rows, "UPRO", rows, "SPY", COMPARE_START, end),
    correlationMonthlyReturns_TQQQ_SPY: correlation(tqqqRows, "TQQQ", rows, "SPY", COMPARE_START, end),
  },
  calendarYears: Object.fromEntries([2020, 2022].map((y) => [y, Object.fromEntries(
    [...SYMBOLS, "TQQQ"].map((s) => [s, calendarYear(s === "TQQQ" ? tqqqRows : rows, s, y)]))])),
  annualReturnsPct_2010_2026: Array.from(
    { length: Number(end.slice(0, 4)) - 2010 + 1 }, (_, i) => 2010 + i)
    .map((year) => ({
      year,
      ...Object.fromEntries([...SYMBOLS].map((s) => [s, annualReturn(rows, s, year)])),
      TQQQ: annualReturn(tqqqRows, "TQQQ", year),
    })),
  [`dca1000Monthly_2010_03_to_${endKey}`]: {
    UPRO: dca(rows, "UPRO", COMPARE_START, end),
    SPY: dca(rows, "SPY", COMPARE_START, end),
    TQQQ: dca(tqqqRows, "TQQQ", COMPARE_START, end),
  },
  [`hfea55_45_quarterly_2009_06_to_${endKey}`]: {
    HFEA: hfeaStats, pureUPRO: stats(rows, "UPRO", COMMON_START, end),
    year2022: hfeaYear(2022), year2020: hfeaYear(2020),
  },
  volatility: {
    common2009_06: {
      SPY: annVolPct(slice(rows, "SPY", COMMON_START, end)),
      SSO: annVolPct(slice(rows, "SSO", COMMON_START, end)),
      UPRO: annVolPct(slice(rows, "UPRO", COMMON_START, end)),
      ratioUPROtoSPY: round(annVolPct(slice(rows, "UPRO", COMMON_START, end)) /
        annVolPct(slice(rows, "SPY", COMMON_START, end))),
    },
    since2010_03: {
      SPY: annVolPct(slice(rows, "SPY", COMPARE_START, end)),
      UPRO: annVolPct(slice(rows, "UPRO", COMPARE_START, end)),
      TQQQ: annVolPct(slice(tqqqRows, "TQQQ", COMPARE_START, end)),
      ratioUPROtoSPY: round(annVolPct(slice(rows, "UPRO", COMPARE_START, end)) /
        annVolPct(slice(rows, "SPY", COMPARE_START, end))),
    },
  },
  uproWorstMonths: extremes.worst,
  uproBestMonths: extremes.best,
  facts: prevStats.facts ?? {}, // 发行方事实（费率/规模等）人工核实后维护，脚本不覆盖
};

console.log(`rows ${rows.length} ${rows[0].month}..${end}; UPRO multiple ` +
  `${statsOut[`commonStart_2009_06_to_${endKey}`].UPRO.multiple}x, ` +
  `HFEA ${hfeaStats.multiple}x`);
if (mode !== "write") { console.log(`(${mode}: 未写文件)`); process.exit(0); }

await writeFile(new URL("../src/data/prices-upro.json", import.meta.url),
  JSON.stringify({
    source: "Yahoo Finance monthly close (split-adjusted, dividends not included)",
    fetchedAt,
    note: "月线为每月最后一个交易日收盘价（日线聚合）；SPY/SSO/UPRO/TMF 各自最早可用月起，上市前为 null。UPRO 官方成立日 2009-06-23，三者（SPY/SSO/UPRO）共同首月为 2009-06。末点若为未完月，取抓取时最新收盘。价格未含分红/分配。由 scripts/update-prices-upro.mjs 生成。",
    firstTradeDate, rows,
  }, null, 1) + "\n");
await writeFile(new URL("../src/data/upro-stats.json", import.meta.url),
  JSON.stringify(statsOut, null, 1) + "\n");
console.log("wrote prices-upro.json + upro-stats.json");
