# 3x-alpha

美股投资、定投大盘、杠杆 ETF 及其交易策略的中文静态站点。首个专题是 TQQQ 知识库（32 篇 + 历史走势 / 策略回测 / 模拟器 / 压力测试），另有七个栏目共 21 篇文章（定投大盘、杠杆 ETF、交易策略、风险管理、期权策略、价值投资、财富智慧/Naval 系列 5 篇），全站 76 页。

技术栈：Astro 5 + MDX 内容集合 + React（仅工具页）+ Tailwind CSS / DaisyUI + Pagefind 全文搜索 + RSS / Sitemap，部署于 Cloudflare Workers（静态资源 + 价格接口同域）。底座源自 [Marsbrief](https://github.com/johhhhnny/Marsbrief)（MIT，见 `LICENSE.md`），内容与品牌已全部替换。

仓库：https://github.com/johhhhnny/3x-Alpha

## 本地开发

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # 生产构建到 dist/
npm run preview    # 本地预览构建产物
npx wrangler dev   # 以 Workers 形态本地运行（含 /api/quote）
```

包管理器统一用 npm（`package-lock.json`）。

## 内容结构

```
src/content/
  projects/    专题（如 tqqq.json）
  docs/tqqq/   知识库文章（MDX，frontmatter 含分类/顺序/难度/代码/三日期/参考文献）
  articles/    一般文章（复盘、观点、更新日志）
  categories/  投资主题分类（定投大盘、杠杆 ETF、交易策略、风险管理、期权策略、价值投资、财富智慧）
  tags/ authors/ views/
src/data/prices.json   历史月线数据（静态发布）
src/components/tools/  价格卡与四工具（React islands）
src/pages/api/quote.ts 价格接口（Workers 端点）
scripts/update-prices.mjs  历史数据更新脚本
```

新增知识库文章：在 `src/content/docs/tqqq/` 加一个 MDX，frontmatter 字段参照现有文章（`order` 决定目录顺序，正文用 `[n]` 标注行内引用，参考文献写在 frontmatter，页面自动渲染文末列表）。

## 数据

- 历史走势/回测数据：`npm run update-prices` 重新生成 `src/data/prices.json`（QQQ/QLD/TQQQ/TLT 月末收盘，拆股调整、未含股息，共同起点 2010-02）。当前脚本数据源为 Yahoo Finance chart 接口；**公开运营前请确认数据源授权与条款**，必要时替换 `fetchMonthly` 为有授权的数据源。建议每月更新一次并提交 Git。
- 当前价格：`/api/quote?symbols=TQQQ,QQQ,QLD`，服务端缓存 5 分钟、同 IP 每分钟限流 30 次、失败返回 502 由前端降级显示静态快照。默认数据源 Yahoo Finance；如使用 Finnhub，把密钥放 Workers Secret（不要写进仓库）：

```bash
npx wrangler secret put QUOTE_API_KEY
```

## 部署到 Cloudflare Workers

1. 正式域名已配置为 `https://3x-alpha.com`（`src/lib/config/index.ts` 的 `SITE.url` 与 `public/robots.txt` 的 Sitemap 行）；如更换域名，两处同步改。
2. 登录并部署：

```bash
npx wrangler login
npm run build
npx wrangler deploy
```

3. 在 Cloudflare 控制台为该 Worker 绑定自定义域名（Workers → 3x-alpha → Settings → Domains & Routes），并配置 www → 主域名的重定向规则。
4. 可选：开启 Cloudflare Web Analytics（无 cookie）。
5. 评论第一版未启用；如需 Giscus，另行配置 GitHub Discussions 并注意审核精力。

也可以把仓库接到 Cloudflare Workers Builds / GitHub Actions 实现推送自动部署（构建命令 `npm run build`，部署命令 `npx wrangler deploy`）。

## 内容维护与季度复核清单

每季度检查一次：

- [ ] TQQQ 费率与减免安排（当前减免后 0.78%，减免至 2027-09-30，以最新招股说明书为准）
- [ ] Nasdaq-100 指数方法与成分集中度变化
- [ ] 全部参考文献链接可达性（`grep -rh "url:" src/content/docs`）
- [ ] 历史数据更新（`npm run update-prices`）并核对工具统计
- [ ] 价格接口数据源状态与限额
- [ ] 更新文章的 `reviewedAt`（最后复核日期）

## 编辑规范

- 先讲原理，再讲证据，最后才谈策略；不做收益承诺，不提供个性化投资建议。
- 回测披露：数据区间、频率、是否含股息/费用/税费/滑点、样本局限、非未来预测。
- 关键数字行内引用 `[n]`，文末参考文献带原文链接。
