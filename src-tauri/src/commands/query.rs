use crate::db;
use crate::domain::{BacklinkItem, SearchResult};
use rusqlite::params;
use tauri::command;

#[command]
pub fn query_backlinks(page_id: String) -> Result<Vec<BacklinkItem>, String> {
    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT
                b.id,
                b.content,
                p.title
            FROM page_refs pr
            JOIN blocks b ON pr.source_block_id = b.id
            JOIN pages p ON b.page_id = p.id
            WHERE pr.target_page_id = ?1
            ORDER BY b.updated_at DESC
            LIMIT 100",
        )
        .map_err(|e| e.to_string())?;

    let items = stmt
        .query_map(params![page_id], |row| {
            Ok(BacklinkItem {
                block_id: row.get(0)?,
                content: row.get(1)?,
                source_page: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(items)
}

#[command]
pub fn search_blocks(query: String) -> Result<Vec<SearchResult>, String> {
    if query.trim().is_empty() {
        return Ok(Vec::new());
    }

    let conn = db::get_db();
    let conn = conn.lock().map_err(|e| e.to_string())?;

    let search_pattern = format!("%{}%", query);

    let mut stmt = conn
        .prepare(
            "SELECT b.id, b.content, b.page_id, p.title
            FROM blocks b
            JOIN pages p ON b.page_id = p.id
            WHERE b.content LIKE ?1
            ORDER BY b.updated_at DESC
            LIMIT 50",
        )
        .map_err(|e| e.to_string())?;

    let results = stmt
        .query_map(params![search_pattern], |row| {
            Ok(SearchResult {
                block_id: row.get(0)?,
                content: row.get(1)?,
                page_id: row.get(2)?,
                page_title: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(results)
}
