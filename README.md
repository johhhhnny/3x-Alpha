# 3x-Alpha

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

## 本地后台（Keystatic）

`npm run dev` 后打开 http://localhost:4321/keystatic ，可用表单编辑栏目文章、四个知识库（TQQQ/UPRO/SOXL/期权）以及分类/标签/作者/项目/页面文案。配置在根目录 `keystatic.config.ts`，storage 为 local：保存直接写回本仓库的 MDX/JSON 文件，不接 GitHub 云端。

- **仅本地可用**：后台集成只在 `astro dev` 时注册（见 `astro.config.mjs` 的 `isDev`），`npm run build` 的产物不含 `/keystatic` 路由或其 API，部署到 Cloudflare 后线上没有后台。
- **发文流程**：后台新建/编辑 → 保存（写本地文件）→ `git diff` 检查 → `npm run build` 验证 → 手动 `git add` / `commit` / `push`。后台不会自动提交。
- 新文章的 slug（目录名）请用英文小写加连字符，如 `dca-which-etf`；标题填中文即可。
- 保存已有文章时可能出现纯格式 diff（正文首行空行、`[1]` 写成 `\[1]`、表格列宽对齐、补 `isDraft: false`、发布时间写成无时区格式），不影响渲染与引用上标；介意的话保存后用 `git diff` 确认。
- `@keystatic/astro` 固定在 5.x：6.x 依赖 Astro 6 的 `astro:env/server`，与当前 Astro 5 不兼容，升级 Astro 前不要升它。

## 定时发布

栏目文章按 `publishedTime`（带时区 ISO，如 `2026-12-24T08:00:00+08:00`）定时发布：

- 首发（2026-12-24）：全部知识库 + 8 篇栏目入门文；其余 18 篇每天 2 篇（北京时间 08:00 / 20:00），2026-12-25 至 2027-01-02 排完。
- 发布时间未到的文章，生产构建时不出现在首页最新、文章列表、栏目页、RSS、搜索索引与 sitemap；文章页本身仍生成但带 `noindex`（软隐藏，保证系列内链不断，直接访问 URL 可见）。
- 本地 `npm run dev` 全部可见，方便预览排期中的文章；Keystatic 后台可编辑全部文章，改 `publishedTime` 即可调整排期。
- **静态站需在发布时间后重新构建才会上线**：部署后请配置每日定时重建（二选一）：① Cloudflare Workers Builds 的 Cron 触发器 / Deploy Hook + 外部定时调用；② GitHub Actions `schedule` cron 每日构建部署。建议北京时间每天 08:05 与 20:05 各一次，覆盖两个发布时间点。

## 内容结构

```
src/content/
  projects/    专题（如 tqqq.json）
  docs/tqqq/   知识库文章（MDX，frontmatter 含分类/顺序/难度/代码/三日期/参考文献）
  articles/    一般文章（复盘、观点、更新日志）
  categories/  投资主题分类（定投大盘、杠杆 ETF、交易策略、风险管理、期权策略、价值投资、财富智慧）
  tags/ authors/ views/
src/data/prices*.json  历史月线数据（TQQQ/UPRO/SOXL 三库，静态发布）
src/data/*-stats.json  各库回测统计（脚本生成，文章数字以此为准）
src/components/tools/  价格卡与四工具（React islands）
src/pages/api/quote.ts 价格接口（Workers 端点）
scripts/update-prices*.mjs  历史数据更新脚本（lib/market-data.mjs 为共享抓取与统计）
```

新增知识库文章：在 `src/content/docs/tqqq/` 加一个 MDX，frontmatter 字段参照现有文章（`order` 决定目录顺序，正文用 `[n]` 标注行内引用，参考文献写在 frontmatter，页面自动渲染文末列表）。

图片规范：封面与内容图默认 WebP（封面 1600×900、单张 <300KB，放在 `src/assets/images/articles/<slug>/cover.webp`）；例外仅 og.png（社交分享兼容）与 favicon/apple-touch/manifest 图标（平台要求 PNG/SVG）保留原格式。

## 数据

- 历史走势/回测数据（月末收盘，拆股调整、未含股息/分配）：
  - `npm run update-prices` → `src/data/prices.json`（QQQ/QLD/TQQQ/TLT，共同起点 2010-02）
  - `npm run update-prices-upro` → `src/data/prices-upro.json` + `upro-stats.json`（SPY/SSO/UPRO/TMF，共同起点 2009-06；TQQQ 仅用于对比统计）
  - `npm run update-prices-soxl` → `src/data/prices-soxl.json` + `soxl-stats.json`（SOXX/USD/SOXL/TLT，共同起点 2010-03；TQQQ/UPRO/QQQ/SPY 仅用于对比统计）
  - 三个脚本数据源均为 Yahoo Finance chart 接口（日线聚合月末收盘）；`--dry-run` 只抓取打印不写文件，UPRO/SOXL 脚本另有 `--from-existing` 用现有数据文件离线复算统计、验证口径。更新后须核对文章中的倍数/回撤等数字是否仍与新 stats 一致（末点为未完月时数字会随抓取日变化），再提交 Git。**公开运营前请确认数据源授权与条款**，必要时替换 `scripts/lib/market-data.mjs` 的 `fetchDaily` 为有授权的数据源。建议每月更新一次。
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

也可以把仓库接到 Cloudflare Workers Builds / GitHub Actions 实现推送自动部署：构建命令 `npm run build`，部署命令 `npx wrangler deploy`，根目录为仓库根。`wrangler.jsonc` 已配置 Workers + Static Assets（`main: dist/_worker.js/index.js`、`assets.directory: dist`、`assets.binding: ASSETS`、`compatibility_date: 2026-10-06`、`compatibility_flags: ["global_fetch_strictly_public"]`），控制台无需另填输出目录。

## 内容维护与季度复核清单

每季度检查一次：

- [ ] TQQQ 费率与减免安排（当前减免后 0.78%，减免至 2027-09-30，以最新招股说明书为准）
- [ ] Nasdaq-100 指数方法与成分集中度变化
- [ ] 全部参考文献链接可达性（`grep -rh "url:" src/content/docs`）
- [ ] 历史数据更新（`npm run update-prices` / `update-prices-upro` / `update-prices-soxl`）并核对工具与文章统计
- [ ] 价格接口数据源状态与限额
- [ ] 更新文章的 `reviewedAt`（最后复核日期）

## 编辑规范

- 先讲原理，再讲证据，最后才谈策略；不做收益承诺，不提供个性化投资建议。
- 回测披露：数据区间、频率、是否含股息/费用/税费/滑点、样本局限、非未来预测。
- 关键数字行内引用 `[n]`，文末参考文献带原文链接。
