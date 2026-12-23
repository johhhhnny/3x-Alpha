import { useMemo, useState } from "react";
import priceData from "@/data/prices.json";
import uproPriceData from "@/data/prices-upro.json";
import soxlPriceData from "@/data/prices-soxl.json";
import {
  KNOWLEDGE_BASES,
  type KnowledgeBaseConfig,
  type LeveragedKbId,
} from "@/lib/config/knowledgeBases";

// 数据文件约定：prices.json 字段 QQQ/QLD/TQQQ/TLT，
// prices-upro.json 字段 SPY/SSO/UPRO/TMF，prices-soxl.json 字段 SOXX/USD/SOXL/TLT，其余结构相同。
type Row = { month: string } & Record<string, number>;
type PriceFile = {
  source: string;
  fetchedAt: string;
  rows: ({ month: string } & Record<string, number | null>)[];
};
const PRICE_FILES: Record<LeveragedKbId, PriceFile> = {
  tqqq: priceData as unknown as PriceFile,
  upro: uproPriceData as unknown as PriceFile,
  soxl: soxlPriceData as unknown as PriceFile,
};

interface ToolContext {
  kb: KnowledgeBaseConfig;
  rows: Row[];
  fetchedAt: string;
}

const COLORS: Record<string, string> = {
  QQQ: "#64748b",
  QLD: "#0ea5e9",
  TQQQ: "#dc2626",
  TLT: "#16a34a",
  SPY: "#64748b",
  SSO: "#0ea5e9",
  UPRO: "#dc2626",
  TMF: "#16a34a",
  SOXX: "#64748b",
  USD: "#0ea5e9",
  SOXL: "#dc2626",
};

function fmt(n: number, digits = 1) {
  return n.toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function stats(values: number[]) {
  let peak = values[0];
  let mdd = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  return { multiple: values.at(-1)! / values[0], mdd };
}

function LineChart({
  series,
  log = true,
  height = 320,
  startLabel,
  endLabel,
}: {
  series: { name: string; color: string; values: number[] }[];
  log?: boolean;
  height?: number;
  startLabel?: string;
  endLabel?: string;
}) {
  const W = 880;
  const H = height;
  const pad = { l: 56, r: 12, t: 12, b: 28 };
  const all = series.flatMap((s) => s.values).filter((v) => v > 0);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const lo = log ? Math.log10(Math.max(min, 1e-6)) : 0;
  const hi = log ? Math.log10(max) : max;
  const x = (i: number, n: number) =>
    pad.l + (i / Math.max(n - 1, 1)) * (W - pad.l - pad.r);
  const y = (v: number) => {
    const t = log ? Math.log10(Math.max(v, 1e-6)) : v;
    return pad.t + (1 - (t - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
  };
  const ticks = log
    ? Array.from(
        { length: Math.floor(hi) - Math.ceil(lo) + 1 },
        (_, i) => 10 ** (Math.ceil(lo) + i),
      )
    : [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);
  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full min-w-[560px]"
        role="img"
        aria-label={series.map((s) => s.name).join("、") + " 走势图"}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(t)}
              y2={y(t)}
              stroke="currentColor"
              opacity={0.15}
            />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="currentColor" opacity={0.7}>
              {t >= 1000 ? `${fmt(t / 1000, t >= 10000 ? 0 : 1)}k` : fmt(t, t < 10 ? 1 : 0)}
            </text>
          </g>
        ))}
        {series.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            points={s.values.map((v, i) => `${x(i, s.values.length)},${y(v)}`).join(" ")}
          />
        ))}
        <text x={pad.l} y={H - 6} fontSize={11} fill="currentColor" opacity={0.7}>
          {startLabel}
        </text>
        <text x={W - pad.r} y={H - 6} textAnchor="end" fontSize={11} fill="currentColor" opacity={0.7}>
          {endLabel}
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-base-content/75">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-1 w-5 rounded"
              style={{ background: s.color }}
            />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

function Disclosure({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 text-[12.5px] leading-relaxed text-base-content/70">{children}</p>
  );
}

