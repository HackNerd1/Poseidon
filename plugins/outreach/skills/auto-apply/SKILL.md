---
name: auto-apply
description: 自动投递简历工作流：按用户简历与求职偏好，在招聘平台搜索岗位 → 智能筛选 → 生成打招呼语 → 按JD定制简历 → 执行投递。当前支持 BOSS直聘（browse MCP 驱动用户本机浏览器，复用已有登录态，频控+验证码人工介入；无 MCP 时回退 Patchright 脚本）和 remotecn feeds 直连搜索（远程岗聚合）。当用户要求"自动投递简历"、"批量投简历"、"自动打招呼"、"boss直聘投递"、"筛选岗位并投递"、"今天投几条"、"搜远程岗位"、"remotecn 搜岗位"时触发。仅限用户本人求职使用，默认人工确认制。
---

# 自动投递简历工作流（auto-apply）

## 概述

编排器角色：脚本负责浏览器 I/O 与可规则化的筛选，你负责判断（评分、打招呼语、简历定制、是否再开一轮搜索）。串联 `greeting` 与 `create-resume`，完成「确认参数 → 搜索至目标 → 详情复核 → 物料 → 投递 → 核实台账」。

**四条红线：**
1. **默认人工确认**：启动参数、筛选结果、最终投递都必须经用户确认（`autoConfirm=true` 只跳过勾选，仍要展示清单）。不得代用户确认配置，不得代填 `hoursPerDay`
2. **频控保守**：日上限默认 50。驱动逐步间隔 2-5s，投递用 `delaySec` 8-20s、每 10 个长休息。触发验证码立即停批次
3. **验证码即停**：出现安全验证/滑块就停、转人工（browse `handoff()`），绝不自动过验
4. **台账防重**：同岗位 7 天内不重投；≥7 天重投需用户明确勾选；不虚报简历；不超额投过今日目标 N

## browse 驱动约定（主路径）

BOSS 主路径不再启动独立浏览器，而是用 browse MCP 驱动用户**当前浏览器的真实标签页**：登录态、设备指纹都是用户本人的，没有 profile 与扫码登录流程。四个驱动只定义 `async function run(args)`，不自己调用：

```
scripts/browse/
├── probe.js    登录态/风控探针，返回 files.dir
├── search.js   搜索：network.start/stop 录制页面自己发的 joblist.json
├── detail.js   批量详情：页面 innerText + JD 容器
└── apply.js    打招呼 / dry-run / 只读核实
scripts/browse/ingest.py   browse 输出 → jobs/detail/台账（复用 boss/ 纯逻辑）
```

调用方式（每次都一样）：

1. 先跑 `probe.js` 拿 `dir`（= browse 的 `files.dir`）和 `loggedIn`
2. Bash 把参数写到 `<dir>/boss-args.json`
3. execute 的 code = 驱动文件全文 + `return await run(JSON.parse(await files.read('boss-args.json', 'utf8')));`
4. 驱动把结果写回 `<dir>/boss-*.json`，返回 `path`；Bash 再用 `ingest.py` 落盘/记账

**长任务必须显式传 `timeoutMs: 0`**（默认 60s 会截断一次搜索或一批投递）；`apply.js` 每处理完一个岗位就落盘，被截断时从 `<dir>` 取最新的 `boss-apply-*.json` 走 `ingest.py record`，先核账再决定是否重跑，绝不直接重发。

标签页用固定 id `boss`（`browse.tabs` new，`keepOpen`），后续 execute 都带 `tab: "boss"`。沙箱限制：**没有 `expect_response` 和 `page.on('response')`**，搜索数据只能走 `network.start()`/`network.stop()` 的 `exchanges[].response.body.text`；没有文件系统，只有 `files` 根目录。

## 数据目录

所有状态存 `~/.poseidon/outreach/`（`OUTREACH_DATA_DIR` 可覆盖）：

