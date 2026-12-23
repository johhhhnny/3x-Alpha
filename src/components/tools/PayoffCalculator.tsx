import { useMemo, useState } from "react";
import {
  MULTIPLIER,
  STRATEGY_TEMPLATES,
  payoffPerShare,
  summarizePayoff,
  type Leg,
} from "@/lib/options/payoff";

// 期权到期损益图工具：选策略模板，调行权价/权利金，纯前端计算。
// 画的是「持有到到期」的损益，不含到期前的时间价值、波动率变化与交易成本。

const W = 720;
const H = 320;
const PAD = { l: 56, r: 16, t: 16, b: 36 };

function fmtMoney(v: number | null, unbounded: string): string {
  if (v === null) return unbounded;
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(v)).toLocaleString("en-US")}`;
}

export default function PayoffCalculator() {
  const [templateId, setTemplateId] = useState(STRATEGY_TEMPLATES[0].id);
  const [legs, setLegs] = useState<Leg[]>(STRATEGY_TEMPLATES[0].legs);

  const template = STRATEGY_TEMPLATES.find((t) => t.id === templateId)!;

  const selectTemplate = (id: string) => {
    const t = STRATEGY_TEMPLATES.find((x) => x.id === id)!;
    setTemplateId(id);
    setLegs(t.legs.map((l) => ({ ...l })));
  };

  const updateLeg = (i: number, field: "strike" | "premium", raw: string) => {
    const v = Number(raw);
    setLegs((prev) =>
      prev.map((l, j) =>
        j === i ? { ...l, [field]: Number.isFinite(v) && v >= 0 ? v : 0 } : l,
      ),
    );
  };

  const summary = useMemo(() => summarizePayoff(legs), [legs]);

  const { path, zeroY, xTicks, yTicks, breakevenXs } = useMemo(() => {
    const strikes = legs.map((l) => l.strike);
    const lo = Math.max(0, Math.min(...strikes) * 0.6);
    const hi = Math.max(...strikes) * 1.4;
    const N = 160;
    const pts: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const s = lo + ((hi - lo) * i) / N;
      pts.push([s, payoffPerShare(legs, s) * MULTIPLIER]);
    }
    let yMin = Math.min(...pts.map((p) => p[1]), 0);
    let yMax = Math.max(...pts.map((p) => p[1]), 0);
    const padY = Math.max((yMax - yMin) * 0.12, 50);
    yMin -= padY;
    yMax += padY;
    const x = (s: number) => PAD.l + ((s - lo) / (hi - lo)) * (W - PAD.l - PAD.r);
    const y = (v: number) => PAD.t + ((yMax - v) / (yMax - yMin)) * (H - PAD.t - PAD.b);
    const path = pts
      .map(([s, v], i) => `${i === 0 ? "M" : "L"}${x(s).toFixed(1)},${y(v).toFixed(1)}`)
      .join(" ");
    const xTicks = Array.from({ length: 6 }, (_, i) => {
      const s = lo + ((hi - lo) * i) / 5;
      return { x: x(s), label: `$${Math.round(s)}` };
    });
    const yTicks = Array.from({ length: 5 }, (_, i) => {
      const v = yMin + ((yMax - yMin) * i) / 4;
      return { y: y(v), label: `$${Math.round(v).toLocaleString("en-US")}` };
    });
    const breakevenXs = summary.breakevens
      .filter((b) => b >= lo && b <= hi)
      .map((b) => ({ x: x(b), label: b.toFixed(1) }));
    return { path, zeroY: y(0), xTicks, yTicks, breakevenXs };
  }, [legs, summary]);

  return (
    <div className="card-quiet p-5">
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h3 className="text-[16px] font-bold">到期损益图工具</h3>
        <span className="badge badge-ghost badge-sm">纯前端计算</span>
      </div>
      <p className="mb-4 text-[13.5px] leading-relaxed text-base-content/70">
        选一个策略模板，调整行权价与权利金，看持有到到期时的损益曲线。默认标的现价约
        $100；金额按 1 张合约（100 股）计。不含到期前的时间价值与隐含波动率变化、交易成本与税费。
      </p>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="策略模板">
        {STRATEGY_TEMPLATES.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === templateId}
            onClick={() => selectTemplate(t.id)}
            className={`rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-colors ${
              t.id === templateId
                ? "border-primary bg-primary/10 text-primary"
                : "border-base-300 text-base-content/75 hover:border-primary hover:text-primary"
            }`}
          >
            {t.name}
          </button>
        ))}
      </div>
      <p className="mb-4 text-[14px] leading-relaxed text-base-content/80">{template.note}</p>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="min-w-0">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full"
            role="img"
            aria-label={`${template.name}到期损益曲线`}
          >
            {yTicks.map((t, i) => (
              <g key={i}>
                <line
                  x1={PAD.l}
                  x2={W - PAD.r}
                  y1={t.y}
                  y2={t.y}
                  className="stroke-base-300/60"
                  strokeWidth="1"
                />
                <text
                  x={PAD.l - 6}
                  y={t.y + 4}
                  textAnchor="end"
                  fontSize="11"
                  className="fill-base-content/60"
                >
                  {t.label}
                </text>
              </g>
            ))}
            <line
              x1={PAD.l}
              x2={W - PAD.r}
              y1={zeroY}
              y2={zeroY}
              className="stroke-base-content/40"
              strokeWidth="1"
            />
            {breakevenXs.map((b, i) => (
              <g key={i}>
                <line
                  x1={b.x}
                  x2={b.x}
                  y1={PAD.t}
                  y2={H - PAD.b}
                  className="stroke-warning/70"
                  strokeDasharray="4 3"
                  strokeWidth="1"
                />
                <text
                  x={b.x}
                  y={H - PAD.b + 14}
                  textAnchor="middle"
                  fontSize="11"
                  className="fill-base-content/70"
                >
                  平衡 {b.label}
                </text>
              </g>
            ))}
            <path d={path} fill="none" className="stroke-primary" strokeWidth="2.5" />
            {xTicks.map((t, i) => (
              <text
                key={i}
                x={t.x}
                y={H - 6}
                textAnchor="middle"
                fontSize="11"
                className="fill-base-content/60"
              >
                {t.label}
              </text>
            ))}
          </svg>
          <p className="mt-1 text-center text-[12.5px] text-base-content/60">
            横轴：到期时标的价格 · 纵轴：整仓损益（美元）
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center lg:grid-cols-1 lg:text-left">
            <div>
              <p className="text-[12.5px] text-base-content/65">最大收益</p>
              <p className="text-[17px] font-bold text-success">
                {fmtMoney(summary.maxProfit, "无上限")}
              </p>
            </div>
            <div>
              <p className="text-[12.5px] text-base-content/65">最大亏损</p>
              <p className="text-[17px] font-bold text-error">
                {fmtMoney(summary.maxLoss, "无下限")}
              </p>
            </div>
            <div>
              <p className="text-[12.5px] text-base-content/65">盈亏平衡</p>
              <p className="text-[17px] font-bold">
                {summary.breakevens.length
                  ? summary.breakevens.map((b) => `$${b.toFixed(1)}`).join(" / ")
                  : "—"}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {legs.map((leg, i) => (
              <div key={i} className="rounded-lg border border-base-300/80 p-3">
                <p className="mb-2 text-[13.5px] font-semibold">{leg.label}</p>
                <label className="mb-1.5 flex items-center justify-between gap-2 text-[13px] text-base-content/75">
                  {leg.kind === "stock" ? "成本价" : "行权价"}
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={leg.strike}
                    onChange={(e) => updateLeg(i, "strike", e.target.value)}
                    className="input input-bordered input-sm w-24 text-right tabular-nums"
                  />
                </label>
                {leg.kind !== "stock" && (
                  <label className="flex items-center justify-between gap-2 text-[13px] text-base-content/75">
                    权利金（每股）
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={leg.premium}
                      onChange={(e) => updateLeg(i, "premium", e.target.value)}
                      className="input input-bordered input-sm w-24 text-right tabular-nums"
                    />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
