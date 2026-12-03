---
name: worktree
description: 仅在用户显式调用时使用。用 Git worktree 为本地并行开发创建、查看、复用或移除独立工作目录。
disable-model-invocation: true
---

# Git Worktree

仅在用户显式调用本技能或明确要求执行 Git worktree 操作时执行。普通开发任务、提到「并行开发」或询问 worktree 原理，都不授权创建工作树。只执行本次请求指定的操作。

## 创建或复用

1. 从用户指定的仓库（默认为当前仓库）定位根目录，运行 `git worktree list --porcelain -z`，核对现有路径、分支和锁定状态。用户指定的分支若已在其他工作树检出，报告其路径；需要在该分支上继续工作时复用对应工作树。
2. 一个任务使用一个独立分支和目录。优先使用用户或仓库约定的路径；无约定时，使用主工作树旁的同级目录 `<仓库名>-<任务名>`。检查目标路径未被占用（包括符号链接）；冲突时保留原目录。新分支从用户指定的基线创建；没指定则用当前 `HEAD` 的提交并在结果中说明。当前目录的未提交改动留在原处。
3. 用 `git -C "$repo" worktree add -b "$branch" -- "$worktree_path" "$base"` 创建新分支，或用 `git -C "$repo" worktree add -- "$worktree_path" "$branch"` 检出已存在、尚未被占用的本地分支。后者先核实本地分支存在，以免 Git 根据远端分支自动猜测。遇到 Git 拒绝时报告冲突，保留保护机制。
4. 在目标目录核对分支、提交和状态。用绝对路径交接，后续任务命令从该目录运行。按照项目文档按需初始化依赖和配置；Git 不复制未跟踪文件，避免自动复制凭据或 `.env`。并行运行服务时各自使用空闲端口，并检查是否共用数据库或其他外部资源。

## 查看与移除

- 查看时列出路径、分支（或 detached HEAD）、提交和锁定状态。
- 移除前核对目标是已登记的链接工作树，检查 `git status --short --untracked-files=all --ignored`。如有未提交文件或可能随目录删除的忽略文件，先说明影响并确认处理方式。仅在用户要求移除时从其他工作树执行 `git worktree remove -- "$worktree_path"`；失败时报告原因。保留任务分支，避免强制移除或直接删除目录。
- 用户要求清理失效登记时，先用 `git worktree prune --dry-run --verbose` 查看影响，再按请求清理。仍需使用的可移动工作树应使用 `git worktree lock` 保留登记。

参考：[Git 官方 worktree 手册](https://git-scm.com/docs/git-worktree)。
