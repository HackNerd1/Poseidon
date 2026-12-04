/* browse 驱动：打招呼 / 只读核实（browse 版 apply.py 的浏览器层）。
 *
 * 用法：execute code = 本文件 + `return await run(JSON.parse(await files.read('boss-args.json','utf8')));`
 * args: {jobs:[{link,job,company,greeting}], execute:boolean, verify?:boolean,
 *        batch?:string, planPath?:string, delaySec?:[a,b], pauseEvery?:number, pauseSec?:[a,b]}
 * execute=false 且 verify=false = dry-run（不点沟通、不发送；已沟通岗位只报 already_connected）
 * verify=true = 只读核实（只点「继续沟通」进会话比对，绝不点「立即沟通」）
 * 输出：files.dir 下 boss-apply-*.json；返回 {path, mode, summary, stopped, results}
 *
 * 发送校验以「聊天记录减输入框」为准（_lib.history_text 同口径）：输入框里没发出去的
 * 文字不算 sent。
 */
async function run(args) {
  const jobs = args.jobs || [];
  const execute = !!args.execute && !args.verify;
  const verify = !!args.verify;
  const mode = verify ? "VERIFY" : (execute ? "EXECUTE" : "DRY-RUN");
  const delaySec = args.delaySec || [8, 20];
  const pauseEvery = args.pauseEvery || 10;
  const pauseSec = args.pauseSec || [60, 180];
  const SEL = {
    start: ["a.btn-startchat", "a[ka='job_detail_chat']", 'button:has-text("立即沟通")', 'a:has-text("立即沟通")'],
    cont: ['a.btn-startchat:has-text("继续沟通")', 'button:has-text("继续沟通")', 'a:has-text("继续沟通")'],
    input: ["#chat-input", ".chat-input textarea", "div.chat-editor textarea", "[contenteditable='true'].chat-input", "div.edit-area [contenteditable='true']", "[contenteditable='true']"],
    send: ["button.btn-send", 'button:has-text("发送")', ".chat-op button[type='submit']"],
  };
  const sleep = (ms) => page.waitForTimeout(ms);
  const rand = (a, b) => a + Math.random() * (b - a);
  const sleepRange = (r) => sleep(rand(r[0], r[1]) * 1000);
  const bodyText = (p) => p.evaluate(() => document.body ? document.body.innerText : "");
  const editorText = (p) => p.evaluate(() => {
    const e = document.querySelector("[contenteditable='true']");
    return e ? e.innerText : "";
  });
  const historyText = async (p) => {
    const [body, editor] = await Promise.all([bodyText(p), editorText(p)]);
    return editor ? body.replace(editor, "") : body;
  };
  const isCaptcha = async (p) => {
    const geetest = await p.evaluate(() => !!document.querySelector(".geetest_panel, .geetest_window, iframe[src*='geetest']"));
    return geetest || /安全验证|异常操作|访问环境异常/.test(await bodyText(p));
  };
  const isDailyLimit = async (p) => /今日沟通.*上限|今日投递.*上限|已达上限|今天的机会已用完/.test(await bodyText(p));
  const isClosed = async (p) => /职位已关闭|已下线|停止招聘/.test(await bodyText(p));

  // 详情页可能同时渲染两个「立即沟通」（一个隐藏），.first 会选到隐藏那个；
  // 所以按候选选择器枚举所有命中，返回第一个真正可见的。
  async function findVisible(scope, sels, timeout) {
    const deadline = Date.now() + timeout;
    for (;;) {
      for (const s of sels) {
        let loc;
        try { loc = scope.locator(s); } catch (err) { continue; }
        let count = 0;
        try { count = await loc.count(); } catch (err) { continue; }
        for (let i = 0; i < count; i++) {
          const el = loc.nth(i);
          try { if (await el.isVisible()) return el; } catch (err) { /* 下一个 */ }
        }
      }
      if (Date.now() >= deadline) return null;
      await sleep(200);
    }
  }

  async function findChatInput(timeout) {
    for (const p of context.pages()) {
      let frames = [];
      try { frames = p.frames(); } catch (err) { frames = [p]; }
      for (const f of frames) {
        let u = "";
        try { u = f.url(); } catch (err) { /* ignore */ }
        if (u.startsWith("about:")) continue;
        const loc = await findVisible(f, SEL.input, timeout);
        if (loc) return { page: p, loc };
      }
    }
    return null;
  }

  const snippetOf = (g) => String(g || "").slice(0, 12).replace(/"/g, "");
  const results = [];
  const summary = {};
  let stopped = null;

  // execute 有整体超时；每处理完一个岗位就落盘，超时被 kill 时已完成的请求仍在
  const name = `boss-apply-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`;
  const payload = {
    batch: args.batch || null, planPath: args.planPath || null, mode, stopped: null,
    finishedAt: null, summary, results
  };
  const flush = () => {
    payload.stopped = stopped;
    payload.finishedAt = new Date().toISOString();
    files.write(name, JSON.stringify(payload, null, 1));
  };

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i] || {};
    const rec = { id: "", job: job.job, company: job.company, link: job.link, greeting: String(job.greeting || "").slice(0, 80) };
    const link = String(job.link || "");
    const m = link.match(/job_detail\/([^./?]+)/);
    rec.id = m ? m[1] : "";
    const greeting = String(job.greeting || "").trim();
    const snippet = snippetOf(greeting);

    if (!link || !greeting) {
      rec.status = "error";
      rec.note = !link ? "计划缺 link，未打开页面" : "计划缺 greeting，未打开页面（点击「立即沟通」会发出平台默认招呼语）";
      results.push(rec); summary[rec.status] = (summary[rec.status] || 0) + 1;
      flush();
      continue;
    }

    try {
      await page.goto(link, { waitUntil: "domcontentloaded", timeout: 45000 });
      await sleepRange([2.5, 5]);
      if (await isCaptcha(page)) { rec.status = "captcha"; rec.note = "详情页触发安全验证"; }
    } catch (err) {
      rec.status = "error"; rec.note = `打开详情失败: ${err.message.slice(0, 80)}`;
    }

    if (!rec.status) {
      let btn = await findVisible(page, SEL.cont, 600);
      const reconnect = !!btn;
      let needChat = false;

      if (verify) {
        if (!btn) {
          const startBtn = await findVisible(page, SEL.start, 600);
          if (startBtn) {
            rec.status = "not_connected"; rec.note = "详情页仍是「立即沟通」：会话未建立（未点击）";
          } else {
            rec.status = "no_button";
            rec.note = (await isClosed(page)) ? "职位已关闭/下线" : "详情页没有沟通按钮（改版/风控）";
          }
        } else {
          await btn.click();
          needChat = true;
          await sleepRange([1.5, 2.5]);
        }
      } else if (reconnect) {
        if (!execute) {
          rec.status = "already_connected";
          rec.note = "已有会话（继续沟通）；dry-run 不打开聊天";
        } else {
          await btn.click();
          needChat = true;
          await sleepRange([1.5, 3]);
        }
      } else {
        btn = await findVisible(page, SEL.start, 800);
        if (!btn) {
          rec.status = "no_button";
          rec.note = (await isClosed(page)) ? "职位已关闭/下线" : "未找到「立即沟通」按钮（改版/风控）";
        } else if (!execute) {
          rec.status = "would_send";
          rec.note = "dry-run：链路可达，未发送";
        } else {
          await btn.click();
          needChat = true;
          await sleepRange([1.5, 3]);
        }
      }

      if (needChat) {
        if (await isCaptcha(page)) { rec.status = "captcha"; rec.note = "点击沟通后触发安全验证"; }
        else {
          const found = await findChatInput(1500);
          if (!found) {
            if (await isDailyLimit(page)) { rec.status = "daily_limit"; rec.note = "今日平台沟通次数已达上限"; }
            else { rec.status = "error"; rec.note = "全量探测（标签页×iframe×候选选择器）未找到聊天输入框，请人工确认会话是否已建立"; }
          } else {
            const chatPage = found.page;
            if (await isCaptcha(chatPage)) {
              rec.status = "captcha"; rec.note = "会话页触发安全验证";
            } else if (verify) {
              await sleepRange([0.8, 1.5]);
              const [hist, editor] = await Promise.all([historyText(chatPage), editorText(chatPage)]);
              if (editor.includes(snippet) && !hist.includes(snippet)) {
                rec.status = "in_editor"; rec.note = "招呼语还留在输入框里，未发出（可 --execute --retry 补发）";
              } else if (hist.includes(snippet)) {
                rec.status = "ok"; rec.note = "招呼语已在聊天记录" + (editor.includes(snippet) ? "（输入框有残留，不影响）" : "");
              } else {
                rec.status = "missing"; rec.note = "会话已建立，但聊天记录里没有这条招呼语";
              }
            } else if (reconnect && snippet && (await historyText(chatPage)).includes(snippet)) {
              rec.status = "already_connected"; rec.note = "定制招呼语已在聊天记录中，不重发";
            } else {
              await found.loc.click();
              await sleepRange([0.3, 0.7]);
              await found.loc.pressSequentially(greeting, { delay: Math.floor(rand(30, 90)) });
              await sleepRange([0.8, 1.6]);

              let sent = false;
              for (const how of ["button", "enter"]) {
                if (how === "button") {
                  const sendBtn = await findVisible(found.page, SEL.send, 800);
                  if (sendBtn) await sendBtn.click();
                  else await page.keyboard.press("Enter");
                } else {
                  await found.loc.press("Enter");
                }
                await sleepRange([1.5, 3]);
                if (snippet && (await historyText(chatPage)).includes(snippet)) { sent = true; break; }
              }
              if (!sent) {
                rec.status = "error"; rec.note = "发送后未在聊天记录校验到招呼语，可能未发出；可 --retry 补发（内容去重）";
              } else if (await isDailyLimit(chatPage)) {
                rec.status = "daily_limit"; rec.note = "发送后检测到今日上限提示";
              } else if (await isCaptcha(chatPage)) {
                rec.status = "captcha"; rec.note = "发送后触发安全验证";
              } else {
                rec.status = "sent";
                rec.note = (reconnect ? "已有会话，补发定制招呼语" : "新会话") + "（已送达聊天记录，位于平台默认招呼语之上）";
              }
            }
          }
        }
      }
    }

    if (!rec.status) { rec.status = "error"; rec.note = "未知状态"; }
    results.push(rec);
    summary[rec.status] = (summary[rec.status] || 0) + 1;
    if (rec.status === "captcha" || rec.status === "daily_limit") { stopped = rec.status; }
    flush();
    if (stopped) break;

    if (!verify && i < jobs.length - 1) {
      if ((i + 1) % pauseEvery === 0) await sleepRange(pauseSec);
      else await sleepRange(execute ? delaySec : [1, 2]);
    } else if (verify && i < jobs.length - 1) {
      await sleepRange([1.5, 3]);
    }
  }

  flush();
  return { path: files.path(name), mode, summary, stopped, results };
}
