#!/usr/bin/env python3
"""browse 驱动输出 → 现有数据文件 / 台账（原子逻辑全部复用 boss/，这里只做胶水）。

用法:
    python ingest.py search <raw.json>...         # 原始 jobList → jobs-<日期>-<时间>.json
    python ingest.py detail <raw.json>            # 详情页文本 → detail-<id>.json
    python ingest.py prepare --plan <plan> [--limit N] [--retry]
                                                   # 台账/日上限过滤 → 可执行子计划 .run-<时间>.json
    python ingest.py record <result.json>          # 驱动结果 → delivered.json + .result-<时间>.json

驱动文件见同目录 search.js / detail.js / apply.js。search/detail 的原始 JSON 在
browse 的 files.dir 下；prepare 的 --limit 与 --retry 口径同 apply.py。
退出码: 0 成功 / 1 输入缺失或全部无效
"""
import argparse
import json
import sys
import time
from pathlib import Path

BOSS = Path(__file__).resolve().parent.parent / "boss"
sys.path.insert(0, str(BOSS))

from _lib import (BOSS_DIR, CONFIG_PATH, DEFAULT_CONFIG, delivered_recently,  # noqa: E402
                  delivered_today_count, job_key, mark_delivered, note_verify,
                  reapply_eligible,
                  read_json, write_json)
import search as search_mod  # noqa: E402
import detail as detail_mod  # noqa: E402
import apply as apply_mod  # noqa: E402


def _us() -> str:
    """微秒后缀：同秒内多次 ingest 不覆盖（切块搜索后很常见）。"""
    return f"{time.time_ns() % 1_000_000:06d}"


def _load(paths: list[str]) -> list[dict]:
    out = []
    for p in paths:
        out.append(json.loads(Path(p).read_text(encoding="utf-8")))
    return out


def cmd_search(paths: list[str]) -> int:
    raws = _load(paths)
    jobs, queries, cities = [], [], []
    fetched_at = time.strftime("%Y-%m-%dT%H:%M:%S")
    pages = job_type = None
    stopped = None
    for raw in raws:
        queries.extend(raw.get("queries") or ([raw.get("query")] if raw.get("query") else []))
        cities.extend(raw.get("cities") or ([raw.get("city")] if raw.get("city") else []))
        pages = raw.get("pages", pages)
        job_type = raw.get("jobType", job_type)
        stopped = raw.get("stopped") or stopped
        fetched_at = raw.get("fetchedAt") or fetched_at
        for item in raw.get("jobs") or []:
            jobs.append(search_mod.map_job(item, item.get("query") or (queries[0] if queries else "")))
    if not jobs:
        print(f"SEARCH_EMPTY 驱动未抓到岗位（stopped={stopped or 'none'}）")
        return 1
    day = time.strftime("%Y-%m-%d")  # 本地日期：filter --merge-rounds 按文件名分组
    out = BOSS_DIR / f"jobs-{day}-{time.strftime('%H%M%S')}-{_us()}.json"
    uniq = []
    seen = set()
    for j in jobs:
        if j["id"] and j["id"] not in seen:
            seen.add(j["id"])
            uniq.append(j)
    payload = {
        "fetchedAt": fetched_at, "source": "browse",
        "cities": list(dict.fromkeys(cities)),
        "query": list(dict.fromkeys(queries)), "pages": pages, "jobType": job_type,
        "count": len(uniq), "stopped": stopped, "jobs": uniq,
    }
    write_json(out, payload)
    print(f"[ingest] 合并 {len(jobs)} 条 → 去重 {len(uniq)} 条")
    print(f"RESULT {out} stopped={stopped or 'none'} fetched={len(uniq)}")
    return 0


def cmd_detail(paths: list[str]) -> int:
    raws = _load(paths)
    ok = failed = 0
    stopped = None
    for raw in raws:
        stopped = raw.get("stopped") or stopped
        for item in raw.get("items") or []:
            try:
                payload = detail_mod.build_payload(item["link"], item.get("text") or "", item.get("jd") or "")
                detail_mod.emit_payload(payload)
                ok += 1
            except Exception as e:  # 单条失败不中断整批
                print(f"[ingest] ERROR {item.get('link')}: {type(e).__name__}: {e}")
                failed += 1
    print(f"BATCH links={ok + failed} ok={ok} failed={failed} stopped={stopped or 'none'}")
    return 0 if ok and not stopped else 1


