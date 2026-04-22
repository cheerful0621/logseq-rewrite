use crate::db;
use crate::domain::{Block, CreateBlockInput, UpdateBlockInput, MoveBlockInput};
use crate::parser::extract_refs;
use chrono::Utc;
use rusqlite::params;
use tauri::command;

#[command]
pub fn init_db() -> Result<(), String> {
    let app_dir = dirs::data_local_dir()
        .ok_or("Cannot find local data directory")?
        .join("logseq-rewrite");

    std::fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;

    let db_path = app_dir.join("logseq.db");
    db::init_db(db_path.to_str().unwrap()).map_err(|e| e.to_string())?;

    log::info!("Database initialized at {:?}", db_path);
    Ok(())
}

#[command]
pub fn get_all_pages() -> Result<Vec<crate::domain::Page>, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare("SELECT id, name, title, journal_day, created_at, updated_at FROM pages ORDER BY journal_day DESC NULLS LAST, title ASC")
        .map_err(|e| e.to_string())?;

    let pages = stmt
        .query_map([], |row| {
            Ok(crate::domain::Page {
                id: row.get(0)?,
                name: row.get(1)?,
                title: row.get(2)?,
                journal_day: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(pages)
}

#[command]
pub fn get_page(id: String) -> Result<crate::domain::Page, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT id, name, title, journal_day, created_at, updated_at FROM pages WHERE id = ?1",
        params![id],
        |row| {
            Ok(crate::domain::Page {
                id: row.get(0)?,
                name: row.get(1)?,
                title: row.get(2)?,
                journal_day: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

#[command]
pub fn create_page(input: crate::domain::CreatePageInput) -> Result<crate::domain::Page, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let id = uuid::Uuid::new_v4().to_string();
    let page = if let Some(jd) = input.journal_day {
        crate::domain::Page::new_journal(id, input.title, jd)
    } else {
        crate::domain::Page::new(id, input.title)
    };

    conn.execute(
        "INSERT INTO pages (id, name, title, journal_day, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![page.id, page.name, page.title, page.journal_day, page.created_at, page.updated_at],
    )
    .map_err(|e| e.to_string())?;

    log::info!("Created page: {} ({})", page.title, page.id);
    Ok(page)
}

#[command]
pub fn get_page_tree(page_id: String) -> Result<Vec<Block>, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "WITH RECURSIVE block_tree AS (
                SELECT * FROM blocks WHERE page_id = ?1 AND parent_id IS NULL
                UNION ALL
                SELECT b.* FROM blocks b
                JOIN block_tree bt ON b.parent_id = bt.id
            )
            SELECT id, parent_id, page_id, content, format, order_key, collapsed, created_at, updated_at
            FROM block_tree
            ORDER BY order_key",
        )
        .map_err(|e| e.to_string())?;

    let blocks = stmt
        .query_map(params![page_id], |row| {
            let collapsed: i32 = row.get(6)?;
            Ok(Block {
                id: row.get(0)?,
                parent_id: row.get(1)?,
                page_id: row.get(2)?,
                content: row.get(3)?,
                format: row.get(4)?,
                order_key: row.get(5)?,
                collapsed: collapsed != 0,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(blocks)
}

#[command]
pub fn create_block(input: CreateBlockInput) -> Result<Block, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let id = uuid::Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();

    let format = input
        .format
        .map(|f| match f {
            crate::domain::BlockFormat::Org => "org".to_string(),
            _ => "markdown".to_string(),
        })
        .unwrap_or_else(|| "markdown".to_string());

    let order_key = if let Some(after) = &input.after_order_key {
        db::next_order_key(after)
    } else {
        let parent_id = input.parent_id.as_deref();
        let max_key: Option<String> = conn
            .query_row(
                "SELECT MAX(order_key) FROM blocks WHERE page_id = ?1 AND parent_id IS ?2",
                params![input.page_id, parent_id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;
        max_key.map(|k| db::next_order_key(&k)).unwrap_or_else(|| "a".to_string())
    };

    let block = Block {
        id: id.clone(),
        parent_id: input.parent_id.clone(),
        page_id: input.page_id.clone(),
        content: input.content.clone(),
        format,
        order_key: order_key.clone(),
        collapsed: false,
        created_at: now.clone(),
        updated_at: now.clone(),
    };

    conn.execute(
        "INSERT INTO blocks (id, parent_id, page_id, content, format, order_key, collapsed, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            block.id,
            block.parent_id,
            block.page_id,
            block.content,
            block.format,
            block.order_key,
            block.collapsed as i32,
            block.created_at,
            block.updated_at
        ],
    )
    .map_err(|e| e.to_string())?;

    update_refs_in_db(&conn, &block)?;
    log::info!("Created block: {} ({})", block.id, block.page_id);

    Ok(block)
}

fn update_refs_in_db(conn: &rusqlite::Connection, block: &Block) -> Result<(), String> {
    let refs = extract_refs(&block.content);

    conn.execute(
        "DELETE FROM block_refs WHERE source_block_id = ?1",
        params![block.id],
    )
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM page_refs WHERE source_block_id = ?1",
        params![block.id],
    )
    .map_err(|e| e.to_string())?;

    for target_id in &refs.block_refs {
        let target_exists: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM blocks WHERE id = ?1)",
                params![target_id],
                |row| row.get(0),
            )
            .unwrap_or(false);

        if target_exists {
            conn.execute(
                "INSERT OR IGNORE INTO block_refs (source_block_id, target_block_id) VALUES (?1, ?2)",
                params![block.id, target_id],
            )
            .map_err(|e| e.to_string())?;
        }
    }

    for page_name in &refs.page_refs {
        let target_page_id: Option<String> = conn
            .query_row(
                "SELECT id FROM pages WHERE name = ?1",
                params![page_name],
                |row| row.get(0),
            )
            .ok();

        if let Some(target_id) = target_page_id {
            conn.execute(
                "INSERT OR IGNORE INTO page_refs (source_block_id, target_page_id) VALUES (?1, ?2)",
                params![block.id, target_id],
            )
            .map_err(|e| e.to_string())?;
        }
    }

    for tag in &refs.tags {
        let tag_id = uuid::Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT OR IGNORE INTO tags (id, name, created_at) VALUES (?1, ?2, ?3)",
            params![tag_id, tag, now],
        )
        .map_err(|e| e.to_string())?;

        let real_tag_id: String = conn
            .query_row(
                "SELECT id FROM tags WHERE name = ?1",
                params![tag],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT OR IGNORE INTO block_tags (block_id, tag_id) VALUES (?1, ?2)",
            params![block.id, real_tag_id],
        )
        .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[command]
pub fn update_block(input: UpdateBlockInput) -> Result<Block, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let now = Utc::now().to_rfc3339();

    let block = conn
        .query_row(
            "SELECT id, parent_id, page_id, content, format, order_key, collapsed, created_at, updated_at
             FROM blocks WHERE id = ?1",
            params![input.id],
            |row| {
                let collapsed: i32 = row.get(6)?;
                Ok(Block {
                    id: row.get(0)?,
                    parent_id: row.get(1)?,
                    page_id: row.get(2)?,
                    content: row.get(3)?,
                    format: row.get(4)?,
                    order_key: row.get(5)?,
                    collapsed: collapsed != 0,
                    created_at: row.get(7)?,
                    updated_at: row.get(8)?,
                })
            },
        )
        .map_err(|e| e.to_string())?;

    let content = input.content.unwrap_or(block.content.clone());
    let collapsed = input.collapsed.unwrap_or(block.collapsed);

    conn.execute(
        "UPDATE blocks SET content = ?1, collapsed = ?2, updated_at = ?3 WHERE id = ?4",
        params![content, collapsed as i32, now, input.id],
    )
    .map_err(|e| e.to_string())?;

    let updated_block = Block {
        id: block.id,
        parent_id: block.parent_id,
        page_id: block.page_id,
        content: content.clone(),
        format: block.format,
        order_key: block.order_key,
        collapsed,
        created_at: block.created_at,
        updated_at: now,
    };

    update_refs_in_db(&conn, &updated_block)?;

    Ok(updated_block)
}

#[command]
pub fn delete_block(block_id: String) -> Result<(), String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    conn.execute("DELETE FROM blocks WHERE id = ?1", params![block_id])
        .map_err(|e| e.to_string())?;

    log::info!("Deleted block: {}", block_id);
    Ok(())
}

#[command]
pub fn move_block(input: MoveBlockInput) -> Result<(), String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let (_old_parent_id, old_page_id): (Option<String>, String) = conn
        .query_row(
            "SELECT parent_id, page_id FROM blocks WHERE id = ?1",
            params![input.block_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|e| e.to_string())?;

    let new_order_key = if let Some(after) = &input.after_order_key {
        db::gen_order_key(after, "")
    } else {
        let parent_id = input.new_parent_id.as_deref();
        let max_key: Option<String> = conn
            .query_row(
                "SELECT MAX(order_key) FROM blocks WHERE page_id = ?1 AND parent_id IS ?2",
                params![old_page_id, parent_id],
                |row| row.get(0),
            )
            .ok();
        max_key.map(|k| db::next_order_key(&k)).unwrap_or_else(|| "a".to_string())
    };

    conn.execute(
        "UPDATE blocks SET parent_id = ?1, order_key = ?2, updated_at = ?3 WHERE id = ?4",
        params![input.new_parent_id, new_order_key, Utc::now().to_rfc3339(), input.block_id],
    )
    .map_err(|e| e.to_string())?;

    log::info!("Moved block: {} to parent: {:?}", input.block_id, input.new_parent_id);
    Ok(())
}