```
~/.poseidon/outreach/
├── config.json
└── boss/
    ├── profile/                 # 仅 Patchright 回退路径使用；browse 路径不读不写
    ├── jobs-<日期>-<时分秒>-<微秒>.json  # 搜索快照；同日多轮靠这些文件按 id 去重
    ├── candidates-<日期>.json   # 候选+边界。评分读 --table，不要把这份读进对话
    ├── screen-<日期>.json       # 淘汰审计，调阈值时才读
    ├── detail-<id>.json         # JD / 条款 / jdFlags
    ├── sessions.json            # 仅回退路径的会话预算；browse 路径不记
    ├── plan-<批次>.json
    ├── plan-<批次>.run-<时间>.json
    ├── plan-*.result-*.json / plan-*.verify-*.json
    ├── delivered.json           # 台账；replyStatus + attempts（历次 at/greeting）；at=首次，lastAt=最近
    ├── diag/                    # 仅回退路径
    ├── resumes/
    └── screenshots/             # 仅回退路径
```

同日重跑：`jobs/candidates/screen` 同名文件轮转为 `-HHMM`，不覆盖。可删 `*-test*`、`*smoke*`、已结束岗位的 `detail-*.json`、过期快照。不要动 `config.json`、`delivered.json`。

## 首次使用

主路径只依赖 browse MCP（扩展已配对、浏览器已连接）和 python3 标准库；`filter.py`、`ingest.py` 不需要 venv。

1. 跑 `probe.js`：`loggedIn=false` 时用 `handoff()` 请用户在浏览器里登录 BOSS（扫码/手机号），完成后再跑一次 probe。登录态留在用户浏览器里，没有 `login.py`、没有 7 天 profile 过期
2. 配置不存在时先收集再写入：岗位词关键词（「前端/Electron」，不要「远程办公」）、日上限、黑名单、地域（`city`，**过滤口径**；找远程/兼职时保持 `100010000` 全国，不按地域淘汰）和搜索城市集（`searchCities`，城市代码见 `references/boss-zhipin.md`）。兼职（`jobType=1903`）还必须有用户亲口给的 `hoursPerDay` 和 `salaryFloorDay`。回退路径缺这些字段会 `CONFIG_MISSING`；browse 路径也必须先问再写，不得默认
3. `headed`、`windowX/windowY` 是回退路径的弹窗配置，browse 路径**忽略**，确认时说明即可，不要再问窗口位置

**找远程/兼职不要只搜全国**：这类岗常挂在具体城市（北京/上海/广州/深圳/成都/杭州/苏州…），全国列表不全。先问用户要覆盖哪些城市，写入 `searchCities`（推荐城市集与代码见 `references/boss-zhipin.md`）。

## Feeds 直连渠道（remotecn，与 BOSS 工作流相互独立）

面向远程岗/兼职的轻入口：直连 [remotecn.com](references/remotecn.md) 公开 API 搜索，**只查不落盘**（无订阅状态、无本地库，每次现拉）。一个源覆盖电鸭+remote.com+realworkfromanywhere+rebase+阮一峰周刊；不含 V2EX。

```bash
# 脚本相对本技能目录；纯 stdlib，无需 venv
python3 scripts/remotecn/search.py --keyword "前端" --work-type parttime --region CN --days 30
python3 scripts/remotecn/search.py --latest
```

用法约定：
- 关键词先问用户（岗位词/工时偏好），不要自行猜词；`--keyword` 可传多次（OR）
- 出表后按 `references/matching.md` 评分与边界分级；这是**跨平台评分**的第一处使用，阈值可与 BOSS 分开设
- 端点/参数怪癖/降级策略见 `references/remotecn.md`；`FETCH_ERROR` 是退出码 3，向用户报告，不要静默重试
- 该渠道产出的是「岗位+applyUrl+描述」，**没有站内会话**：投递=按 JD 生成招呼语/自荐信草稿（`greeting`），由用户人工发送；台账仍记 `delivered.json`（key 用 `remotecn:<id>`）防 7 天重投

## 工作流

复制这份清单，做完一项勾一项：

```
投递进度:
- [ ] probe.js 已确认登录态（loggedIn=true）
- [ ] 已询问今日目标 N；--show-config 已展示并经用户确认（含折算公式、搜索城市集）
- [ ] 已前置询问「要不要看之前投递过的岗位」（只问，不列清单）
- [ ] search.js → ingest.py search → 筛选已循环到可投≥N 或源耗尽（ROUND new_candidates<2）
- [ ] 若前置答「要」：filter.py --history 的历史已投与搜索结果一起交用户勾选；勾中的标 reapply 并重拉详情
- [ ] 勾选前已用 detail.js 批量拉详情，最终表含硬条件标
- [ ] 已问「要查看完整 JD 吗」：要看的已贴原文，用户在选择后的表上勾选
- [ ] 招呼语已逐条确认；定制简历只落盘
- [ ] dry-run 通过 → prepare → apply.js execute → ingest.py record → apply.js verify → record
- [ ] 台账与跟进已汇总
```