def cmd_prepare(plan_path: str, limit: int, retry: bool) -> int:
    path = Path(plan_path).expanduser()
    plan = read_json(path, {})
    jobs = plan.get("jobs") or []
    if not jobs:
        print("PLAN_EMPTY plan 中没有 jobs")
        return 1
    cfg = {**DEFAULT_CONFIG, **read_json(CONFIG_PATH, {})}
    remaining = max(0, int(cfg["dailyLimit"]) - delivered_today_count())
    runnable, skipped = [], []
    for job in jobs:
        err = apply_mod.plan_item_error(job)
        if err:
            skipped.append({"job": job, "reason": err})
            continue
        key = job_key(job)
        if job.get("reapply") and not reapply_eligible(key):
            skipped.append({"job": job, "reason": "重投资格不符（不足 7 天或已回复）"})
            continue
        if delivered_recently(key) and not retry:
            skipped.append({"job": job, "reason": "7 天内已投递过（台账防重）"})
            continue
        if len(runnable) >= remaining or (limit and len(runnable) >= limit):
            skipped.append({"job": job, "reason": "达到本地日上限或 --limit"})
            continue
        runnable.append(job)
    if not runnable:
        print(f"PLAN_EXHAUSTED 无可执行岗位（跳过 {len(skipped)} 条，日上限剩余 {remaining}）")
        return 1
    out = Path(f"{path.with_suffix('')}.run-{time.strftime('%Y%m%d-%H%M%S')}-{_us()}.json")
    payload = {
        "batch": plan.get("batch"), "source": "browse",
        "driver": {"delaySec": cfg["delaySec"], "pauseEvery": cfg["pauseEvery"], "pauseSec": cfg["pauseSec"]},
        "jobs": runnable,
    }
    write_json(out, payload)
    print(f"[prepare] 可执行 {len(runnable)} 条，跳过 {len(skipped)} 条，日上限剩余 {remaining}")
    for s in skipped:
        print(f"  skip {s['job'].get('company')} · {s['job'].get('job')}: {s['reason']}")
    print(f"RESULT {out} jobs={len(runnable)} skipped={len(skipped)}")
    return 0


def cmd_record(result_path: str) -> int:
    payload = json.loads(Path(result_path).read_text(encoding="utf-8"))
    mode = payload.get("mode") or "DRY-RUN"
    results = payload.get("results") or []
    plan_path = payload.get("planPath")
    plan = read_json(plan_path, {}) if plan_path else {}
    plan_jobs = plan.get("jobs") or []
    full_greeting = {job_key(j): j.get("greeting", "") for j in plan_jobs}
    reapply_keys = {job_key(j) for j in plan_jobs if j.get("reapply")}
    for rec in results:
        if rec.get("status") == "sent":
            key = rec.get("id") or job_key(rec)
            extra = {"batch": payload.get("batch"),
                     "greeting": full_greeting.get(key) or rec.get("greeting", ""),
                     "source": "browse"}
            if key in reapply_keys:
                extra["reapply"] = True
            mark_delivered({**rec, **extra})
        elif mode == "VERIFY":
            note_verify(rec.get("id") or "", rec.get("status") or "", rec.get("note") or "")
    if mode == "VERIFY":
        dest = f"{Path(plan_path).with_suffix('')}.verify-{time.strftime('%Y%m%d-%H%M%S')}-{_us()}.json" if plan_path \
            else str(BOSS_DIR / f"verify-{time.strftime('%Y%m%d-%H%M%S')}-{_us()}.json")
    else:
        dest = f"{Path(plan_path).with_suffix('')}.result-{time.strftime('%Y%m%d-%H%M%S')}-{_us()}.json" if plan_path \
            else str(BOSS_DIR / f"apply-{time.strftime('%Y%m%d-%H%M%S')}-{_us()}.json")
    write_json(dest, payload)
    summary = payload.get("summary") or {}
    print(f"[record] 模式={mode} 汇总 {json.dumps(summary, ensure_ascii=False)} 中止={payload.get('stopped')}")
    if mode == "EXECUTE":
        print("VERIFY_REQUIRED 接着跑 apply.js verify（同一批岗位），批次才算结束")
    print(f"RESULT {dest}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="browse 驱动输出落盘/台账胶水")
    sub = parser.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("search")
    p.add_argument("raw", nargs="+")
    p = sub.add_parser("detail")
    p.add_argument("raw", nargs="+")
    p = sub.add_parser("prepare")
    p.add_argument("--plan", required=True)
    p.add_argument("--limit", type=int, default=0)
    p.add_argument("--retry", action="store_true")
    p = sub.add_parser("record")
    p.add_argument("result")
    args = parser.parse_args()
    if args.cmd == "search":
        return cmd_search(args.raw)
    if args.cmd == "detail":
        return cmd_detail(args.raw)
    if args.cmd == "prepare":
        return cmd_prepare(args.plan, args.limit, args.retry)
    return cmd_record(args.result)


if __name__ == "__main__":
    sys.exit(main())
