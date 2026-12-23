import type { APIRoute } from "astro";

export const prerender = false;

// 价格接口：GET /api/quote?symbols=TQQQ,QQQ,QLD（UPRO：UPRO,SPY,SSO；SOXL：SOXL,SOXX,USD；期权：VIX）
// - 服务端内存缓存 5 分钟（按 symbols 组合缓存，另有 Cache-Control 供边缘缓存），同 IP 每分钟最多 30 次
// - 数据源：优先 Finnhub（需 Workers Secret: QUOTE_API_KEY），否则 Yahoo Finance chart 接口
// - 失败时返回 502，前端降级显示静态快照
// 密钥注入：npx wrangler secret put QUOTE_API_KEY（不要写进仓库）

const ALLOWED = new Set(["TQQQ", "QQQ", "QLD", "UPRO", "SPY", "SSO", "SOXL", "SOXX", "USD", "VIX"]);
const CACHE_SECONDS = 300;
const hits = new Map<string, { count: number; reset: number }>();
const memoryCache = new Map<string, { at: number; body: string }>();

type Quote = {
  symbol: string;
  price: number | null;
  changePct: number | null;
  marketTime: string | null;
};

async function fromFinnhub(symbols: string[], key: string): Promise<Quote[]> {
  return Promise.all(
    symbols.map(async (symbol) => {
      const res = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${key}`,
        { signal: AbortSignal.timeout(5000) },
      );
      if (!res.ok) throw new Error(`finnhub ${symbol}: ${res.status}`);
      const d = (await res.json()) as { c: number; dp: number; t: number };
      return {
        symbol,
        price: d.c || null,
        changePct: d.dp ?? null,
        marketTime: d.t ? new Date(d.t * 1000).toISOString() : null,
      };
    }),
  );
}

async function fromYahoo(symbols: string[]): Promise<Quote[]> {
  return Promise.all(
    symbols.map(async (symbol) => {
      const res = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol === "VIX" ? "^VIX" : symbol)}?range=1d&interval=1m`,
        { headers: { "user-agent": "Mozilla/5.0", accept: "application/json" }, signal: AbortSignal.timeout(5000) },
      );
      if (!res.ok) throw new Error(`yahoo ${symbol}: ${res.status}`);
      const data = (await res.json()) as {
        chart: { result: { meta: Record<string, number> }[] };
      };
      const meta = data.chart.result[0].meta;
      const price = meta.regularMarketPrice ?? null;
      const prev = meta.chartPreviousClose ?? meta.previousClose ?? null;
      return {
        symbol,
        price,
        changePct:
          price != null && prev ? ((price - prev) / prev) * 100 : null,
        marketTime: meta.regularMarketTime
          ? new Date(meta.regularMarketTime * 1000).toISOString()
          : null,
      };
    }),
  );
}

export const GET: APIRoute = async ({ url, request, locals }) => {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const now = Date.now();
  if (hits.size > 10000) {
    for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  }
  const bucket = hits.get(ip);
  if (!bucket || bucket.reset < now) {
    hits.set(ip, { count: 1, reset: now + 60_000 });
  } else if (++bucket.count > 30) {
    return new Response(JSON.stringify({ error: "rate limited" }), {
      status: 429,
      headers: { "content-type": "application/json", "retry-after": "60", "cache-control": "no-store" },
    });
  }

  const symbols = (url.searchParams.get("symbols") ?? "TQQQ,QQQ,QLD")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => ALLOWED.has(s));
  const uniqueSymbols = [...new Set(symbols)].slice(0, 3);
  if (uniqueSymbols.length === 0) {
    return new Response(JSON.stringify({ error: "no valid symbols" }), {
      status: 400,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }

  const cacheKey = uniqueSymbols.join(",");
  const cached = memoryCache.get(cacheKey);
  if (cached && now - cached.at < CACHE_SECONDS * 1000) {
    return new Response(cached.body, {
      headers: {
        "content-type": "application/json",
        "cache-control": `public, max-age=${CACHE_SECONDS}`,
        "x-cache": "memory",
      },
    });
  }

  try {
    const env = (locals as { runtime?: { env?: Record<string, string> } })
      ?.runtime?.env;
    const key = env?.QUOTE_API_KEY;
    const quotes = key
      ? await Promise.all(
          uniqueSymbols.map(async (symbol) =>
            symbol === "VIX"
              ? (await fromYahoo([symbol]))[0]
              : (await fromFinnhub([symbol], key))[0],
          ),
        )
      : await fromYahoo(uniqueSymbols);
    const body = JSON.stringify({
      source: key ? "Finnhub" : "Yahoo Finance",
      fetchedAt: new Date().toISOString(),
      note: "行情快照，可能延迟，非实时逐笔",
      quotes,
    });
    memoryCache.set(cacheKey, { at: now, body });
    return new Response(body, {
      headers: {
        "content-type": "application/json",
        "cache-control": `public, max-age=${CACHE_SECONDS}`,
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: "quote unavailable" }),
      { status: 502, headers: { "content-type": "application/json" } },
    );
  }
};
