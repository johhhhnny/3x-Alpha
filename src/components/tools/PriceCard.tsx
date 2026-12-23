import { useEffect, useState } from "react";
import priceData from "@/data/prices.json";
import uproPriceData from "@/data/prices-upro.json";
import soxlPriceData from "@/data/prices-soxl.json";
import {
  KNOWLEDGE_BASES,
  type LeveragedKbId,
} from "@/lib/config/knowledgeBases";

type Quote = {
  symbol: string;
  price: number | null;
  changePct: number | null;
  marketTime: string | null;
};

type PriceFile = {
  source: string;
  rows: Record<string, number | string>[];
};

// 数据文件约定：prices.json 字段 QQQ/QLD/TQQQ/TLT，
// prices-upro.json 字段 SPY/SSO/UPRO/TMF，prices-soxl.json 字段 SOXX/USD/SOXL/TLT，其余结构相同。
const PRICE_FILES: Record<LeveragedKbId, PriceFile> = {
  tqqq: priceData as PriceFile,
  upro: uproPriceData as PriceFile,
  soxl: soxlPriceData as PriceFile,
};

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("zh-CN", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + "（美东）"
  );
}

export default function PriceCard({
  project = "tqqq",
}: {
  project?: LeveragedKbId;
}) {
  const kb = KNOWLEDGE_BASES[project];
  const symbols = kb.priceSymbols;
  const priceFile = PRICE_FILES[project];
  const lastRow = priceFile.rows.at(-1);
  const isPlaceholder = priceFile.source.includes("PLACEHOLDER");
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [meta, setMeta] = useState<{ source: string; fetchedAt: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`/api/quote?symbols=${symbols.join(",")}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setQuotes(data.quotes);
      setMeta({ source: data.source, fetchedAt: data.fetchedAt });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="card-quiet p-5">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-[16px] font-bold">当前价格（快照）</h2>
        <button className="btn btn-ghost btn-xs" onClick={load}>
          刷新
        </button>
        <span className="text-xs text-base-content/70">
          {meta
            ? `来源 ${meta.source} · 抓取于 ${fmtTime(meta.fetchedAt)} · 可能延迟，非实时逐笔`
            : "行情快照，可能延迟，非实时逐笔"}
        </span>
      </div>
      {quotes ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {quotes.map((q) => (
            <div key={q.symbol} className="rounded-[10px] border border-base-300/70 bg-base-200/60 p-3.5">
              <div className="text-sm font-semibold">{q.symbol}</div>
              <div className="mt-0.5 text-[22px] font-bold tabular-nums">
                {q.price != null ? `$${q.price.toFixed(2)}` : "—"}
              </div>
              <div
                className={
                  q.changePct == null
                    ? "text-sm"
                    : q.changePct >= 0
                      ? "text-sm font-medium tabular-nums text-success"
                      : "text-sm font-medium tabular-nums text-error"
                }
              >
                {q.changePct != null
                  ? `${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%`
                  : "涨跌 —"}
              </div>
              <div className="mt-1 text-xs text-base-content/70">
                行情时间 {fmtTime(q.marketTime)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-sm leading-relaxed text-base-content/80">
          {failed ? (
            <>
              价格接口暂不可用（本地开发或数据源故障时会出现此提示）。静态数据中最近月末收盘（
              {String(lastRow?.month)}）：
              {kb.snapshotSymbols
                .map((sym) => `${sym} $${Number(lastRow?.[sym]).toFixed(2)}`)
                .join("、")}
              {isPlaceholder
                ? "（占位测试数据，非真实行情，待真实数据文件替换）"
                : ""}
              。部署到 Cloudflare 后由 <code>/api/quote</code> 提供快照。
            </>
          ) : (
            "正在加载价格快照…"
          )}
        </div>
      )}
    </div>
  );
}