命令里的 `scripts/` 相对本技能目录。

### 第一步：登录、目标、确认参数

1. 跑 `probe.js`（见「browse 驱动约定」）。`loggedIn=false` 就 `handoff("请登录 BOSS 后告诉我")`，不要自己输验证码。`captcha=true` 同理转人工
2. 问「今天希望投几条」。没给 N 就停下，不要假设
3. 打印并等待确认（不要静默沿用上次配置）：

```bash
python3 scripts/boss/filter.py --show-config
python3 scripts/boss/filter.py --plan-target <N>
```

展示 `CONFIG_CONFIRM`（时薪/日薪/月薪折算、`hoursPerDay`、`salaryFloorDay`、`degreeFloor`、`experienceYears`）和 `TARGET_PLAN`；`headed`/`windowX` 在 browse 路径无效，说明忽略即可。出现 `CONFIG_MISSING` 先补问写回。用户要改就改 `config.json` 再复述。`hoursPerDay` 必须是用户自己的数，不得默认 8。

用户确认整份配置后才：

```bash
python3 scripts/boss/filter.py --show-config --ack
```

不得代确认，不得在确认前加 `--ack`。

配置确认后、开搜前问一句：「要不要看之前投递过的岗位？」只记录答 Y/N，**此时不列清单**；答案是「要」时，列表在搜索完成后与搜索结果一起给（第三步）。

### 第二步：搜索到目标或源耗尽

`TARGET_PLAN` 的 6% 是详情复核前的抓取→可投转化，只用于决定加几页。详情复核后可投会下降；不够就再开一轮，不要为凑 N 放宽日上限或对全部候选开详情。

每一轮：

1. 写 args（`searchCities` 与 `pages` 来自已确认 config）。**一次 execute 只跑一个城市**（或 ≤10 组）：整矩阵（如 10 词 × 11 城）放一次会超时并把所有响应体压在内存里；切块后 `--merge-rounds` 会按天合并。

```bash
DIR=<probe 返回的 dir>
python3 - "$DIR" <<'PY'
import json, sys
json.dump({"queries": ["前端", "electron"], "cities": ["101010100"],
           "pages": 3, "jobType": "1903"}, open(sys.argv[1] + "/boss-args.json", "w"), ensure_ascii=False)
PY
```

2. execute `scripts/browse/search.js`（code = 文件全文 + 调用行，`timeoutMs: 0`）。返回 `{path, count, rounds, stopped}`；`stopped=captcha|blank|no_api` 时停，让用户处理。每个城市跑完立刻 `ingest.py search`，不要等都跑完
3. 落盘并出表：

```bash
python3 scripts/browse/ingest.py search "<execute 返回的 path>"
python3 scripts/boss/filter.py --table --merge-rounds --new-only
```

- 换关键词先问用户，不要自行加「远程办公」
- `--pages` 是「每关键词 × 每城市」页数；多城市时 `TARGET_PLAN` 的 `pages_suggest` 已按城市数摊薄，照它加页
- 首访会经过 `_security_check` 跳转，驱动等首屏最多 60s，不要因为前几秒空白就判停机；`stopped=blank` 且 `count=0` 才是真失败
- `ROUND new_candidates=<n>`：连续一轮 `<2` 即源耗尽，停搜并汇报「累计可投 Y/N」。`new_boundary` 不计入这条停机线
- 这一轮的表只用来决定要不要加页，**不要拿给用户勾选**。评分读 TSV，不要读 `jobs`/`candidates` JSON。标准见 `references/matching.md`。列表可投仍远小于 N 时，阈值可从 70 降到 65 **一次**
- 列表可投达到 N，或页数已经抓完，就进入第三步。投递计划最终不得超过 N

### 第三步：详情前置，再出最终表

硬条件（211/985、工时窗口、招聘截止、HR 活跃）只在详情页。列表分是上界，不能当最终表给用户勾。

