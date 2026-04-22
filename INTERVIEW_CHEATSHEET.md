# Logseq Rewrite — 面试快查手册

## Q: 为什么选择 SQLite 而不是 DataScript？

DataScript 是内存 Datalog 数据库，优点是查询灵活、支持递归规则（如查询块的所有子孙）；缺点是：
1. 运行时开销大（内存占用高）
2. Clojure 生态特有，前端无法复用

**SQLite 方案**：用递归 CTE（`WITH RECURSIVE`）实现等价的块树查询：

```sql
WITH RECURSIVE block_tree AS (
    SELECT * FROM blocks WHERE page_id = ? AND parent_id IS NULL
    UNION ALL
    SELECT b.* FROM blocks b JOIN block_tree bt ON b.parent_id = bt.id
)
SELECT * FROM block_tree ORDER BY order_key
```

## Q: Order Key 算法是怎么工作的？

Logseq 用字符串做兄弟块排序，避免了数组移动的 O(n) 开销：

```
a < b < c < ... < z < aa < ab < ... < az < ba < ...
```

生成新排序键：
- `next_key("b")` → `"c"` （简单递增）
- `next_key("z")` → `"za"` （进位）
- `gen_key("a", "c")` → `"b"` （在 a 和 c 之间）

## Q: Block Reference 在数据库中怎么存储？

内容 `((uuid))` 解析后存入 `block_refs` 表：

```sql
INSERT INTO block_refs (source_block_id, target_block_id)
VALUES ('源块ID', '目标块UUID');
```

查询反向链接：
```sql
SELECT b.* FROM block_refs br
JOIN blocks b ON br.source_block_id = b.id
WHERE br.target_block_id = '目标块ID'
```

## Q: Rust 后端怎么暴露给前端？

用 Tauri 的 `invoke` 命令：

```rust
// Rust 端
#[tauri::command]
pub fn create_block(input: CreateBlockInput) -> Result<Block, String> { ... }

// TypeScript 端
const block = await invoke<Block>('create_block', { input });
```

## Q: Zustand 和 Clojure Atom 的对比？

两者都是**原子化状态管理**，但：

| | Clojure Atom | Zustand |
|---|---|---|
| 语言 | Clojure | TypeScript |
| 不可变性 | 原生支持 | 需手动 Immer |
| 派生状态 | `form-1/2/3` | selector |
| Bundle 大小 | 依赖 Shadow-cljs | ~1kb |

## Q: Rust 中 `Option<String>` vs `null` 的处理？

TypeScript 的 `null` 对应 Rust 的 `Option<T>`：

```typescript
// TypeScript
{ parentId: string | null }

// Rust
pub struct Block {
    pub parent_id: Option<String>,  // None = null
}
```

## Q: Tauri vs Electron 的核心差异？

| | Electron | Tauri |
|---|---|---|
| 后端 | Node.js (C++/JS) | Rust |
| 运行时 | Chromium + Node | 系统 WebView + Rust |
| 安装包 | ~150MB | ~15MB |
| 内存占用 | 高 | 低 |
| API 访问 | IPC bridge | `invoke` + Rust |

## 架构图

```
┌──────────────────────────────────────┐
│     React + TypeScript Frontend        │
│  ┌──────────┐  ┌──────────────────┐  │
│  │ Zustand  │  │  BlockEditor UI  │  │
│  │  Store    │  │  (Block, BlockInput) │  │
│  └────┬─────┘  └────────┬─────────┘  │
│       │                 │             │
│       └──────┬──────────┘             │
│              │ invoke()                │
├──────────────┼──────────────────────────┤
│   Tauri IPC  │                          │
├──────────────┼──────────────────────────┤
│              ▼                          │
│  ┌───────────────────────────────┐     │
│  │    Rust Backend               │     │
│  │  ┌─────────┐ ┌────────────┐  │     │
│  │  │Commands │ │   SQLite    │  │     │
│  │  │(block,  │ │  (rusqlite) │  │     │
│  │  │ page,   │ │            │  │     │
│  │  │ query)  │ └────────────┘  │     │
│  │  └─────────┘                  │     │
│  └───────────────────────────────┘     │
└─────────────────────────────────────────┘
```

## 关键代码路径

| 功能 | Rust 路径 | TypeScript 路径 |
|------|----------|----------------|
| Block 创建 | `commands/block.rs:create_block` | `stores/useEditorStore.ts:createBlock` |
| 引用提取 | `parser/ref_extractor.rs:extract_refs` | `utils/refParser.tsx:extractRefs` |
| 数据库初始化 | `db/connection.rs:init_db` | — |
| 块树查询 | `commands/block.rs:get_page_tree` | `stores/useEditorStore.ts:buildTree` |
