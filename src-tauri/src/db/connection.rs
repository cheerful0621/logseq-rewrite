use once_cell::sync::OnceCell;
use rusqlite::{Connection, Result as SqliteResult};
use std::sync::Mutex;

static DB: OnceCell<Mutex<Connection>> = OnceCell::new();

pub fn get_db() -> &'static Mutex<Connection> {
    DB.get().expect("Database not initialized")
}

pub fn init_db(path: &str) -> SqliteResult<()> {
    let conn = Connection::open(path)?;

    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS pages (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            journal_day INTEGER,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_pages_name ON pages(name);
        CREATE INDEX IF NOT EXISTS idx_pages_journal_day ON pages(journal_day);

        CREATE TABLE IF NOT EXISTS blocks (
            id TEXT PRIMARY KEY,
            parent_id TEXT,
            page_id TEXT NOT NULL,
            content TEXT NOT NULL,
            format TEXT NOT NULL DEFAULT 'markdown',
            order_key TEXT NOT NULL,
            collapsed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE,
            FOREIGN KEY (parent_id) REFERENCES blocks(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_blocks_parent_id ON blocks(parent_id);
        CREATE INDEX IF NOT EXISTS idx_blocks_page_id ON blocks(page_id);
        CREATE INDEX IF NOT EXISTS idx_blocks_order_key ON blocks(page_id, order_key);

        CREATE TABLE IF NOT EXISTS block_refs (
            source_block_id TEXT NOT NULL,
            target_block_id TEXT NOT NULL,
            PRIMARY KEY (source_block_id, target_block_id),
            FOREIGN KEY (source_block_id) REFERENCES blocks(id) ON DELETE CASCADE,
            FOREIGN KEY (target_block_id) REFERENCES blocks(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_block_refs_source ON block_refs(source_block_id);
        CREATE INDEX IF NOT EXISTS idx_block_refs_target ON block_refs(target_block_id);

        CREATE TABLE IF NOT EXISTS page_refs (
            source_block_id TEXT NOT NULL,
            target_page_id TEXT NOT NULL,
            PRIMARY KEY (source_block_id, target_page_id),
            FOREIGN KEY (source_block_id) REFERENCES blocks(id) ON DELETE CASCADE,
            FOREIGN KEY (target_page_id) REFERENCES pages(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_page_refs_source ON page_refs(source_block_id);
        CREATE INDEX IF NOT EXISTS idx_page_refs_target ON page_refs(target_page_id);

        CREATE TABLE IF NOT EXISTS tags (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name);

        CREATE TABLE IF NOT EXISTS block_tags (
            block_id TEXT NOT NULL,
            tag_id TEXT NOT NULL,
            PRIMARY KEY (block_id, tag_id),
            FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE CASCADE,
            FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_block_tags_block ON block_tags(block_id);
        CREATE INDEX IF NOT EXISTS idx_block_tags_tag ON block_tags(tag_id);
        ",
    )?;

    DB.set(Mutex::new(conn))
        .map_err(|_| rusqlite::Error::InvalidQuery)?;

    Ok(())
}

pub fn next_order_key(after: &str) -> String {
    if after.is_empty() {
        return "a".to_string();
    }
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

pub fn gen_order_key(after: &str, before: &str) -> String {
    if after.is_empty() && before.is_empty() {
        return "a".to_string();
    }
    if after.is_empty() {
        return "a".to_string();
    }
    if before.is_empty() {
        return next_order_key(after);
    }

    let min_len = after.len().min(before.len());
    let mut i = 0;
    while i < min_len && after.as_bytes()[i] == before.as_bytes()[i] {
        i += 1;
    }

    let after_char = after.as_bytes().get(i).cloned().unwrap_or(0);
    let before_char = before.as_bytes().get(i).cloned().unwrap_or(0);

    if before_char > after_char + 1 {
        format!("{}a", &after[..i])
    } else if i < after.len() {
        format!("{}a{}", &after[..i], &after[i + 1..])
    } else {
        format!("{}a", after)
    }
}