0. 若第一步答了「要」：出初表时同时跑 `python3 scripts/boss/filter.py --history`，把 `filter.py --history` 列出的可重投历史岗位（上限 10 条、按上次投递倒序，见命令输出）与初表一起给用户，默认全不勾，问哪些要重投。勾中的标 `reapply: true`，与推荐项一起进下一步拉详情（**重新拉**，不复用旧 `detail-<id>.json`），计入今天目标 N 与日上限；未勾的不进最终表。答「不」跳过本步。`--table` 里 `applied_Nd` 标表示该岗位在可重投台账中
1. 用初表圈出拟推荐的 `min(N, 8)` 条，加上可能被勾选的「值得看」边界。不要包含 `ABANDON` 组，也不要对全部候选开详情。超过 12 条先问
2. 写 `{"links": ["<id>", "..."]}` 到 `<dir>/boss-args.json`，execute `scripts/browse/detail.js`（一次 execute 串行抓完，只读）
3. 落盘并重新出表：

```bash
python3 scripts/browse/ingest.py detail "<execute 返回的 path>"
python3 scripts/boss/filter.py --table --merge-rounds
```

标记列里的 `school_211` / `time_window` / `weekly_days` / `weekly_hours` / `degree_master` / `dead_post` / `near_floor` / `degree_above` / `exp_short` 以脚本为准，不要重新心算薪资。`dead_post` 不进推荐。截止过期但 HR 近期活跃的，标注后交用户（`references/matching.md`）

4. 出最终表前先问一句「要查看完整 JD 吗？」——一次覆盖全部候选，不逐条问：
   - 看：按表内编号原样贴 `detail-<id>.json` 的 `jdText`（为空用 `rawText`），不摘要、不省略、不改写
   - 不看：直接出最终表
   - 只贴用户已圈定的候选，不贴 ABANDON 组
5. 出最终表，等用户勾选。复核后可投仍 < N、且上一轮 `new_candidates≥2`：回到第二步加页或问过用户再换关键词，不要为凑数放宽日上限。`autoConfirm=true` 时只展示，仍不超额

### 第四步：物料

对勾选岗位：招呼语按 `../greeting/references/greeting-principles.md` 与 `../greeting/references/greeting-templates.md` 生成，**不要为写招呼语联网**。计划项 `reapply: true` 的岗位按 `greeting-principles.md` §10 用「再次联系版」，其余用首轮模板；未勾选的历史已投岗位从计划中剔除。JD 用已落盘的 `detail-<id>.json`。单个岗位可调 `greeting`；超过 5 个就直接读那两个文件批量写。未标注居家/远程的岗位，招呼语里加一句询问能否远程；**不要写每天几小时**。

定制简历只对用户指定的岗位（默认可投里的 top 3）按 `create-resume` 做关键词与排序微调，存 `resumes/<公司>-<岗位>.md`，不虚构。PDF 用 `convert-md`。`apply.js` 不发送附件，计划里不要写 `resume`。

计划存 `~/.poseidon/outreach/boss/plan-<batch>.json`：

```json
{"batch":"<日期>-<关键词>","jobs":[{"link":"https://www.zhipin.com/job_detail/<id>.html","job":"...","company":"...","greeting":"必填","reapply":true}]}
```

展示「岗位 × 招呼语」全文，逐条确认后才投。条数 ≤ N。

### 第五步：投递

browse 路径没有独立的「浏览器会话」概念，频控靠驱动内间隔（`delaySec` 8-20s、每 10 个长休息）与日上限。

1. 台账与日上限过滤，生成可执行子计划：

```bash
python3 scripts/browse/ingest.py prepare --plan <plan路径> [--limit N] [--retry]
# RESULT <plan>.run-<时间>.json jobs=<n> skipped=<n>
```

`--retry` 只用于补发失败批次；已沟通岗位由驱动按聊天记录内容去重，不会重发。`reapply: true` 的岗位由 `prepare` 按台账校验重投资格（见红线 4），不满足会跳过；重投计入当日 `dailyLimit` 与今天目标 N。

2. dry-run：把 run 计划的 `jobs` 与 `driver` 参数写入 `<dir>/boss-args.json`，加 `execute:false`、`batch`、`planPath`，execute `scripts/browse/apply.js`。结果只有 `would_send`（链路可达）/ `already_connected`（已有会话）/ `no_button` 等，**不发送**
3. 真实发送：同一份 args 改 `execute:true`，**带 `timeoutMs: 0`**。每批建议 ≤5 个岗位；驱动每处理完一个岗位就落盘，execute 被截断时先 `record` 已有的 `boss-apply-*.json` 再 verify，不要直接重跑。返回后立即：

