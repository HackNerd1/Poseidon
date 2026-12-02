# algo-coach

**算法学习插件 —— 把 LeetCode 刷题和 hello-algo.com 的系统学习关联起来：建题、补知识点、复盘优化。**

每道题从初始化到复盘形成闭环：`init-problem` 建题 → `link-knowledge` 补知识点与思路 → `optimize-solution` 复盘优化。

## 亮点

- **12 个语言模板** — TypeScript、JavaScript、Python 3 / Python、Java、C++、C、C#、Go、Rust、Kotlin、Swift，按用户指定的语言生成函数签名与注释块。
- **按题型自动归类** — 根据题目 tag 落到 `Array`、`DP`、`SlidingWindow` 等目录，不用手工建文件夹。
- **优化版独立生成** — 保留原函数不动，新函数旁标注改进原因，方便前后对照。

## 安装

### 前置条件

- Python 3
- `git`
- Claude Code 或 Codex CLI（按目标平台）

```bash
git clone https://github.com/HackNerd1/Poseidon.git
cd Poseidon
python3 scripts/install.py --platform claude --scope user --plugin algo-coach
```

<details>
<summary>装到其他平台</summary>

```bash
python3 scripts/install.py --platform codex --scope user --plugin algo-coach
python3 scripts/install.py --platform cursor --scope repo --plugin algo-coach
```

`--scope repo` 安装到当前项目而非用户级目录；Cursor 只复制技能目录。

</details>

## 快速开始

```text
/init-problem https://leetcode.cn/problems/two-sum/
```

未指定语言时会先让用户选择，随后在 `src/<题型>/` 下创建题目文件，写入题目描述与空函数签名。

## 使用

### 技能一览

| 技能 | 说明 | 触发方式 |
|------|------|----------|
| `init-problem` | 根据 LeetCode 链接拉取题目信息（标题、难度、描述、代码模板），在本地按题型归类创建文件，支持 12 个语言模板 | 提供 LeetCode URL，或说“新建算法题”“初始化题目” |
| `link-knowledge` | 为算法题关联 hello-algo.com 知识点，并补充结构化解题思路（算法类别、适用依据、核心思路、解题步骤、复杂度分析） | 提供题目文件路径，或说“分析这道题”“关联知识点” |
| `optimize-solution` | 从代码质量和算法效率两个维度分析可优化点，生成优化版函数并标注改进原因，保留原函数不变 | 说“优化解法”“改进算法”“分析可优化点” |

### 典型顺序

1. `/init-problem <LeetCode 链接>` 生成题目文件
2. 自己实现后，用 `/link-knowledge` 关联 hello-algo 章节并补结构化解题思路
3. 用 `/optimize-solution` 对比优化版本，复盘时间/空间复杂度

## 文档

- [题型映射](skills/link-knowledge/references/category-mapping.md) — 题型与 hello-algo 章节的对应关系
- [建题脚本](skills/init-problem/scripts/init-problem.py) — LeetCode GraphQL 拉题与语言模板
- [根 README](../../README.md) — 仓库安装与插件总览

## 许可证

[MIT License](../../LICENSE)，Copyright (c) 2026 HackNerd1。
