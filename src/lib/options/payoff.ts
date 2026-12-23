// 期权到期损益计算（纯前端、纯函数）：所有金额按「每股」计，
// 展示时乘以合约乘数 100（1 张合约 = 100 股；股票腿按 100 股计）。

export type LegKind = "stock" | "call" | "put";

export interface Leg {
  kind: LegKind;
  /** +1 做多 / -1 做空（股票腿为持有 100 股） */
  qty: 1 | -1;
  /** 期权行权价；股票腿为买入成本价 */
  strike: number;
  /** 期权权利金（每股）；股票腿为 0 */
  premium: number;
  label: string;
}

export interface StrategyTemplate {
  id: string;
  name: string;
  note: string;
  legs: Leg[];
}

export const MULTIPLIER = 100;

export const STRATEGY_TEMPLATES: StrategyTemplate[] = [
  {
    id: "covered-call",
    name: "备兑开仓 Covered Call",
    note: "持有 100 股 + 卖出 1 张看涨期权：收权利金，代价是封顶上涨收益。",
    legs: [
      { kind: "stock", qty: 1, strike: 100, premium: 0, label: "持有股票（成本价）" },
      { kind: "call", qty: -1, strike: 105, premium: 2, label: "卖出 Call" },
    ],
  },
  {
    id: "cash-secured-put",
    name: "现金担保卖沽 Cash-Secured Put",
    note: "卖出 1 张看跌期权并预留接货现金：收权利金，下跌时按行权价接货。",
    legs: [{ kind: "put", qty: -1, strike: 95, premium: 1.8, label: "卖出 Put" }],
  },
  {
    id: "vertical-spread",
    name: "垂直价差（牛市看涨）",
    note: "买低行权价 Call + 卖高行权价 Call：收益与亏损都被锁在区间内。",
    legs: [
      { kind: "call", qty: 1, strike: 100, premium: 4, label: "买入 Call" },
      { kind: "call", qty: -1, strike: 110, premium: 1.5, label: "卖出 Call" },
    ],
  },
  {
    id: "iron-condor",
    name: "铁鹰 Iron Condor",
    note: "上下各一组价差卖方：赌标的到期落在区间内，胜率高但单次亏损大于单次盈利，高胜率不等于正期望。",
    legs: [
      { kind: "put", qty: 1, strike: 80, premium: 0.4, label: "买入 Put（保护）" },
      { kind: "put", qty: -1, strike: 90, premium: 1.2, label: "卖出 Put" },
      { kind: "call", qty: -1, strike: 110, premium: 1.2, label: "卖出 Call" },
      { kind: "call", qty: 1, strike: 120, premium: 0.4, label: "买入 Call（保护）" },
    ],
  },
  {
    id: "straddle",
    name: "买入跨式 Straddle",
    note: "同时买入同行权价 Call 与 Put：赌大波动，方向不限，但要先赚回两份权利金。",
    legs: [
      { kind: "call", qty: 1, strike: 100, premium: 4, label: "买入 Call" },
      { kind: "put", qty: 1, strike: 100, premium: 4, label: "买入 Put" },
    ],
  },
  {
    id: "protective-put",
    name: "保护性看跌 Protective Put",
    note: "持有 100 股 + 买入 1 张看跌期权：给持仓买保险，保费即权利金。",
    legs: [
      { kind: "stock", qty: 1, strike: 100, premium: 0, label: "持有股票（成本价）" },
      { kind: "put", qty: 1, strike: 95, premium: 2, label: "买入 Put" },
    ],
  },
];

/** 到期时标的价格为 s 时的每股损益（美元）。 */
export function payoffPerShare(legs: Leg[], s: number): number {
  let total = 0;
  for (const leg of legs) {
    if (leg.kind === "stock") {
      total += leg.qty * (s - leg.strike);
    } else if (leg.kind === "call") {
      total += leg.qty * (Math.max(s - leg.strike, 0) - leg.premium);
    } else {
      total += leg.qty * (Math.max(leg.strike - s, 0) - leg.premium);
    }
  }
  return total;
}

export interface PayoffSummary {
  /** 最大收益（美元，整仓）；null 表示无上限 */
  maxProfit: number | null;
  /** 最大亏损（美元，整仓，负数）；null 表示无下限 */
  maxLoss: number | null;
  /** 盈亏平衡点（标的价格） */
  breakevens: number[];
}

/**
 * 损益曲线是分段线性的，极值只可能出现在行权价（拐点）或两端。
 * 右端斜率 > 0 → 收益无上限；< 0 → 亏损无下限。左端标的价格下限为 0。
 */
export function summarizePayoff(legs: Leg[]): PayoffSummary {
  const strikes = legs.filter((l) => l.kind !== "stock").map((l) => l.strike);
  const points = [0, ...strikes];
  const values = points.map((p) => payoffPerShare(legs, p));

  // 右端斜率：取远离所有行权价的两个点
  const far = Math.max(...points, 100) + 1000;
  const slopeRight = payoffPerShare(legs, far + 100) - payoffPerShare(legs, far);

  let maxProfit: number | null = Math.max(...values) * MULTIPLIER;
  let maxLoss: number | null = Math.min(...values) * MULTIPLIER;
  if (slopeRight > 1e-9) maxProfit = null;
  if (slopeRight < -1e-9) maxLoss = null;

  // 盈亏平衡：扫描拐点分段，线性插值找零点
  const sorted = [...new Set(points)].sort((a, b) => a - b);
  const premiumScale = legs.reduce((s, l) => s + Math.abs(l.premium), 0);
  const scanEnd = Math.max(...sorted) * 2 + 100 + premiumScale * 2;
  const scanPoints = [...sorted, scanEnd];
  const breakevens: number[] = [];
  for (let i = 0; i < scanPoints.length - 1; i++) {
    const a = scanPoints[i];
    const b = scanPoints[i + 1];
    const fa = payoffPerShare(legs, a);
    const fb = payoffPerShare(legs, b);
    if (fa === 0 && a > 0) {
      breakevens.push(a);
    } else if (fa * fb < 0) {
      breakevens.push(a + ((b - a) * -fa) / (fb - fa));
    }
  }

  return { maxProfit, maxLoss, breakevens };
}