```bash
python3 scripts/browse/ingest.py record "<execute 返回的 path>"
```

`record` 写 `delivered.json` 与 `<plan>.result-<时间>.json`，execute 模式会打 `VERIFY_REQUIRED`。台账保留首次 `at`，每次发送追加 `attempts` 并更新 `lastAt`（7 天防重与当日计数都以 `lastAt or at` 为准）；重投成功把 `replyStatus` 重置为 `unread`。`sent` / `already_connected` / `skipped` / `no_button` / `error`；`stopped=captcha|daily_limit` 时说明原因并转人工。

首次 execute 若出现 `no_input`：会话可能已建立（平台代发了默认招呼），先跑第六步 verify 确认，再决定是否重跑同一批（内容去重）。验证码出现立即停，`handoff()` 转人工。

### 第六步：核实与台账

execute 之后**必须**跑核实，批次才算结束。只读：仅「继续沟通」才进会话，绝不点「立即沟通」。

1. 同一批 `jobs` 写入 `<dir>/boss-args.json`，加 `verify:true`、`batch`、`planPath`，execute `scripts/browse/apply.js`
2. ```bash
   python3 scripts/browse/ingest.py record "<execute 返回的 path>"
   ```

`record` 把逐岗 `verifyStatus` 写回 `delivered.json`，结果文件是 `<plan>.verify-<时间>.json`。汇总是 `ok` / `missing` / `in_editor` / `not_connected` / `no_button` / `captcha` / `error`。`missing` / `in_editor` 用同一批重跑 execute（内容去重），不要对用户说已送达。

汇总公司/岗位/招呼语要点/时间/核实状态。新会话两条消息是正常的：平台默认招呼在上，定制招呼在下。跟进时把回复写回台账，不要只留在对话里：

```bash
python3 scripts/boss/apply.py --set-reply <岗位id> read
```

状态：`unread` / `read` / `replied` / `no_reply`。24h 内回复概率最高；已读不回可用 `greeting` 的跟进模板。

## 回退路径（无 browse MCP）

`scripts/boss/` 下的 Patchright 脚本保留原能力（登录/搜索/详情/投递/核实），流程与参数见 `references/boss-zhipin.md`；扫码登录弹窗 10 分钟超时。需要 venv：`python3 -m venv ~/.poseidon/outreach/.venv && $VENV/bin/pip install -r scripts/requirements.txt`。**两套驱动同一天不要混用**（登录态、会话预算、频控口径不同）；优先修 browse 驱动。

## 故障排查

| 现象 | 处置 |
|------|------|
| `CONFIG_MISSING` | 补问后写回再跑。`hoursPerDay` 不得默认 8 |
| probe `loggedIn=false` | `handoff()` 请用户在浏览器登录后再 probe；不要自己填验证码 |
| search `stopped=blank` 且 count=0 | 首访 `_security_check` 可能慢，驱动已等 60s；仍失败看是否被重定向到登录/风控，稍后重试 |
| search `stopped=no_api` | 页面渲染了但没截到 `joblist.json`：检查是否登录墙/风控/改版，必要时更新 `search.js` 的 URL 与字段 |
| `captcha` | 立即停，`handoff()` 人工过验，降频冷却几分钟；不要重试循环 |
| apply 大面积 `no_input` | 先 verify 看会话是否已建立；冷却后重跑同一批（内容去重）。不要改选择器就断定改版 |
| 用户质疑没发出去 | 跑 verify。会话顶部是平台默认招呼，定制招呼是第二条 |
| execute 超时/被截断 | 不要重发。先从 `<dir>` 取最新 `boss-apply-*.json` 跑 `ingest.py record`，再 verify 核对已发送部分 |
| `browse` 报 no browser connected | 按 `browse.status` 的 `nextStep` 让用户装扩展/打开浏览器，不要改用回退路径抢跑 |

## 参考文件

- `references/platforms.md` — 平台索引
- `references/boss-zhipin.md` — 连接手册（登录/URL/选择器/风控/字段映射）
- `references/remotecn.md` — feeds 直连渠道手册（API 参数/字段/降级）
- `references/matching.md` — 评分、边界分级、硬条件标

## 合规边界

仅限用户本人账号、本人求职。自动化违反平台服务条款，账号可能被限制，须用户知情。不得用于批量营销、代投或爬取他人数据。
