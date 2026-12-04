/* browse 驱动：登录态/风控探针 + 工作目录。
 * 用法：直接 execute 本文件 + `return await run();`
 * 返回 {dir, loggedIn, url, captcha, bodyHead}
 * loggedIn：页面没有「登录/注册」入口，且能看到账号菜单/头像。
 */
async function run() {
  if (!page.url().startsWith("http")) {
    await page.goto("https://www.zhipin.com/", { waitUntil: "domcontentloaded", timeout: 45000 });
  }
  const info = await page.evaluate(() => {
    const text = document.body ? document.body.innerText : "";
    const hasLoginEntry = /登录\/注册/.test(text) || !!document.querySelector(".header-login-btn");
    const hasAccount = !!document.querySelector(".nav-figure, .user-nav, .header-user, [class*='user-info'], img.user-avatar");
    return {
      url: location.href,
      loggedIn: hasAccount && !hasLoginEntry,
      hasLoginEntry,
      hasAccount,
      captcha: /安全验证|异常操作|访问环境异常/.test(text),
      bodyHead: text.slice(0, 160)
    };
  });
  return { dir: files.dir, ...info };
}
