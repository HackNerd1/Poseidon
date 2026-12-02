# resume

**简历与面试插件 —— 从 Git 仓库提取项目经验，生成规范简历、导出多格式，并产出面试准备目录。**

覆盖从“整理经历”到“面试前复习”的完整链路：`extract-project` / `extract-knowledge` 收集素材，`create-resume` 成稿，`convert-md` 导出，`prep-interview` 准备面试；每个技能都能单独使用。

## 亮点

- **素材到面试一条链** — 项目经验、知识文档、简历、导出文件、面试目录，产物全在本地 Markdown。
- **规范内置** — 简历遵循《简历规范》，工作经历按 SARL 法则写，技能分组与量化维度按岗位类型调整。
- **面试材料可定制** — `prep-interview` 可选输入 JD，按技术栈与项目拆分多文件，并注入 JD 匹配提示。

## 安装

### 前置条件

- Python 3
- `git`
- Claude Code 或 Codex CLI（按目标平台）

```bash
git clone https://github.com/HackNerd1/Poseidon.git
cd Poseidon
python3 scripts/install.py --platform claude --scope user --plugin resume
```

`convert-md` 另有 Node.js 依赖，见[环境要求](#环境要求)。

<details>
<summary>装到其他平台</summary>

```bash
python3 scripts/install.py --platform codex --scope user --plugin resume
python3 scripts/install.py --platform cursor --scope repo --plugin resume
```

`--scope repo` 安装到当前项目而非用户级目录；Cursor 只复制技能目录。

</details>

## 快速开始

```text
/create-resume
```

按提示确认目标岗位并补充经历后，在当前目录生成 `<姓名>-<目标职位>.md`。已有素材时，先跑 `/extract-project <仓库地址>` 提取项目经历。

## 使用

### 技能一览

| 技能 | 说明 | 触发方式 |
|------|------|----------|
| `extract-project` | 从 Git 仓库提取个人项目经验，生成符合 STAR/SARL 法则的简历文档 | 提供仓库地址，说“提取项目经验”“总结项目亮点” |
| `extract-knowledge` | 从 Git 仓库挖掘核心业务场景、技术难点和关键设计，按技术/难点/业务场景输出结构化知识文档 | 提供仓库地址，说“提取知识”“分析业务”“挖掘技术” |
| `create-resume` | 交互式创建符合《简历规范》的 Markdown 简历，支持 JSON/YAML 导入、对话式补充、JD 关键词匹配 | “创建简历”“生成简历”“更新简历” |
| `convert-md` | 用 Resumx 把 Markdown 简历转换为 PDF、HTML、DOCX、PNG，支持 Resumx 的 30+ 内置风格 | “转换简历”“导出 PDF”“md 转 pdf” |
| `prep-interview` | 从简历提取技术栈与项目经验，生成按技术栈/项目/行为面试拆分的准备目录，并联网收集常考面试题；支持 JD 匹配 | “准备面试”“面试知识点”“JD 匹配” |

### 典型链路

1. `/extract-project <仓库地址>` 提取项目经历，必要时用 `/extract-knowledge` 补技术难点与设计决策
2. `/create-resume` 汇总成稿，按目标岗位调整技能分组与量化指标
3. `/convert-md` 导出 PDF / HTML / DOCX / PNG
4. `/prep-interview` 生成 `interview/` 目录，面试前按技术栈与项目复习

## 环境要求

| 依赖 | 适用技能 | 说明 |
|------|----------|------|
| Python 3 + git | 全部 | 安装器与技能基础环境 |
| Node.js ≥ 18 + npm | `convert-md` | Resumx（`@resumx/resumx`）的运行环境，可用 `npx @resumx/resumx --version` 检查 |
| Claude Code / Codex / Cursor | 全部 | 通过 `scripts/install.py --platform` 选择 |

`convert-md` 依赖的 Resumx 未安装时，可用 `npm install -g @resumx/resumx` 安装，或直接用 `npx @resumx/resumx` 调用。

## 文档

- [简历规范](skills/create-resume/references/简历规范.md) — 结构规则、SARL 法则、禁止清单
- [信息采集 schema](skills/create-resume/references/info-schema.md) — 各岗位的技能分组与量化维度示例
- [面试准备模板](skills/prep-interview/references/) — 技术栈、项目、行为面试与 JD 匹配模板
- [导出风格](skills/convert-md/styles/) — 本地风格文件；更多风格由 Resumx 提供
- [根 README](../../README.md) — 仓库安装与插件总览

## 许可证

[MIT License](../../LICENSE)，Copyright (c) 2026 HackNerd1。
