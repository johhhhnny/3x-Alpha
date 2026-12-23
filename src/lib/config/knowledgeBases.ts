// 知识库（专题）注册表：TQQQ / UPRO / SOXL / 期权共用同一套页面组件，
// 差异（标的、对照标的、数据文件、文案口径）全部收敛到这里。
// 纯数据模块，不 import astro:content，React 工具组件也可直接引用。

export type KnowledgeBaseId = "tqqq" | "upro" | "soxl" | "options";

/** 有单一标的价格卡与历史数据文件的杠杆 ETF 知识库 */
export type LeveragedKbId = Exclude<KnowledgeBaseId, "options">;

export interface KnowledgeBaseConfig {
  id: KnowledgeBaseId;
  /** 展示名，如「TQQQ 知识库」 */
  name: string;
  /** 主标的（3 倍杠杆 ETF） */
  ticker: string;
  /** 2 倍对照标的 */
  midTicker: string;
  /** 1 倍底层对照标的 */
  underlyingTicker: string;
  /** 再平衡中的债券对照标的 */
  bondTicker: string;
  /** 跟踪指数名 */
  indexName: string;
  /** 价格卡展示顺序（主标的在前） */
  priceSymbols: string[];
  /** 价格接口不可用时静态快照的叙述顺序 */
  snapshotSymbols: string[];
  /** 历史走势 / 回测买入持有的展示顺序（1x → 2x → 3x） */
  historyTickers: string[];
  /** 其他知识库（概览页互链） */
  siblings: KnowledgeBaseId[];
  /** 历史走势共同起点说明，入参为数据首月 "YYYY-MM" */
  historyStartNote: (startMonth: string) => string;
  /** 历史走势口径披露中的样本说明 */
  historySampleNote: string;
  /** 回测口径披露中的样本说明 */
  backtestSampleNote: string;
  /** 压力测试披露中的历史回撤说明 */
  stressHistoryNote: string;
  /** 工具页 meta description */
  toolsDescription: string;
  /** 参考文献页 meta description */
  referencesDescription: string;
}

