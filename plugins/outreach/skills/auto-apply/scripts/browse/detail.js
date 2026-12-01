/* browse 驱动：批量抓岗位详情（只读，不点任何按钮）。
 *
 * 用法：execute code = 本文件 + `return await run(JSON.parse(await files.read('boss-args.json','utf8')));`
 * args: {links: string[]}   岗位 id 或详情 URL，串行抓取
 * 输出：files.dir 下 boss-detail-*.json；返回 {path, count, stopped}
 */
async function run(args) {
  const links = args.links || [];
  if (!links.length) throw new Error("args 缺少 links");
  const sleep = (ms) => page.waitForTimeout(ms);
  const bodyText = () => page.evaluate(() => document.body ? document.body.innerText : "");
  const isCaptchaStrict = async () => {
    const geetest = await page.evaluate(() => !!document.querySelector(".geetest_panel, .geetest_window, iframe[src*='geetest']"));
    return geetest || /安全验证|异常操作|访问环境异常/.test(await bodyText());
  };

  const items = [];
  let stopped = null;
  for (const token of links) {
    const link = /^https?:/.test(token) ? token : `https://www.zhipin.com/job_detail/${token}.html`;
    try {
      await page.goto(link, { waitUntil: "domcontentloaded", timeout: 45000 });
      await sleep(2000 + Math.random() * 1500);
    } catch (err) {
      stopped = "blank";
      break;
    }
    if (await isCaptchaStrict()) { stopped = "captcha"; break; }
    const info = await page.evaluate(() => {
      const sels = [".job-sec-text", ".job-detail-section", ".job-detail"];
      let jd = "";
      for (const s of sels) {
        const el = document.querySelector(s);
        if (el && el.innerText.trim()) { jd = el.innerText; break; }
      }
      return { url: location.href, text: document.body ? document.body.innerText : "", jd };
    });
    if (info.text.trim().length < 20) { stopped = "blank"; break; }
    items.push({ link, id: (link.match(/job_detail\/([^./?]+)/) || [])[1] || "", ...info });
    if (items.length < links.length) await sleep(1200 + Math.random() * 1200);
  }

  const name = `boss-detail-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`;
  files.write(name, JSON.stringify({ fetchedAt: new Date().toISOString(), stopped, items }, null, 1));
  return { path: files.path(name), count: items.length, stopped };
}