function HistoryTool({ kb, rows, fetchedAt }: ToolContext) {
  const [log, setLog] = useState(true);
  const series = kb.historyTickers.map((k) => ({
    name: k,
    color: COLORS[k],
    values: rows.map((r) => (r[k] / rows[0][k]) * 100),
  }));
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className={`btn btn-sm ${log ? "btn-primary" : "btn-ghost"}`} onClick={() => setLog(true)}>
          对数轴
        </button>
        <button className={`btn btn-sm ${!log ? "btn-primary" : "btn-ghost"}`} onClick={() => setLog(false)}>
          线性轴
        </button>
        <span className="text-[13.5px] text-base-content/65">
          {kb.historyStartNote(rows[0].month)}
        </span>
      </div>
      <LineChart series={series} log={log} startLabel={rows[0]?.month} endLabel={rows.at(-1)?.month} />
      <div className="mt-4 overflow-x-auto">
        <table className="table table-sm w-full">
          <thead>
            <tr><th>标的</th><th>期末倍数</th><th>最大回撤（月线）</th></tr>
          </thead>
          <tbody>
            {series.map((s) => {
              const st = stats(s.values);
              return (
                <tr key={s.name}>
                  <td className="font-semibold">{s.name}</td>
                  <td>{fmt(st.multiple, 1)} 倍</td>
                  <td>{fmt(st.mdd * 100, 1)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Disclosure>
        口径：月末收盘价，拆股调整，未含股息；数据来源见页脚说明（更新于{" "}
        {fetchedAt.slice(0, 10)}）。月线会掩盖月内波动，真实最大回撤更深；{kb.historySampleNote}
      </Disclosure>
    </div>
  );
}

type StrategyResult = { name: string; color: string; values: number[] };

function runBacktest({ kb, rows }: ToolContext, startIdx: number, initial: number, weight: number): StrategyResult[] {
  const data = rows.slice(startIdx);
  const bh = (k: string) =>
    data.map((r) => (r[k] / data[0][k]) * initial);
  const rebalanced = (other: "CASH" | "BOND") => {
    let a = initial * weight;
    let b = initial * (1 - weight);
    const out = [initial];
    for (let i = 1; i < data.length; i++) {
      a *= data[i][kb.ticker] / data[i - 1][kb.ticker];
      if (other === "BOND") b *= data[i][kb.bondTicker] / data[i - 1][kb.bondTicker];
      if (i % 3 === 0) {
        const total = a + b;
        a = total * weight;
        b = total * (1 - weight);
      }
      out.push(a + b);
    }
    return out;
  };
  const trend = () => {
    let v = initial;
    const out = [initial];
    for (let i = 1; i < data.length; i++) {
      const win = rows.slice(Math.max(0, startIdx + i - 10), startIdx + i);
      const ma = win.reduce((s, r) => s + r[kb.underlyingTicker], 0) / win.length;
      if (data[i - 1][kb.underlyingTicker] > ma)
        v *= data[i][kb.ticker] / data[i - 1][kb.ticker];
      out.push(v);
    }
    return out;
  };
  const dca = () => {
    const monthly = initial / Math.max(data.length - 1, 1);
    let shares = 0;
    let invested = 0;
    const out = [0];
    for (let i = 1; i < data.length; i++) {
      shares += monthly / data[i][kb.ticker];
      invested += monthly;
      out.push(shares * data[i][kb.ticker]);
    }
    void invested;
    return out;
  };
  return [
    ...kb.historyTickers.map((k) => ({
      name: `${k} 买入持有`,
      color: COLORS[k],
      values: bh(k),
    })),
    { name: `${kb.ticker} ${Math.round(weight * 100)}% + 现金（季再平衡）`, color: "#9333ea", values: rebalanced("CASH") },
    { name: `${kb.ticker} ${Math.round(weight * 100)}% + ${kb.bondTicker}（季再平衡）`, color: COLORS[kb.bondTicker], values: rebalanced("BOND") },
    { name: `趋势过滤（${kb.underlyingTicker}>10月均线持有 ${kb.ticker}）`, color: "#d97706", values: trend() },
    { name: `${kb.ticker} 定投（等额分期投入）`, color: "#0891b2", values: dca() },
  ];
}

function BacktestTool(ctx: ToolContext) {
  const { kb, rows } = ctx;
  const years = useMemo(
    () => [...new Set(rows.map((r) => r.month.slice(0, 4)))],
    [rows],
  );
  const [startYear, setStartYear] = useState(years[0]);
  const [initial, setInitial] = useState(10000);
  const [weight, setWeight] = useState(0.5);
  const startIdx = Math.max(0, rows.findIndex((r) => r.month.startsWith(startYear)));
  const results = useMemo(
    () => runBacktest(ctx, startIdx, initial, weight),
    [ctx, startIdx, initial, weight],
  );
  const months = rows.length - startIdx;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <label className="form-control">
          <span className="label-text mb-1">起始年份</span>
          <select className="select select-bordered select-sm" value={startYear} onChange={(e) => setStartYear(e.target.value)}>
            {years.map((y) => <option key={y}>{y}</option>)}
          </select>
        </label>
        <label className="form-control">
          <span className="label-text mb-1">初始资金（美元）</span>
          <input type="number" className="input input-bordered input-sm w-32" value={initial} min={100} step={1000}
            onChange={(e) => setInitial(Math.max(100, Number(e.target.value) || 100))} />
        </label>
        <label className="form-control">
          <span className="label-text mb-1">再平衡中 {kb.ticker} 权重 {Math.round(weight * 100)}%</span>
          <input type="range" min={10} max={90} step={10} value={weight * 100}
            onChange={(e) => setWeight(Number(e.target.value) / 100)} className="range range-sm w-44" />
        </label>
      </div>
      <LineChart series={results} log startLabel={rows[startIdx]?.month} endLabel={rows.at(-1)?.month} />
      <div className="mt-4 overflow-x-auto">
        <table className="table table-sm w-full">
          <thead>
            <tr><th>策略</th><th>期末金额</th><th>年化</th><th>最大回撤</th></tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const st = stats(r.values.filter((v) => v > 0));
              const end = r.values.at(-1)!;
              const cagr = Math.pow(end / initial, 12 / Math.max(months - 1, 1)) - 1;
              return (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>${fmt(end, 0)}</td>
                  <td>{fmt(cagr * 100, 1)}%</td>
                  <td>{fmt(st.mdd * 100, 1)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Disclosure>
        口径：月末收盘价，未含股息、税费与滑点；现金收益按 0 计算；定投为把初始资金等额分月投入，期末金额与一次性投入不可直接按年化比较。{kb.backtestSampleNote}
      </Disclosure>
    </div>
  );
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function SimulatorTool({ kb }: ToolContext) {
  const [drift, setDrift] = useState(10);
  const [vol, setVol] = useState(20);
  const [years, setYears] = useState(5);
  const [seed, setSeed] = useState(42);
  const result = useMemo(() => {
    const paths = 300;
    const steps = years * 252;
    const rand = mulberry32(seed);
    const gauss = () => {
      const u = Math.max(rand(), 1e-9);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
    };
    const mu = drift / 100 / 252;
    const sigma = vol / 100 / Math.sqrt(252);
    const monthly: number[][] = [];
    const finals: number[] = [];
    let ruin = 0;
    for (let p = 0; p < paths; p++) {
      let v = 100;
      const path = [100];
      for (let s = 1; s <= steps; s++) {
        const r = mu + sigma * gauss();
        v *= Math.max(0, 1 + 3 * r);
        if (s % 21 === 0) path.push(v);
        if (v <= 0) break;
      }
      if (v < 10) ruin++;
      finals.push(v);
      monthly.push(path);
    }
    const len = Math.max(...monthly.map((p) => p.length));
    const pct = (q: number) =>
      Array.from({ length: len }, (_, i) => {
        const col = monthly.map((p) => p[Math.min(i, p.length - 1)]).sort((a, b) => a - b);
        return col[Math.floor(q * (col.length - 1))];
      });
    finals.sort((a, b) => a - b);
    return {
      bands: [
        { name: "90 分位", color: "#16a34a", values: pct(0.9) },
        { name: "中位数", color: COLORS[kb.ticker], values: pct(0.5) },
        { name: "10 分位", color: "#9333ea", values: pct(0.1) },
      ],
      median: finals[Math.floor(finals.length / 2)],
      p10: finals[Math.floor(finals.length * 0.1)],
      p90: finals[Math.floor(finals.length * 0.9)],
      ruinPct: (ruin / paths) * 100,
    };
  }, [drift, vol, years, seed]);
  return (
    <div>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(
          [
            ["指数年化漂移 %", drift, setDrift, -10, 30, 1],
            ["指数年化波动率 %", vol, setVol, 5, 60, 1],
            ["年限", years, setYears, 1, 15, 1],
          ] as const
        ).map(([label, value, setter, min, max, step]) => (
          <label key={label} className="form-control">
            <span className="label-text mb-1">{label}：{value}</span>
            <input type="range" min={min} max={max} step={step} value={value}
              onChange={(e) => setter(Number(e.target.value))} className="range range-sm" />
          </label>
        ))}
        <button className="btn btn-sm self-end" onClick={() => setSeed((s) => s + 1)}>
          换一组随机路径
        </button>
      </div>
      <LineChart series={result.bands} log />
      <p className="mt-3 text-[14.5px] leading-relaxed">
        起点 100，{years} 年后：10 分位 {fmt(result.p10)}、中位数 {fmt(result.median)}、90
        分位 {fmt(result.p90)}；跌至 10 以下的路径占 {fmt(result.ruinPct)}%。
      </p>
      <Disclosure>
        模型：{kb.indexName}日收益服从正态分布，{kb.ticker} 每日恰好 3 倍，未计费用、融资成本、跟踪误差与跳空；真实收益分布有厚尾，结果仅用于理解波动衰减与路径分布，不是预测。
      </Disclosure>
    </div>
  );
}

function StressTool({ kb }: ToolContext) {
  const [amount, setAmount] = useState(10000);
  const scenarios = [10, 20, 30, 40, 50];
  return (
    <div>
      <label className="form-control mb-4 max-w-xs">
        <span className="label-text mb-1">{kb.ticker} 持仓金额（美元）</span>
        <input type="number" className="input input-bordered input-sm" value={amount} min={0} step={1000}
          onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} />
      </label>
      <div className="overflow-x-auto">
        <table className="table table-sm w-full">
          <thead>
            <tr>
              <th>指数累计跌幅（多日）</th>
              <th>若为单日完成（理想 3 倍）</th>
              <th>剩余金额（单日口径）</th>
              <th>回到原点所需涨幅</th>
            </tr>
          </thead>
          <tbody>
            {scenarios.map((d) => {
              const fundDrop = Math.min(3 * d, 99.9);
              const remain = amount * (1 - fundDrop / 100);
              const recover = (amount / Math.max(remain, 1) - 1) * 100;
              return (
                <tr key={d}>
                  <td>-{d}%</td>
                  <td>-{fmt(fundDrop, 0)}%</td>
                  <td>${fmt(remain, 0)}</td>
                  <td>+{fmt(recover, 0)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Disclosure>
        说明：单日口径只是极端情形的近似。多日下跌中，每日重置会使实际结果偏离「指数跌幅×3」：单边下跌时衰减相对较小，震荡下跌时额外损耗更大。{kb.stressHistoryNote}
      </Disclosure>
    </div>
  );
}

const TABS = [
  { id: "history", label: "历史走势" },
  { id: "backtest", label: "策略回测" },
  { id: "simulator", label: "模拟器" },
  { id: "stress", label: "压力测试" },
] as const;

export default function ToolsPanel({
  project = "tqqq",
  defaultTab = "history",
}: {
  project?: LeveragedKbId;
  defaultTab?: (typeof TABS)[number]["id"];
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(defaultTab);
  const priceFile = PRICE_FILES[project];
  const ctx: ToolContext = useMemo(() => {
    const kb = KNOWLEDGE_BASES[project];
    // 数据文件可能包含标的上市前的月份（值为 null，如 prices-upro.json
    // 自 1993 年起），工具只使用四标的齐全的共同历史区间。
    const required = [...kb.historyTickers, kb.bondTicker];
    const rows = priceFile.rows.filter((r) =>
      required.every((k) => typeof r[k] === "number" && (r[k] as number) > 0),
    ) as Row[];
    return { kb, rows, fetchedAt: priceFile.fetchedAt };
  }, [project, priceFile]);
  const isPlaceholder = priceFile.source.includes("PLACEHOLDER");
  return (
    <div className="card-quiet p-5">
      <div role="tablist" className="tabs tabs-boxed mb-4 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? "tab-active" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {isPlaceholder && (
        <div role="alert" className="risk-note mb-4">
          占位测试数据：当前历史月线为前端自测占位数值，不是 {ctx.kb.ticker}/
          {ctx.kb.midTicker}/{ctx.kb.underlyingTicker}/{ctx.kb.bondTicker}{" "}
          真实行情，待真实数据文件替换后此提示自动消失。
        </div>
      )}
      {tab === "history" && <HistoryTool {...ctx} />}
      {tab === "backtest" && <BacktestTool {...ctx} />}
      {tab === "simulator" && <SimulatorTool {...ctx} />}
      {tab === "stress" && <StressTool {...ctx} />}
    </div>
  );
}