export const KNOWLEDGE_BASES: Record<KnowledgeBaseId, KnowledgeBaseConfig> = {
  tqqq: {
    id: "tqqq",
    name: "TQQQ 知识库",
    ticker: "TQQQ",
    midTicker: "QLD",
    underlyingTicker: "QQQ",
    bondTicker: "TLT",
    indexName: "纳斯达克100指数",
    priceSymbols: ["TQQQ", "QQQ", "QLD"],
    snapshotSymbols: ["TQQQ", "QLD", "QQQ"],
    historyTickers: ["QQQ", "QLD", "TQQQ"],
    siblings: ["upro", "soxl", "options"],
    historyStartNote: (startMonth) =>
      `共同起点 ${startMonth} = 100（QLD 成立于 2006-06-19，TQQQ 成立于 2010-02-09，共同价格历史自 2010-02-11；月线首点为 2010 年 2 月月末）`,
    historySampleNote:
      "样本自 2010 年起以牛市为主，不含 2000 年与 2008 年熊市，历史倍数不预示未来表现。",
    backtestSampleNote:
      "样本自 2010 年起以牛市为主，不含 2000/2008 熊市；滚动窗口高度重叠，任何「胜率」都不是独立样本概率。回测不预示未来表现。",
    stressHistoryNote:
      "2010 年以来月线样本中 TQQQ 最大回撤约 -79%（月内更深）。请先确认自己能承受的回撤，再决定仓位。",
    toolsDescription:
      "QQQ/QLD/TQQQ 历史走势、策略回测、多路径模拟与压力测试，附完整口径披露。",
    referencesDescription:
      "TQQQ 知识库全部参考文献与原文链接，包括招股说明书、监管警示、指数方法与学术研究。",
  },
  upro: {
    id: "upro",
    name: "UPRO 知识库",
    ticker: "UPRO",
    midTicker: "SSO",
    underlyingTicker: "SPY",
    bondTicker: "TMF",
    indexName: "标普 500 指数",
    priceSymbols: ["UPRO", "SPY", "SSO"],
    snapshotSymbols: ["UPRO", "SSO", "SPY"],
    historyTickers: ["SPY", "SSO", "UPRO"],
    siblings: ["tqqq", "soxl", "options"],
    historyStartNote: (startMonth) =>
      `共同起点 ${startMonth} = 100（SSO 成立于 2006-06-21，UPRO 成立于 2009-06-23、首个交易日 2009-06-25，共同价格历史自 2009 年 6 月起；月线首点为 2009 年 6 月月末）`,
    historySampleNote:
      "样本自 UPRO 成立（2009 年 6 月）起，包含 2020 年新冠暴跌与 2022 年熊市，但不含 2000 年互联网泡沫破裂与 2008 年金融危机的完整过程，历史倍数不预示未来表现。",
    backtestSampleNote:
      "样本自 UPRO 成立（2009 年 6 月）起，不含 2000/2008 熊市的完整过程；滚动窗口高度重叠，任何「胜率」都不是独立样本概率。回测不预示未来表现。",
    stressHistoryNote:
      "标普 500 历史上曾出现深度熊市，3 倍杠杆下回撤会被显著放大（具体历史回撤见知识库文章与历史走势工具）。请先确认自己能承受的回撤，再决定仓位。",
    toolsDescription:
      "SPY/SSO/UPRO 历史走势、策略回测、多路径模拟与压力测试，附完整口径披露。",
    referencesDescription:
      "UPRO 知识库全部参考文献与原文链接，包括招股说明书、监管警示、指数方法与学术研究。",
  },
  soxl: {
    id: "soxl",
    name: "SOXL 知识库",
    ticker: "SOXL",
    midTicker: "USD",
    underlyingTicker: "SOXX",
    bondTicker: "TLT",
    indexName: "NYSE半导体指数",
    priceSymbols: ["SOXL", "SOXX", "USD"],
    snapshotSymbols: ["SOXL", "USD", "SOXX"],
    historyTickers: ["SOXX", "USD", "SOXL"],
    siblings: ["tqqq", "upro", "options"],
    historyStartNote: (startMonth) =>
      `共同起点 ${startMonth} = 100（USD 成立于 2007 年初，SOXL 成立于 2010-03-11，共同价格历史自 2010 年 3 月起；月线首点为 2010 年 3 月月末）`,
    historySampleNote:
      "样本自 SOXL 成立（2010 年 3 月）起，覆盖半导体长牛与 AI 周期，包含 2018 年四季度、2020 年疫情暴跌与 2022 年行业熊市，但不含 2000 年互联网泡沫破裂；行业样本的极端倍数与回撤都不预示未来表现。",
    backtestSampleNote:
      "样本自 SOXL 成立（2010 年 3 月）起，以半导体长牛为主；滚动窗口高度重叠，任何「胜率」都不是独立样本概率。回测不预示未来表现。",
    stressHistoryNote:
      "SOXL 在 2021 年底至 2022 年的行业熊市中日线最大回撤约 -91%（月线约 -87%）。这是三个知识库中回撤最深的标的，请先确认自己能承受的回撤，再决定仓位。",
    toolsDescription:
      "SOXX/USD/SOXL 历史走势、策略回测、多路径模拟与压力测试，附完整口径披露。",
    referencesDescription:
      "SOXL 知识库全部参考文献与原文链接，包括招股说明书、监管警示、指数方法与学术研究。",
  },
  options: {
    id: "options",
    name: "期权知识库",
    // 期权无单一标的：以下标的字段仅为满足共享类型，概览页改走损益图工具 + VIX 卡，
    // 不渲染 PriceCard / ToolsPanel。
    ticker: "期权",
    midTicker: "VIX",
    underlyingTicker: "SPX",
    bondTicker: "TLT",
    indexName: "标普 500 指数期权",
    priceSymbols: ["VIX"],
    snapshotSymbols: ["VIX"],
    historyTickers: [],
    siblings: ["tqqq", "upro", "soxl"],
    historyStartNote: () => "",
    historySampleNote: "",
    backtestSampleNote: "",
    stressHistoryNote: "",
    toolsDescription:
      "期权到期损益图工具：备兑开仓、现金担保卖沽、垂直价差、铁鹰、跨式与保护性看跌，调整行权价与权利金即时计算最大收益、最大亏损与盈亏平衡。",
    referencesDescription:
      "期权知识库全部参考文献与原文链接，包括 OCC、CBOE、FINRA 与 SEC 的投资者教育资料。",
  },
};
