# Logseq Rewrite — Rust + Tauri 重构版

> 用 Rust + TypeScript + Tauri 技术栈重构 Logseq 核心功能的 MVP 演示项目。

[English](#english) | [中文](#中文)

---

## 项目背景

这是面试考核项目，用于展示将一个复杂的 ClojureScript + Electron 应用用 **Rust + TypeScript + Tauri** 进行技术栈重构的能力。

原始项目 [logseq/logseq](https://github.com/logseq/logseq) 使用了：
- **ClojureScript** — 函数式语言，运行在浏览器
- **Electron** — Node.js 桌面壳（~150MB 安装包）
- **DataScript** — 内存 Datalog 数据库

本重构版本使用：
- **Rust** — 零成本抽象，内存安全
- **Tauri v2** — 用 Rust 替代 Node.js 做后端（~22MB 安装包）
- **SQLite** — 磁盘持久化数据库
- **React 19 + TypeScript** — 现代前端框架

---

## 功能演示

### 核心功能

| 功能 | 说明 |
|------|------|
| **Block 编辑器** | 类似 Logseq 的 Outliner 树形结构，支持递归嵌套 Block |
| **词法排序** | Block 用字母排序键（a, b, ..., z, za, zb...）实现有序排列 |
| **Block Reference** | 解析 `((uuid))` 格式引用，点击可跳转 |
| **页面引用** | 解析 `[[页面名]]` 格式，点击跳转到目标页面 |
| **标签系统** | 解析 `#tag` 标签，维护 `block_tags` 关系表 |
| **反向链接** | 右侧边栏展示当前页面的所有引用来源 |
| **全局搜索** | 顶部搜索栏支持跨页面全文搜索 |
| **暗色模式** | 支持 Windows 系统级暗色模式自动切换 |

---

## 技术架构

### 架构对比

```
原始 Logseq:                          重构版本:
┌──────────────────────┐            ┌──────────────────────┐
│    ClojureScript     │            │   React 19 + TS      │
│    (Frontend)        │            │   (Frontend)         │
├──────────────────────┤            ├──────────────────────┤
│    DataScript        │            │   SQLite             │
│    (Datalog Query)   │            │   (SQL Query)        │
├──────────────────────┤            ├──────────────────────┤
│    Electron          │            │   Tauri v2           │
│    (Node.js Shell)   │            │   (Rust Backend)     │
└──────────────────────┘            └──────────────────────┘
  ~150MB installer                    ~22MB installer
```

### 前端结构 (`src/`)

```
src/
├── main.tsx                     # React 入口
├── App.tsx                      # 根组件（整合所有 UI）
├── index.css                    # Tailwind CSS v4 全局样式
├── App.css                      # 组件样式
├── components/
│   ├── Editor/
│   │   ├── BlockEditor.tsx      # 树形 Block 编辑器（递归渲染）
│   │   ├── BlockView.tsx        # 单个 Block 渲染（含引用高亮）
│   │   └── BlockInput.tsx       # Block 编辑输入框
│   ├── LeftSidebar.tsx          # 左侧边栏（页面列表 + 搜索）
│   ├── RightSidebar.tsx         # 右侧边栏（反向链接）
│   └── Header.tsx               # 顶部导航栏
├── stores/
│   └── useEditorStore.ts         # Zustand 状态管理
├── types/
│   ├── block.ts                  # Block 数据类型
│   ├── page.ts                   # Page 数据类型
│   └── query.ts                  # 查询结果类型
└── utils/
    └── refParser.tsx             # Block Reference 正则解析
```

### 后端结构 (`src-tauri/src/`)

```
src-tauri/src/
├── lib.rs                        # Tauri 应用入口，数据库初始化
├── main.rs                       # Windows 入口点
├── db/
│   ├── connection.rs             # SQLite 连接管理 + Order Key 算法
│   └── order_key.rs              # 词法排序键生成算法
├── domain/
│   ├── block.rs                  # Block 数据结构（Rust）
│   ├── page.rs                   # Page 数据结构
│   └── ref_model.rs              # 引用/反向链接数据结构
├── parser/
│   └── ref_extractor.rs          # Block Reference 正则解析
└── commands/
    ├── block.rs                  # Block CRUD Tauri 命令
    └── query.rs                 # 反向链接和搜索命令
```

### SQLite 数据库设计

```sql
-- 页面表
CREATE TABLE pages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    journal_day INTEGER,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Block 表（支持递归树形结构）
CREATE TABLE blocks (
    id TEXT PRIMARY KEY,
    parent_id TEXT,
    page_id TEXT NOT NULL,
    content TEXT NOT NULL,
    format TEXT NOT NULL DEFAULT 'markdown',
    order_key TEXT NOT NULL,       -- 词法排序键：a, b, ..., z, za, zb...
    collapsed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- Block 引用关系（block → block）
CREATE TABLE block_refs (
    source_block_id TEXT NOT NULL,
    target_block_id TEXT NOT NULL,
    PRIMARY KEY (source_block_id, target_block_id)
);

-- 页面引用关系（block → page）
CREATE TABLE page_refs (
    source_block_id TEXT NOT NULL,
    target_page_id TEXT NOT NULL,
    PRIMARY KEY (source_block_id, target_page_id)
);

-- 标签表
CREATE TABLE tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
);

-- Block-Tag 关系
CREATE TABLE block_tags (
    block_id TEXT NOT NULL,
    tag_id TEXT NOT NULL,
    PRIMARY KEY (block_id, tag_id)
);
```

---

## 词法排序算法（Order Key）

Block 的排序是 Logseq 核心算法之一。用字母组成排序键实现"永远能插入到任意两个 Block 之间"的能力：

```
a → b → c → ... → x → y → z → za → zb → ... → zz → zza → zzb → ...
```

Rust 实现：

```rust
pub fn next_order_key(after: &str) -> String {
    if after.is_empty() { return "a".to_string(); }
    let bytes = after.as_bytes();
    if let Some(last) = bytes.last() {
        if *last < b'z' {
            let mut new_bytes = bytes.to_vec();
            new_bytes[bytes.len() - 1] = *last + 1;
            return String::from_utf8(new_bytes).unwrap();
        }
    }
    format!("{}a", after)
}
```

---

## Rust ↔ 前端 IPC 通信

使用 Tauri 的 `invoke` 机制进行双向通信：

```typescript
// 前端调用 Rust 命令
import { invoke } from "@tauri-apps/api/core";

const page = await invoke<Page>("get_page", { id: pageId });
const pages = await invoke<Page[]>("get_all_pages");
const blocks = await invoke<Block[]>("get_page_tree", { pageId });
const backlinks = await invoke<BacklinkItem[]>("query_backlinks", { pageId });
```

```rust
// Rust Tauri 命令
#[tauri::command]
pub fn get_page(id: String) -> Result<Page, String> { ... }

#[tauri::command]
pub fn get_page_tree(page_id: String) -> Result<Vec<Block>, String> { ... }
```

---

## 构建和运行

### 环境要求

- Node.js 18+
- Rust 1.70+
- Windows 10/11（已配置 MSYS2 + MinGW 工具链）

### 开发模式

```bash
cd logseq-rewrite
npm install
npm run tauri dev
```

### 生产构建

```bash
npm run tauri build
# 输出: src-tauri/target/release/logseq-rewrite.exe (~22MB)
```

---

## 与原始项目的功能对比

| 功能 | 原始 Logseq | 本重构版本 |
|------|:-----------:|:----------:|
| Block 编辑器 | ✅ | ✅ |
| 页面系统 | ✅ | ✅ |
| Block Reference `((ref))` | ✅ | ✅ |
| 页面引用 `[[ref]]` | ✅ | ✅ |
| 标签 `#tag` | ✅ | ✅ |
| 反向链接 | ✅ | ✅ |
| 全局搜索 | ✅ | ✅ |
| 词法排序 | ✅ | ✅ |
| SQLite 持久化 | ❌ | ✅ |
| 暗色模式 | ✅ | ✅ |
| 实时协作 (RTC) | ✅ | ❌ |
| 插件系统 | ✅ | ❌ |
| 文件同步 (Markdown) | ✅ | ❌ |
| Electron 桌面壳 | ✅ | ❌ (Tauri) |
| 安装包大小 | ~150MB | **~22MB** |

---

## 设计亮点

1. **可执行文件体积大幅缩小**：从 ~150MB (Electron) 降到 ~22MB (Tauri)，减少约 85%
2. **内存占用更低**：Rust 后端 + SQLite 静态链接，无 Node.js 运行时开销
3. **保留了 Logseq 核心体验**：Outliner + 双链引用 + 反向链接 + 词法排序
4. **面试友好的架构**：清晰的前后端分离，SQLite 替代 DataScript 的设计决策可展开讨论

---

## 面试要点

如果面试官问到，可以重点展开：

- **为什么选 Tauri 而非 Electron**：安装包体积（22MB vs 150MB）、内存占用、安全性
- **为什么用 SQLite 替代 DataScript**：磁盘持久化 vs 纯内存、SQL vs Datalog 查询范式
- **词法排序算法**：如何用字母排序键实现任意位置插入
- **前后端类型安全**：Rust struct ↔ TypeScript interface 的对应关系
- **Windows MSYS2 工具链配置**：解决 MinGW 链接 ordinal 溢出问题的过程

---

<a name="english"></a>

## English

### Overview

This is an interview assessment project demonstrating the ability to re-architect a complex ClojureScript + Electron application using **Rust + TypeScript + Tauri**.

### Tech Stack

- **Frontend**: React 19 + TypeScript + Zustand + Tailwind CSS v4
- **Backend**: Rust + Tauri v2
- **Database**: SQLite (rusqlite with bundled SQLite)
- **Build**: Vite + Cargo

### Features

- Block-based outliner editor
- Lexicographic ordering (order keys)
- Block reference `((uuid))` and page reference `[[page]]`
- Tags `#tag`
- Backlinks
- Global search
- Dark mode

### Build

```bash
npm install
npm run tauri build
```

Output: `src-tauri/target/release/logseq-rewrite.exe` (~22MB)
