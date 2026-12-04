/* browse 驱动：BOSS 搜索（录制 joblist.json，替代 expect_response）。
 *
 * 用法（见 SKILL.md）：execute 的 code = 本文件内容 + 下面一行，args 由 Bash 写入 files.dir：
 *   return await run(JSON.parse(await files.read('boss-args.json', 'utf8')));
 * args: {queries?: string[], cities: string[], pages?: number, jobType?: string}
 *       兼容 {query, city} 单组写法。
 * 输出：files.dir 下 boss-search-*.json（原始 jobList），返回 {path, count, rounds, stopped}
 */
async function run(args) {
  const queries = args.queries || (args.query ? [args.query] : []);
  const cities = args.cities || (args.city ? [args.city] : []);
  const pages = args.pages || 3;
  const jobType = args.jobType || "";
  if (!queries.length || !cities.length) throw new Error("args 缺少 queries/cities");

  const sleep = (ms) => page.waitForTimeout(ms);
  const cardCount = () => page.evaluate(() => document.querySelectorAll("li.job-card-box").length);
  const bodyText = () => page.evaluate(() => document.body ? document.body.innerText : "");
  const isCaptcha = async () => /安全验证|请完成验证|验证码|异常操作|访问环境异常/.test(await bodyText());

  const jobs = [];
  const seen = new Set();
  const rounds = [];
  let stopped = null;

  for (const query of queries) {
    for (const city of cities) {
      const url = `https://www.zhipin.com/web/geek/job?query=${encodeURIComponent(query)}&city=${city}`
        + (jobType ? `&jobType=${jobType}` : "");
      let n = 0;
      try {
        // 录制必须在导航前开始；上一次异常残留的录制先收掉
        try { await network.start(); } catch (e) { try { await network.stop(); } catch (_) {} await network.start(); }
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });

        const t0 = Date.now();
        while (Date.now() - t0 < 60000) {
          if (await isCaptcha()) { stopped = "captcha"; break; }
          n = await cardCount();
          if (n > 0) break;
          await sleep(500);
        }
        if (!stopped && n === 0) {
          const textLen = (await bodyText()).trim().length;
          stopped = textLen < 20 ? "blank" : "no_api";
        }

        // 翻页 = 滚动到底触发无限加载；URL 的 page 参数无效
        for (let p = 1; !stopped && p < pages; p++) {
          const before = n;
          let grew = false;
          for (let i = 0; i < 6; i++) {
            await page.mouse.wheel(0, 500 + Math.floor(Math.random() * 400));
            await sleep(300 + Math.random() * 400);
            if (await isCaptcha()) { stopped = "captcha"; break; }
          }
          if (stopped) break;
          const t1 = Date.now();
          while (Date.now() - t1 < 10000) {
            await sleep(500);
            n = await cardCount();
            if (n > before) { grew = true; break; }
          }
          if (!grew) break;
          await sleep(1500 + Math.random() * 1500);
        }
      } catch (err) {
        stopped = "blank";
      }

      let got = 0;
      try {
        const st = await network.stop();
        for (const e of st.exchanges || []) {
          const reqUrl = (e.request && e.request.url) || "";
          const method = (e.request && e.request.method) || "";
          if (!/joblist\.json/.test(reqUrl) || method !== "POST") continue;
          const body = e.response && e.response.body;
          if (!body || body.truncated || typeof body.text !== "string") continue;
          let data;
          try { data = JSON.parse(body.text); } catch (err) { continue; }
          const list = (data.zpData && data.zpData.jobList) || [];
          for (const raw of list) {
            const id = raw.encryptJobId || "";
            if (id && !seen.has(id)) { seen.add(id); jobs.push({ ...raw, query }); got++; }
          }
        }
      } catch (err) {
        if (!stopped) stopped = "no_api";
      }

      // 页面渲染慢但接口已抓到数据时不算停机（首访 _security_check 跳转实测需等 30-60s）
      if (got > 0 && (stopped === "blank" || stopped === "no_api")) stopped = null;
      rounds.push({ query, city, cards: n, got, stopped: stopped || null });
      if (stopped) break;
      await sleep(2000 + Math.random() * 3000);
    }
    if (stopped) break;
  }

  const name = `boss-search-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`;
  files.write(name, JSON.stringify({
    fetchedAt: new Date().toISOString(), queries, cities, pages, jobType, rounds, stopped, jobs
  }, null, 1));
  return { path: files.path(name), count: jobs.length, rounds, stopped };
}
