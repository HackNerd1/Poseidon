# Poseidon

**Claude Code、Codex、Cursor 共用的技能大仓：23 个技能覆盖开发提效、算法学习、简历求职与软考备考。**

技能只在 `plugins/` 下维护一份源码，由仓库安装器按目标平台生成插件清单、marketplace 与 hooks，避免多平台配置各自漂移。

## 目录

- [插件一览](#插件一览packages)
- [快速开始](#快速开始)
- [常用命令](#常用命令)
- [仓库结构](#仓库结构)
- [架构](#架构)
- [版本与发布](#版本与发布)
- [文档](#文档)
- [参与开发](#参与开发contributing)
- [许可证](#许可证)

## 插件一览（Packages）

| 插件 | 路径 | 适用场景 | 技能数 | 版本 | README |
|------|------|----------|------|------|--------|
| `dev-tools` | `plugins/dev-tools` | 开发提效 — 代码实施、审查、计划、PR、提交信息、变更集生成、文档同步、README 生成、诊断调试、桌面通知 | 10 | 0.3.0 | [README](plugins/dev-tools/README.md) |
| `algo-coach` | `plugins/algo-coach` | 算法学习 — LeetCode 题目初始化、hello-algo 知识点关联、解法优化 | 3 | 0.1.0 | [README](plugins/algo-coach/README.md) |
| `resume` | `plugins/resume` | 简历与面试 — 项目经验提取、简历生成、多格式导出、面试准备 | 5 | 0.1.0 | [README](plugins/resume/README.md) |
| `outreach` | `plugins/outreach` | 求职触达 — 打招呼语生成、自动投递简历（BOSS直聘、remotecn 远程岗搜索） | 2 | 0.2.0 | [README](plugins/outreach/README.md) |
| `ruankao` | `plugins/ruankao` | 软考备考 — 系统分析师论文写作、优化、帮记词、TTS 音频 | 4 | 0.1.0 | [README](plugins/ruankao/README.md) |

插件版本、描述与关键词以 [`plugins/plugin-metadata.json`](plugins/plugin-metadata.json) 为准，不要手写生成物里的清单。

## 快速开始

### 使用 `npx skills add` 安装技能

需要 Node.js 22.20 或更高版本。在目标项目目录运行：

```bash
# 安装全部技能到当前项目的 Codex
npx skills add HackNerd1/Poseidon --skill '*' -a codex -y

# 只安装 code-review，供 Codex 跨项目使用
npx skills add HackNerd1/Poseidon --skill code-review -a codex -g -y
```

`-a codex` 可换成 `-a claude-code` 或 `-a cursor`。`npx` 从 npm 获取 `skills` CLI，技能源码由 CLI 直接从 GitHub 获取。Poseidon 无需发布 npm 包。

这个入口安装技能目录。需要注册 marketplace 插件或启用 `dev-tools` 的桌面通知 hooks 时，请使用下面的仓库安装器。

### 使用仓库安装器安装插件

环境要求：

- Python 3（安装器只用标准库）
- `git`
- 走 Claude Code / Codex 插件流程时需已安装对应 CLI；Cursor 只需复制技能目录

```bash
git clone https://github.com/HackNerd1/Poseidon.git
cd Poseidon
python3 scripts/install.py
```

不带参数会进入交互式安装：依次选择平台、插件、安装范围，确认后执行。安装器读取 `plugins/plugin-metadata.json`，生成对应平台的插件包与 marketplace 清单，再调用平台 CLI 完成注册与安装。

<details>
<summary>非交互安装</summary>

```bash
python3 scripts/install.py --platform claude --scope user --plugin all
```

把 `--platform` 换成 `codex` 或 `cursor`、把 `--scope` 换成 `repo`，即可切换平台或装到当前项目。

</details>

生成物（`.claude/generated/`、`.codex/generated/`、`.cursor/skills/`、`.claude-plugin/marketplace.json`、`.agents/plugins/marketplace.json`）都在 `.gitignore` 中，修改技能后重跑安装器即可同步。

## 常用命令

| 命令 | 作用 |
|------|------|
| `python3 scripts/install.py` | 交互式安装 |
| `python3 scripts/install.py --platform claude --scope user --plugin all` | 非交互安装全部插件 |
| `python3 scripts/install.py --dry-run` | 只打印将要执行的操作，不写文件 |
| `python3 scripts/install.py --generate-only` | 只生成插件包与清单，不注册平台插件 |
| `python3 scripts/uninstall.py --platform claude --scope user --plugin all` | 卸载已安装插件 |
| `python3 scripts/validate.py --all` | 校验各平台打包结果与技能元数据 |

全部参数见 `python3 scripts/install.py --help`、`scripts/uninstall.py --help`、`scripts/validate.py --help`。

## 仓库结构

```text
plugins/    5 个插件；技能源码（skills/、references/、scripts/）唯一维护处
scripts/    安装、卸载、校验器与平台适配（adapters/、platforms.yaml）
docs/       架构与 Skill 规范、编写最佳实践、需求文档
```

## 架构

```mermaid
flowchart LR
  Skills["plugins/*/skills"] --> Installer["scripts/install.py"]
  Metadata["plugins/plugin-metadata.json"] --> Installer
  Intents["plugins/dev-tools/hooks/intents"] --> Installer
  Installer --> Claude[".claude/generated + .claude-plugin/marketplace.json"]
  Installer --> Codex[".codex/generated + .agents/plugins/marketplace.json"]
  Installer --> Cursor[".cursor/skills"]
```

`plugins/*/skills/` 是唯一的技能源码，`plugins/plugin-metadata.json` 是插件与 marketplace 元数据的唯一来源，`scripts/platforms.yaml` 描述各平台的安装路径与适配方式。hooks 同样只维护意图文件（`plugins/dev-tools/hooks/intents/*.yaml`），由安装器渲染成 Claude / Codex 的 `hooks.json`。设计与格式细节见 [架构文档](docs/architecture.md)。

## 版本与发布

插件版本统一写在 `plugins/plugin-metadata.json` 的 `version` 字段，仓库没有自动发版流程。改完技能或元数据后重跑 `python3 scripts/install.py` 同步生成物，提交 `plugins/` 与 `scripts/` 的改动即可；生成物由 `.gitignore` 排除。

## 文档

- [架构与 Skill 规范](docs/architecture.md) — Skill 目录与 frontmatter 格式、架构设计模式、大仓结构、编写最佳实践
- [Skill 编写最佳实践](docs/claude-agent-skills-best-practices.md) — 官方指南整理：简洁原则、Skill 结构、渐进式披露
- [岗位聚合平台需求](docs/requirements/job-feeds-aggregator.md) — auto-apply 的多平台岗位入口规划（待实现）

## 参与开发（Contributing）

- 新增或修改技能只改 `plugins/<插件>/skills/`，技能名使用小写连字符，并在 frontmatter 的 `description` 中写清触发条件。
- 插件版本、描述、关键词只改 `plugins/plugin-metadata.json`，不要手写 `.claude-plugin/plugin.json` 或 `hooks/hooks.json`，它们由安装器生成。
- 提交前先重跑 `python3 scripts/install.py` 同步生成物，再运行 `python3 scripts/validate.py --all`，确认各平台打包结果与源码一致。
- 详细的 Skill 结构与写法参考 [架构文档](docs/architecture.md) 与 [最佳实践](docs/claude-agent-skills-best-practices.md)。

## 许可证

[MIT License](LICENSE)，Copyright (c) 2026 HackNerd1。
