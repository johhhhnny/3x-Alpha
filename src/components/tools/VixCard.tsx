import { useEffect, useState } from "react";

// VIX 说明卡：尝试经 /api/quote 取 ^VIX 快照，失败时只显示静态说明（不编造数字）。

type Quote = {
  symbol: string;
  price: number | null;
  changePct: number | null;
  marketTime: string | null;
};

export default function VixCard() {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/quote?symbols=VIX");
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        const q = (data.quotes as Quote[]).find((x) => x.symbol === "VIX");
        if (!q || q.price == null) throw new Error("no vix");
        setQuote(q);
      } catch {
        setFailed(true);
      }
    })();
  }, []);

  return (
    <div className="card-quiet p-5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="text-[16px] font-bold">VIX 波动率指数</h3>
        {quote ? (
          <p className="tabular-nums">
            <span className="text-[22px] font-bold">{quote.price!.toFixed(2)}</span>
            {quote.changePct != null && (
              <span
                className={`ml-2 text-[14px] font-medium ${
                  quote.changePct >= 0 ? "text-error" : "text-success"
                }`}
              >
                {quote.changePct >= 0 ? "+" : ""}
                {quote.changePct.toFixed(2)}%
              </span>
            )}
            <span className="ml-2 text-[12.5px] text-base-content/60">
              行情快照，可能延迟
            </span>
          </p>
        ) : (
          <p className="text-[13.5px] text-base-content/65">
            {failed ? "行情暂不可用，以下为静态说明。" : "正在获取行情快照…"}
          </p>
        )}
      </div>
      <p className="mt-2 max-w-3xl text-[14px] leading-[1.8] text-base-content/80">
        VIX 由标普500指数期权价格反推，粗略表示市场对未来约 30 天年化波动率的定价：20
        大致对应未来一个月约 ±5.8% 的预期波动（20% ÷ √12）。它通常在股市急跌时飙升、平静时回落，但这只是相关性，不是预测工具；VIX
        本身不能直接买卖，相关期货与 ETP 有显著的期限结构损耗。原理与误区见
        <a href="/options/vix-explained/" className="text-primary hover:underline">
          《VIX 是什么》
        </a>
        。
      </p>
    </div>
  );
}
